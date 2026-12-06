import json
from io import BytesIO

import httpx
import pytest
from docx import Document

import attachments
from attachments import extract_attachment


@pytest.mark.parametrize("suffix", ["pdf", "docx"])
def test_corrupt_attachments_return_empty_and_log(suffix, caplog):
    url = f"https://example.invalid/rules.{suffix}"
    transport = httpx.MockTransport(lambda request: httpx.Response(200, content=b"invalid document"))
    with httpx.Client(transport=transport) as client:
        assert extract_attachment(client, url) == ""
    assert json.loads(caplog.records[-1].message)["event"] == "attachment_failed"
    assert json.loads(caplog.records[-1].message)["url"] == url


def test_docx_text_and_size_limits(monkeypatch):
    document = Document()
    document.add_paragraph("报名要求：学生组队参赛")
    buffer = BytesIO()
    document.save(buffer)
    transport = httpx.MockTransport(lambda request: httpx.Response(200, content=buffer.getvalue()))
    url = "https://example.invalid/rules.DOCX?download=1"
    monkeypatch.setattr(attachments, "MAX_ATTACHMENT_CHARS", 4)
    with httpx.Client(transport=transport) as client:
        assert extract_attachment(client, url) == "报名要求"
        monkeypatch.setattr(attachments, "MAX_DOWNLOAD_BYTES", 16)
        assert extract_attachment(client, url) == ""
