import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, StringConstraints
from pydantic import field_validator, model_validator

Category = Literal[
    "数学建模", "电子与硬件", "计算机与AI", "光电与物理", "机械与机器人",
    "创新创业", "文商与外语", "艺术与设计", "全学科通用", "其他",
]
Campus = Literal["五山", "大学城", "国际校区"]
ScutLevel = Literal["国家级", "省级", "校级", "院级"]
ScutTier = Literal["校定A类", "校定B类", "校定C类"]
BenefitTag = Literal["保研参考", "创新学分", "综测加分", "免报名费", "有奖金"]
ReviewStatus = Literal["published", "archived"]
Runner = Literal["github", "local"]
ContentHash = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


class StrictModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


def validate_deadline(value: str | None) -> str | None:
    if value is not None:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?\+08:00", value):
            raise ValueError("expected an ISO 8601 datetime with +08:00")
        datetime.fromisoformat(value)
    return value


def validate_url(value: str) -> str:
    if any(character.isspace() for character in value):
        raise ValueError("URL must not contain whitespace")
    HttpUrl(value)
    return value


class Deadlines(StrictModel):
    school_signup: str | None
    official_signup: str | None
    submission: str | None

    _validate_dates = field_validator("school_signup", "official_signup", "submission")(
        validate_deadline
    )


class TeamRule(StrictModel):
    min_size: int = Field(ge=1)
    max_size: int = Field(ge=1)
    cross_major_allowed: bool

    @model_validator(mode="after")
    def check_size_range(self):
        if self.max_size < self.min_size:
            raise ValueError("max_size must be at least min_size")
        return self


class CompetitionFields(StrictModel):
    short_name: str
    category: list[Category]
    target_majors: list[str]
    campuses: list[Campus]
    scut_level: ScutLevel
    scut_tier: ScutTier | None
    benefit_tags: list[BenefitTag]
    organizer: str
    deadlines: Deadlines
    team_rule: TeamRule
    summary: str


class Source(StrictModel):
    url: str
    platform: str
    published_at: str

    _validate_url = field_validator("url")(validate_url)

    @field_validator("published_at")
    @classmethod
    def check_published_at(cls, value: str) -> str:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError("expected a publication date in YYYY-MM-DD format")
        date.fromisoformat(value)
        return value


class Meta(StrictModel):
    content_hash: ContentHash
    review_status: ReviewStatus
    is_verified: bool
    updated_at: str

    @field_validator("updated_at")
    @classmethod
    def check_updated_at(cls, value: str) -> str:
        if "T" not in value or datetime.fromisoformat(value).utcoffset() is None:
            raise ValueError("expected an ISO 8601 datetime with a timezone")
        return value


class Competition(CompetitionFields):
    id: str
    title: str
    source: Source
    meta: Meta


class ExtractionResult(StrictModel):
    is_valid_competition: bool
    competition: CompetitionFields | None

    @model_validator(mode="after")
    def check_result(self):
        if self.is_valid_competition != (self.competition is not None):
            raise ValueError("competition must be populated only for a valid competition")
        return self
