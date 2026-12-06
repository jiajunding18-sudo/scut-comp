import gzip

import httpx
import pytest

import fetch as fetching
from attachments import find_attachments
from fetch import Notice, is_candidate, load_sources, parse_detail, parse_list


def test_youth_notice_fixtures_and_relative_links(fixtures_dir):
    source = next(
        source for source in load_sources(fixtures_dir.parent / "sources.yaml")
        if source.runner == "github"
    )
    notices = parse_list((fixtures_dir / "list.html").read_bytes(), source.list_url, source.selectors)
    assert len(notices) == 10
    first = notices[0]
    assert first == Notice(
        "关于组织申报2026年“中国大学生自强之星”个人项目和科创团体项目的通知",
        "https://www2.scut.edu.cn/youth/2026/1203/c25651a641967/page.htm",
        "2026-12-03",
    )
    assert [notice for notice in notices if is_candidate(notice.title)] == [Notice(
        "关于举办“欣旺达”杯华南理工大学第二十届“挑战杯”大学生课外学术科技作品竞赛的通知",
        "https://www2.scut.edu.cn/youth/2026/1109/c25651a639855/page.htm",
        "2026-11-09",
    )]

    detail = parse_detail((fixtures_dir / "detail.html").read_bytes(), first.url, source.selectors)
    assert detail.text.startswith("各二级团委（团总支）：")
    assert "12月7日（周一）17:00前" in detail.text
    assert detail.published_at == first.published_at
    assert find_attachments(detail.content, detail.base_url) == [
        "https://www2.scut.edu.cn/_upload/article/files/ba/76/29288143429bbabc28e36ca633cb/"
        "d6721914-da2c-473d-9291-053762cef124.docx",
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
