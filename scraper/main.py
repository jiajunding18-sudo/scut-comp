import argparse
import json
import logging
import os
import re
from datetime import datetime, timedelta, timezone
from html import escape
from pathlib import Path
from hashlib import sha256
from tempfile import NamedTemporaryFile, gettempdir
from urllib.parse import quote

import httpx
from filelock import FileLock

from attachments import extract_attachment, find_attachments
from extractor import Extractor
from fetch import (
    Notice, SourceConfig, fetch, is_candidate, load_sources, make_client, parse_detail,
    parse_list, response_html,
)
from logging_utils import log_error, logger
from models import Competition, Runner
from validate_data import DATA_PATH, content_hash, load_dataset

SCRAPER_DIR = Path(__file__).resolve().parent
SOURCES_PATH = SCRAPER_DIR / "sources.yaml"
SUMMARY_PATH = SCRAPER_DIR / "last_run_summary.md"
BEIJING_TIME = timezone(timedelta(hours=8))


def process_notice(
    client: httpx.Client, extractor: Extractor, source: SourceConfig,
    notice: Notice, digest: str, record_id: str,
) -> Competition | None:
    stage = "detail_failed"
    try:
        response = fetch(client, notice.url)
        detail = parse_detail(response_html(response), str(response.url), source.selectors)
        published_at = detail.published_at or notice.published_at
        if published_at is None:
            raise ValueError("notice has no usable publication date")

        stage = "attachments_failed"
        attachments = []
        for url in find_attachments(detail.content, detail.base_url):
            attachment = extract_attachment(client, url)
            if not attachment:
                return None  # extract_attachment 已记录失败；整条通知跳过。
            attachments.append(attachment)

        stage = "extraction_failed"
        result = extractor.extract(notice.title, detail.text, attachments, published_at)
        if not result.is_valid_competition:
            return None

        return Competition.model_validate({
            **result.competition.model_dump(),
            "id": record_id,
            "title": notice.title,
            "source": {"url": notice.url, "platform": source.platform, "published_at": published_at},
            "meta": {
                "content_hash": digest,
                "review_status": "published",
                "is_verified": False,
                "updated_at": datetime.now(BEIJING_TIME).isoformat(timespec="seconds"),
            },
        })
    except Exception as error:
        log_error(
            stage,
            error,
            source=source.name,
            url=notice.url,
            title=notice.title,
            status_code=getattr(error, "code", None),
            error_status=getattr(error, "status", None),
            reason=str(error)[:500],
        )
        return None


def write_atomic(path: Path, text: str) -> None:
    file = NamedTemporaryFile(dir=path.parent, encoding="utf-8", mode="w", newline="\n", delete=False)
    temporary_path = Path(file.name)
    try:
        with file:
            file.write(text)
        temporary_path.replace(path)
    finally:
        temporary_path.unlink(missing_ok=True)


def render_summary(records: list[Competition]) -> str:
    lines = [
        "## 本次新增赛事",
        "",
        "| 赛事名 | 级别 | 校内截止日 | 原文链接 |",
        "| --- | --- | --- | --- |",
    ]
    for record in records:
        title = escape(" ".join(record.title.split()), quote=False)
        title = re.sub(r"([\\|`*_\[\]~])", r"\\\1", title)
        link = quote(record.source.url, safe=":/?#[]@!$&'*+,;=%")
        deadline = record.deadlines.school_signup or "待定"
        lines.append(f"| {title} | {record.scut_level} | {deadline} | [原文]({link}) |")
    return "\n".join(lines) + "\n"


def read_current_data() -> tuple[list[dict], set[str], set[str]]:
    raw, existing = load_dataset(DATA_PATH) if DATA_PATH.exists() else ([], [])
    seen_hashes = {record.meta.content_hash for record in existing}
    seen_hashes.update(content_hash(record.source.url, record.title) for record in existing)
    seen_ids = {record.id for record in existing}
    return raw, seen_hashes, seen_ids


def merge_new_records(records: list[Competition]) -> list[Competition]:
    # 抓取和模型调用期间可能有其他本地运行写入数据。只在合并时加锁并重读。
    path_key = os.path.normcase(str(DATA_PATH.resolve())).encode("utf-8")
    lock_path = Path(gettempdir()) / f"scut-scraper-{sha256(path_key).hexdigest()}.lock"
    with FileLock(str(lock_path), timeout=30):
        raw, seen_hashes, seen_ids = read_current_data()
        additions = [
            record for record in records
            if record.meta.content_hash not in seen_hashes and record.id not in seen_ids
        ]
        if additions:
            merged = raw + [record.model_dump(mode="json") for record in additions]
            DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
            write_atomic(SUMMARY_PATH, render_summary(additions))
            write_atomic(DATA_PATH, json.dumps(merged, ensure_ascii=False, indent=2) + "\n")
        return additions


def run(runner: Runner, *, dry_run: bool = False) -> list[Competition]:
    _, seen_hashes, seen_ids = read_current_data()
    sources = [source for source in load_sources(SOURCES_PATH) if source.runner == runner]
    if not sources:
        logger.info("No sources configured for runner %s", runner)
        return []

    new_records = []
    extractor = None
    try:
        with make_client() as client:
            for source in sources:
                try:
                    response = fetch(client, source.list_url)
                    notices = parse_list(response_html(response), str(response.url), source.selectors)
                except Exception as error:
                    log_error("list_failed", error, source=source.name, url=source.list_url)
                    continue

                for notice in notices:
                    if not is_candidate(notice.title):
                        continue
                    try:
                        digest = content_hash(notice.url, notice.title)
                    except ValueError as error:
                        log_error("identity_failed", error, url=notice.url, title=notice.title)
                        continue
                    record_id = f"scut-{digest}"
                    if digest in seen_hashes or record_id in seen_ids:
                        continue
                    if extractor is None:
                        extractor = Extractor()
                    record = process_notice(client, extractor, source, notice, digest, record_id)
                    if record is not None:
                        new_records.append(record)
                        seen_hashes.add(digest)
                        seen_ids.add(record_id)
    finally:
        if extractor is not None:
            extractor.close()

    if new_records and not dry_run:
        return merge_new_records(new_records)
    return new_records


def main() -> int:
    parser = argparse.ArgumentParser(description="抓取华工赛事通知并生成增量数据")
    parser.add_argument("--runner", choices=("github", "local"), default="local")
    parser.add_argument("--dry-run", action="store_true", help="执行抓取和提取，但不写入文件")
    args = parser.parse_args()
    logging.basicConfig(level=logging.WARNING, format="%(message)s")
    try:
        records = run(args.runner, dry_run=args.dry_run)
    except (OSError, ValueError) as error:
        log_error("run_failed", error, runner=args.runner, reason=str(error))
        return 1
    if args.dry_run and records:
        print(render_summary(records))
    print(f"{len(records)} new competition record(s){' (dry run)' if args.dry_run else ''}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
