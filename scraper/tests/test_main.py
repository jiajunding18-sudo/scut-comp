import json
import sys
from io import BytesIO
from uuid import uuid4

import httpx
import yaml
from docx import Document

import attachments
import extractor
import main
from validate_data import content_hash, load_dataset


def test_content_hash_normalizes_url_but_preserves_page_identity():
    title = "校园创新大赛"
    digest = content_hash("https://EXAMPLE.invalid:443/page.htm?id=1#top", title)
    assert digest == content_hash("https://example.invalid/page.htm?id=1", title)
    assert digest != content_hash("https://example.invalid/page.htm?id=2", title)
    assert digest != content_hash("https://example.invalid/page.htm?id=1", "另一场竞赛")
    assert len(digest) == 64


def test_cli_incremental_merge_is_offline(fixtures_dir, competition_fields, tmp_path, monkeypatch, caplog):
    data_path = tmp_path / "competitions.json"
    summary_path = tmp_path / "last_run_summary.md"
    sources_path = tmp_path / "sources.yaml"
    for name, path in {"DATA_PATH": data_path, "SUMMARY_PATH": summary_path, "SOURCES_PATH": sources_path}.items():
        monkeypatch.setattr(main, name, path)

    sources = yaml.safe_load((fixtures_dir.parent / "sources.yaml").read_text(encoding="utf-8"))
    source = next(source for source in sources["sources"] if source["runner"] == "github")
    source["list_url"] = "https://example.invalid/youth/tzgg/list.htm"
    sources_path.write_text(yaml.safe_dump({"sources": [
        {**source, "list_url": "https://example.invalid/unavailable", "name": "故障信源"},
        {**source, "list_url": "https://example.invalid/local-only", "runner": "local"},
        source,
    ]}, allow_unicode=True), encoding="utf-8")

    verified = {
        **competition_fields,
        "id": "scut-manual-review",
        "title": "已核验竞赛",
        "source": {
            "url": "https://EXAMPLE.invalid:443/verified.htm#old",
            "platform": "人工核验",
            "published_at": "2026-05-10",
        },
        "meta": {
            "content_hash": content_hash("https://example.invalid/old.htm", "旧标题"),
            "review_status": "published",
            "is_verified": True,
            "updated_at": "2026-05-10T10:00:00+08:00",
        },
    }
    original = json.dumps([verified], ensure_ascii=False)
    latest_verified = {**verified, "summary": "抓取期间由人工更新的摘要。"}
    data_path.write_text(original, encoding="utf-8")
    rows = "".join(
        f'<li><a href="{url}"><div class="title"><span>{title}</span></div>'
        '<div class="date">2026-05-10</div></a></li>'
        for url, title in [
            ("/verified.htm#new", verified["title"]),
            ("/network.htm", "网络故障竞赛"),
            ("/attachment.htm", "附件故障竞赛"),
            ("/false-positive.htm", "人员选拔报名"),
            ("/invalid-ai.htm", "模型响应异常竞赛"),
            ("../2026/0511/contest/page.htm#content", "关于开展校园创新大赛报名的通知"),
            ("/winners.htm", "校园创新大赛获奖名单公示"),
            ("/lecture.htm", "图书馆讲座报名"),
        ]
    )
    list_html = f'<meta charset="utf-8"><ul class="main-list">{rows}</ul>'
    detail_html = """
        <meta charset="utf-8">
        <div class="metas"><span class="m2">2026-05-11</span></div>
        <div class="wp_articlecontent">
          <p>请于本周五17:00前完成校内报名。</p>
          <a href="../../files/rules.PDF?download=1">赛事手册</a>
          <a href="/youth/files/signup.docx">报名表</a>
        </div>
        <footer><a href="/unrelated.pdf">站点无关文件</a></footer>
    """

    document = Document()
    document.add_paragraph("DOCX 报名表内容")
    docx_buffer = BytesIO()
    document.save(docx_buffer)
    monkeypatch.setattr(attachments, "pdf_text", lambda data: (line for line in [data.decode()]))

    requests = []

    def website(request):
        path = request.url.path
        requests.append(path)
        if path in {"/unavailable", "/network.htm", "/bad.pdf"}:
            return httpx.Response(404)
        if path == "/youth/tzgg/list.htm":
            return httpx.Response(200, text=list_html)
        if path == "/attachment.htm":
            return httpx.Response(200, text='<article class="wp_articlecontent"><a href="/bad.pdf">手册</a></article>')
        if path in {"/false-positive.htm", "/invalid-ai.htm"}:
            return httpx.Response(200, text='<article class="wp_articlecontent">通知正文</article>')
        if path == "/youth/2026/0511/contest/page.htm":
            return httpx.Response(200, text=detail_html)
        if path == "/youth/2026/files/rules.PDF":
            return httpx.Response(200, content="PDF 手册内容".encode())
        if path == "/youth/files/signup.docx":
            return httpx.Response(200, content=docx_buffer.getvalue())
        raise AssertionError(f"Unexpected request: {path}")

    monkeypatch.setattr(main, "make_client", lambda: httpx.Client(transport=httpx.MockTransport(website)))

    prompts = []

    def gemini(request):
        sent = json.loads(request.content)
        assert "gemini-2.5-flash:generateContent" in request.url.path
        config = sent["generationConfig"]
        assert config["responseMimeType"] == "application/json"
        assert "is_valid_competition" in config["responseSchema"]["properties"]
        instruction = sent["systemInstruction"]["parts"][0]["text"]
        assert "published_at" in instruction and "严禁猜测或编造" in instruction
        prompt = json.loads(sent["contents"][0]["parts"][0]["text"])
        prompts.append(prompt)
        if prompt["title"] == "人员选拔报名":
            result = {"is_valid_competition": False, "competition": None}
        elif prompt["title"] == "模型响应异常竞赛":
            result = {"is_valid_competition": "true", "competition": competition_fields}
        else:
            if "--dry-run" not in sys.argv:
                data_path.write_text(json.dumps([latest_verified], ensure_ascii=False), encoding="utf-8")
            result = {"is_valid_competition": True, "competition": competition_fields}
        return httpx.Response(200, json={"candidates": [{
            "content": {"role": "model", "parts": [{"text": json.dumps(result, ensure_ascii=False)}]},
            "finishReason": "STOP",
        }]})

    real_client = extractor.genai.Client

    def gemini_client(**kwargs):
        kwargs["http_options"].httpx_client = httpx.Client(transport=httpx.MockTransport(gemini))
        return real_client(**kwargs)

    monkeypatch.setenv("GEMINI_API_KEY", uuid4().hex)
    monkeypatch.setattr(extractor.genai, "Client", gemini_client)

    monkeypatch.setattr(sys, "argv", ["main.py", "--runner", "github", "--dry-run"])
    assert main.main() == 0
    assert data_path.read_text(encoding="utf-8") == original
    assert not summary_path.exists()

    monkeypatch.setattr(sys, "argv", ["main.py", "--runner", "github"])
    assert main.main() == 0
    raw, records = load_dataset(data_path)
    assert len(records) == 2
    assert raw[0] == latest_verified
    new = records[1]
    assert new.title == "关于开展校园创新大赛报名的通知"
    assert new.meta.review_status == "published"
    assert not new.meta.is_verified
    assert new.meta.content_hash == content_hash(new.source.url, new.title)
    assert new.source.published_at == "2026-05-11"
    assert prompts[-1]["published_at"] == new.source.published_at
    assert "本周五17:00前" in prompts[-1]["body"]
    assert prompts[-1]["attachments"] == "PDF 手册内容\n\nDOCX 报名表内容"
    summary = summary_path.read_text(encoding="utf-8")
    assert "| 赛事名 | 级别 | 校内截止日 | 原文链接 |" in summary
    assert f"| {new.title} | 校级 | 2026-05-15T17:00:00+08:00 | [原文]({new.source.url}) |" in summary
    assert {json.loads(record.message)["event"] for record in caplog.records} >= {
        "list_failed", "detail_failed", "attachment_failed", "extraction_failed",
    }
    assert "/verified.htm" not in requests
    assert "/local-only" not in requests
    assert all("lecture" not in path and "winners" not in path for path in requests)

    requests.clear()
    snapshot = data_path.read_bytes()
    assert main.main() == 0
    assert "/youth/2026/0511/contest/page.htm" not in requests
    assert data_path.read_bytes() == snapshot
    assert summary_path.read_text(encoding="utf-8") == summary
