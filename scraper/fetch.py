import re
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from time import sleep
from urllib.parse import urljoin, urlsplit

import httpx
import soupsieve
import yaml
from bs4 import BeautifulSoup, Tag
from pydantic import field_validator

from logging_utils import log_error
from models import Runner, StrictModel, validate_url

INCLUDE_KEYWORDS = ("竞赛", "大赛", "选拔", "挑战杯", "杯", "报名")
EXCLUDE_KEYWORDS = ("公示", "获奖名单", "讲座", "补考")
USER_AGENT = "SCUT-CompHub/1.0 (unofficial academic competition aggregator)"
DATE_PATTERN = re.compile(r"(?<!\d)(\d{4})[-./年](\d{1,2})[-./月](\d{1,2})(?!\d)")


class Selectors(StrictModel):
    list_item: str
    title: str
    link: str
    published_at: str
    content: str
    detail_published_at: str | None = None

    @field_validator("*", mode="after")
    @classmethod
    def check_selector(cls, value: str | None) -> str | None:
        if value is not None:
            soupsieve.compile(value)
        return value


class SourceConfig(StrictModel):
    name: str
    platform: str
    list_url: str
    runner: Runner
    selectors: Selectors

    _check_url = field_validator("list_url")(validate_url)


class SourcesFile(StrictModel):
    sources: list[SourceConfig]


@dataclass(frozen=True)
class Notice:
    title: str
    url: str
    published_at: str | None


@dataclass(frozen=True)
class Detail:
    content: Tag
    text: str
    published_at: str | None
    base_url: str


def load_sources(path: Path) -> list[SourceConfig]:
    return SourcesFile.model_validate(yaml.safe_load(path.read_text(encoding="utf-8"))).sources


def make_client() -> httpx.Client:
    return httpx.Client(headers={"User-Agent": USER_AGENT}, timeout=15, follow_redirects=True)


def fetch(client: httpx.Client, url: str, *, max_bytes: int = 4 * 1024 * 1024) -> httpx.Response:
    for attempt in range(3):
        try:
            with client.stream("GET", url) as response:
                response.raise_for_status()
                if int(response.headers.get("content-length", 0)) > max_bytes:
                    raise ValueError("response exceeds the download limit")
                content = bytearray()
                for chunk in response.iter_bytes(chunk_size=64 * 1024):
                    if len(content) + len(chunk) > max_bytes:
                        raise ValueError("response exceeds the download limit")
                    content.extend(chunk)
                return httpx.Response(
                    response.status_code,
                    headers={"content-type": response.headers.get("content-type", "")},
                    content=bytes(content),
                    request=response.request,
                )
        except httpx.HTTPError as error:
            if isinstance(error, httpx.HTTPStatusError):
                status = error.response.status_code
                if status not in {408, 429} and status < 500:
                    raise
            if attempt == 2:
                raise
            sleep(0.5 * 2**attempt)
    raise AssertionError("unreachable")


def is_candidate(title: str) -> bool:
    return any(word in title for word in INCLUDE_KEYWORDS) and not any(
        word in title for word in EXCLUDE_KEYWORDS
    )


def resolve_link(base_url: str, href: str) -> str:
    url = urljoin(base_url, href.strip())
    parts = urlsplit(url)
    if parts.scheme not in {"http", "https"} or not parts.hostname:
        raise ValueError("expected an HTTP(S) link")
    return url


def document_base(soup: BeautifulSoup, response_url: str) -> str:
    base = soup.select_one("base[href]")
    return resolve_link(response_url, base["href"]) if base else response_url


def publication_date(container: Tag, selector: str | None) -> str | None:
    node = container.select_one(selector) if selector else None
    if node is None:
        return None
    for value in (node.get("datetime", ""), node.get_text(" ", strip=True)):
        match = DATE_PATTERN.search(value)
        if match:
            try:
                return date(*map(int, match.groups())).isoformat()
            except ValueError:
                continue
    return None


def parse_list(html: str | bytes, url: str, selectors: Selectors) -> list[Notice]:
    soup = BeautifulSoup(html, "lxml")
    base_url = document_base(soup, url)
    rows = soup.select(selectors.list_item)
    if not rows:
        raise ValueError("list_item selector matched no elements")
    notices = []
    for row in rows:
        title = ""
        try:
            title_node = row.select_one(selectors.title)
            link = row.select_one(selectors.link)
            if title_node:
                title = (title_node.get("title") or title_node.get_text(" ", strip=True)).strip()
            if not title or link is None or not link.get("href", "").strip():
                raise ValueError("list item has no title or link")
            notices.append(Notice(
                title, resolve_link(base_url, link["href"]),
                publication_date(row, selectors.published_at),
            ))
        except (TypeError, ValueError) as error:
            log_error("list_item_failed", error, url=url, title=title)
    return notices


def parse_detail(html: str | bytes, url: str, selectors: Selectors) -> Detail:
    soup = BeautifulSoup(html, "lxml")
    content = soup.select_one(selectors.content)
    if content is None:
        raise ValueError("content selector matched no elements")
    return Detail(
        content, content.get_text("\n", strip=True),
        publication_date(soup, selectors.detail_published_at), document_base(soup, url),
    )


def response_html(response: httpx.Response) -> str | bytes:
    return response.text if response.charset_encoding else response.content
