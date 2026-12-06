import socket
import sys
from pathlib import Path

import pytest

SCRAPER = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRAPER))


@pytest.fixture(autouse=True)
def block_network(monkeypatch):
    calls = []

    def blocked(*args, **kwargs):
        calls.append(True)
        raise AssertionError("Test attempted to access the network")

    monkeypatch.setattr(socket, "getaddrinfo", blocked)
    monkeypatch.setattr(socket.socket, "connect", blocked)
    monkeypatch.setattr(socket.socket, "connect_ex", blocked)
    yield
    assert not calls


@pytest.fixture
def fixtures_dir():
    return SCRAPER / "fixtures"


@pytest.fixture
def competition_fields():
    return {
        "short_name": "校园创新大赛",
        "category": ["创新创业"],
        "target_majors": ["不限专业"],
        "campuses": [],
        "scut_level": "校级",
        "scut_tier": None,
        "benefit_tags": [],
        "organizer": "校团委",
        "deadlines": {
            "school_signup": "2026-05-15T17:00:00+08:00",
            "official_signup": None,
            "submission": None,
        },
        "team_rule": {"min_size": 2, "max_size": 3, "cross_major_allowed": True},
        "summary": "全校本科生可跨专业组队参赛。",
    }
