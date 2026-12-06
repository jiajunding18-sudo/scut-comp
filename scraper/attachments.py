from collections.abc import Iterator
from io import BytesIO
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

import httpx
import pdfplumber
from bs4 import Tag
from docx import Document

from fetch import fetch, resolve_link
from logging_utils import log_error

MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024
MAX_DOCX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
MAX_ATTACHMENT_CHARS = 12_000


def attachment_type(url: str) -> str:
    return PurePosixPath(unquote(urlsplit(url).path)).suffix.lower()


def find_attachments(content: Tag, base_url: str) -> list[str]:
    links = {}
    for tag in content.select("a[href]"):
        href = tag["href"].strip()
        if not href:
            continue
        if attachment_type(href) in {".pdf", ".docx"}:
            url = resolve_link(base_url, href)
            links[urlsplit(url)._replace(fragment="").geturl()] = None
    return list(links)


def pdf_text(content: bytes) -> Iterator[str]:
    with pdfplumber.open(BytesIO(content)) as pdf:
        for page in pdf.pages:
            yield page.extract_text() or ""


def docx_text(content: bytes) -> Iterator[str]:
    with ZipFile(BytesIO(content)) as archive:
        if sum(member.file_size for member in archive.infolist()) > MAX_DOCX_UNCOMPRESSED_BYTES:
            raise ValueError("uncompressed DOCX exceeds the size limit")
    document = Document(BytesIO(content))
    for paragraph in document.paragraphs:
        yield paragraph.text
    for table in document.tables:
        for row in table.rows:
            yield " | ".join(cell.text for cell in row.cells)


def extract_attachment(client: httpx.Client, url: str) -> str:
    try:
        response = fetch(client, url, max_bytes=MAX_DOWNLOAD_BYTES)
        parser = {".pdf": pdf_text, ".docx": docx_text}[attachment_type(url)]
        remaining = MAX_ATTACHMENT_CHARS
        parts = []
        blocks = parser(response.content)
        try:
            for block in blocks:
                block = block.strip()
                if not block:
                    continue
                parts.append(block[:remaining])
                remaining -= len(block) + 1  # 包含拼接时的换行。
                if remaining <= 0:
                    break
        finally:
            blocks.close()
        if not parts:
            raise ValueError("attachment has no extractable text")
        return "\n".join(parts)
    except Exception as error:
        log_error("attachment_failed", error, url=url)
        return ""
