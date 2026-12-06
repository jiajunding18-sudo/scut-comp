import hashlib
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

from pydantic import HttpUrl, ValidationError

from models import Competition

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "competitions.json"


def content_hash(url: str, title: str) -> str:
    # 保留路径与查询参数，部分 CMS 用查询参数区分通知。
    normalized_url = urlsplit(str(HttpUrl(url)))._replace(fragment="").geturl()
    return hashlib.sha256((normalized_url + title).encode("utf-8")).hexdigest()


def load_dataset(path: Path) -> tuple[list[dict], list[Competition]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        raise ValueError("top-level JSON value must be an array")

    records = []
    errors = []
    seen: dict[tuple[str, str], int] = {}
    for index, item in enumerate(raw):
        try:
            record = Competition.model_validate(item)
        except ValidationError as error:
            for issue in error.errors(include_input=False, include_url=False):
                location = ".".join(map(str, issue["loc"]))
                errors.append(f"[{index}] {location}: {issue['msg']}")
            continue

        keys = {
            "id": record.id,
            "meta.content_hash": record.meta.content_hash,
            "source.url + title": content_hash(record.source.url, record.title),
        }
        for field, value in keys.items():
            first = seen.setdefault((field, value), index)
            if first != index:
                errors.append(f"[{index}] duplicate {field}, first seen at [{first}]")
        records.append(record)

    if errors:
        raise ValueError("\n".join(errors))
    return raw, records


def main() -> int:
    try:
        _, records = load_dataset(DATA_PATH)
    except (OSError, ValueError) as error:
        print(f"Data validation failed: {error}", file=sys.stderr)
        return 1
    print(f"Validated {len(records)} competition record(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
