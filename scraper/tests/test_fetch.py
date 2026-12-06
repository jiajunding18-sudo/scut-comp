import gzip

import httpx
import pytest

import fetch as fetching
from attachments import find_attachments
from fetch import is_candidate, load_sources, parse_detail, parse_list


def test_cms_html_and_relative_links(fixtures_dir):
    source = next(
        source for source in load_sources(fixtures_dir.parent / "sources.yaml")
        if source.runner == "github"
    )
    notices = parse_list((fixtures_dir / "list.html").read_bytes(), source.list_url, source.selectors)
    assert [notice.published_at for notice in notices] == ["2026-05-11", "2026-05-12", "2026-05-12"]
    contest, = [notice for notice in notices if is_candidate(notice.title)]
    assert contest.title == "关于开展校园创新大赛报名的通知"
    assert contest.url == "https://www2.scut.edu.cn/youth/2026/0511/contest/page.htm#content"

    selectors = source.selectors.model_copy(update={"detail_published_at": ".article-date"})
    detail = parse_detail((fixtures_dir / "detail.html").read_bytes(), contest.url, selectors)
    assert "本周五17:00前" in detail.text
    assert detail.published_at == "2026-05-11"
    assert find_attachments(detail.content, detail.base_url) == [
        "https://www2.scut.edu.cn/youth/2026/files/rules.PDF?download=1",
        "https://www2.scut.edu.cn/youth/files/signup.docx",
    ]


@pytest.mark.parametrize(("title", "expected"), [
    ("全国大学生数学竞赛", True),
    ("挑战杯校内选拔通知", True),
    ("蓝桥杯参赛通知", True),
    ("请于本周报名", True),
    ("竞赛获奖名单", False),
    ("大赛结果公示", False),
    ("科创讲座报名", False),
    ("补考报名", False),
    ("暑假安排", False),
])
def test_keyword_filter(title, expected):
    assert is_candidate(title) is expected


def test_fetch_retries_and_decodes_compressed_response(monkeypatch):
    statuses = iter([503, 200])
    waits = []
    monkeypatch.setattr(fetching, "sleep", waits.append)

    def respond(request):
        assert "SCUT-CompHub" in request.headers["User-Agent"]
        status = next(statuses)
        return httpx.Response(status, headers={"Content-Encoding": "gzip"}, content=gzip.compress(b"OK"))

    with httpx.Client(transport=httpx.MockTransport(respond), headers={"User-Agent": fetching.USER_AGENT}) as client:
        assert fetching.fetch(client, "https://example.invalid").content == b"OK"
    assert waits == [0.5]
