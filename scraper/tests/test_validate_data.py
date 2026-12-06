import copy
import json

import pytest

import validate_data
from validate_data import content_hash, load_dataset


@pytest.fixture
def record(competition_fields):
    url = "https://example.invalid/notice.htm"
    title = "校园创新大赛"
    return {
        **competition_fields, "id": "scut-example-1", "title": title,
        "source": {"url": url, "platform": "校团委官网", "published_at": "2026-05-11"},
        "meta": {
            "content_hash": content_hash(url, title), "review_status": "published",
            "is_verified": False, "updated_at": "2026-05-11T10:00:00+08:00",
        },
    }


@pytest.mark.parametrize(("path", "invalid"), [
    (("category",), ["无效分类"]),
    (("campuses",), ["不明校区"]),
    (("scut_level",), "国际级"),
    (("scut_tier",), "校定D类"),
    (("benefit_tags",), ["未定义标签"]),
    (("meta", "review_status"), "draft"),
    (("meta", "is_verified"), "false"),
    (("meta", "content_hash"), "sha256-hex-string"),
    (("source", "published_at"), "2026-02-30"),
    (("deadlines", "school_signup"), "2026-05-15T09:00:00Z"),
    (("deadlines", "school_signup"), "2026-02-30T09:00:00+08:00"),
    (("team_rule", "max_size"), "3"),
    (("team_rule", "max_size"), 1),
    (("status",), "open"),
])
def test_invalid_record_rejected(tmp_path, record, path, invalid):
    data = tmp_path / "competitions.json"
    target = record[path[0]] if len(path) == 2 else record
    target[path[-1]] = invalid
    data.write_text(json.dumps([record]), encoding="utf-8")
    with pytest.raises(ValueError, match=path[0]):
        load_dataset(data)


def test_duplicate_records_make_validator_fail(tmp_path, record, monkeypatch, capsys):
    data = tmp_path / "competitions.json"
    duplicate = copy.deepcopy(record)
    duplicate["source"]["url"] += "#different-fragment"
    data.write_text(json.dumps([record, duplicate]), encoding="utf-8")
    monkeypatch.setattr(validate_data, "DATA_PATH", data)
    assert validate_data.main() == 1
    output = capsys.readouterr().err
    assert "duplicate id" in output
    assert "duplicate meta.content_hash" in output
    assert "duplicate source.url + title" in output
