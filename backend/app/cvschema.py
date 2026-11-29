"""The CV / cover-letter content schema shared by the website, the Mini App and the PDF engine.

Content only — no design. Unknown keys are dropped and every string has a length limit, so a client can
never store arbitrary blobs. The TypeScript twin is web/src/lib/cv.ts.
"""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, field_validator

S = 200      # short text
M = 3000     # paragraph
SECTION_KEYS = ["summary", "experience", "education", "skills", "languages", "certifications", "projects", "awards",
                "volunteer", "references", "hobbies"]
DEFAULT_SECTIONS = ["summary", "experience", "education", "skills", "languages"]


class _M(BaseModel):
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=False)


class Personal(_M):
    fullName: str = Field("", max_length=S)
    title: str = Field("", max_length=S)
    photo: str = Field("", max_length=1_500_000)   # data:image/... (resized in browser) or upload:<key>
    phone: str = Field("", max_length=60)
    email: str = Field("", max_length=S)
    address: str = Field("", max_length=S)
    city: str = Field("", max_length=100)
    country: str = Field("", max_length=100)
    linkedin: str = Field("", max_length=S)
    portfolio: str = Field("", max_length=S)
    website: str = Field("", max_length=S)

    @field_validator("photo")
    @classmethod
    def _photo(cls, v: str) -> str:
        if v and not (v.startswith("data:image/jpeg;base64,") or v.startswith("data:image/png;base64,")
                      or v.startswith("data:image/webp;base64,") or v.startswith("upload:")):
            return ""
        return v


class Summary(_M):
    kind: str = Field("summary", pattern="^(summary|objective|intro)$")
    text: str = Field("", max_length=M)


class Experience(_M):
    id: str = Field("", max_length=40)
    jobTitle: str = Field("", max_length=S)
    company: str = Field("", max_length=S)
    location: str = Field("", max_length=S)
    start: str = Field("", max_length=20)   # YYYY-MM or YYYY
    end: str = Field("", max_length=20)
    current: bool = False
    responsibilities: str = Field("", max_length=M)   # one bullet per line
    achievements: str = Field("", max_length=M)


class Education(_M):
    id: str = Field("", max_length=40)
    school: str = Field("", max_length=S)
    degree: str = Field("", max_length=S)
    major: str = Field("", max_length=S)
    location: str = Field("", max_length=S)
    start: str = Field("", max_length=20)
    end: str = Field("", max_length=20)
    description: str = Field("", max_length=M)


class Skill(_M):
    name: str = Field("", max_length=100)
    level: int = Field(0, ge=0, le=5)


class Skills(_M):
    technical: list[Skill] = Field(default_factory=list, max_length=60)
    soft: list[Skill] = Field(default_factory=list, max_length=60)
    languages: list[Skill] = Field(default_factory=list, max_length=20)
    showLevels: bool = False


class Item(_M):
    """Certifications, awards, projects, volunteer: one generic shape."""
    id: str = Field("", max_length=40)
    name: str = Field("", max_length=S)          # certificate / award / project name / volunteer role
    org: str = Field("", max_length=S)           # issuer / organisation
    link: str = Field("", max_length=S)
    start: str = Field("", max_length=20)
    end: str = Field("", max_length=20)
    description: str = Field("", max_length=M)


class Reference(_M):
    id: str = Field("", max_length=40)
    name: str = Field("", max_length=S)
    position: str = Field("", max_length=S)
    company: str = Field("", max_length=S)
    phone: str = Field("", max_length=60)
    email: str = Field("", max_length=S)


class CvData(_M):
    personal: Personal = Field(default_factory=Personal)
    summary: Summary = Field(default_factory=Summary)
    experience: list[Experience] = Field(default_factory=list, max_length=40)
    education: list[Education] = Field(default_factory=list, max_length=20)
    skills: Skills = Field(default_factory=Skills)
    certifications: list[Item] = Field(default_factory=list, max_length=40)
    awards: list[Item] = Field(default_factory=list, max_length=40)
    projects: list[Item] = Field(default_factory=list, max_length=40)
    volunteer: list[Item] = Field(default_factory=list, max_length=20)
    references: list[Reference] = Field(default_factory=list, max_length=10)
    referencesOnRequest: bool = False
    hobbies: list[str] = Field(default_factory=list, max_length=30)
    sections: list[str] = Field(default_factory=lambda: list(DEFAULT_SECTIONS))

    @field_validator("sections")
    @classmethod
    def _sections(cls, v: list[str]) -> list[str]:
        seen: list[str] = []
        for s in v:
            if s in SECTION_KEYS and s not in seen:
                seen.append(s)
        return seen

    @field_validator("hobbies")
    @classmethod
    def _hobbies(cls, v: list[str]) -> list[str]:
        return [h[:80] for h in v if isinstance(h, str)]


class LetterData(_M):
    senderName: str = Field("", max_length=S)
    senderTitle: str = Field("", max_length=S)
    senderEmail: str = Field("", max_length=S)
    senderPhone: str = Field("", max_length=60)
    senderAddress: str = Field("", max_length=S)
    date: str = Field("", max_length=40)
    company: str = Field("", max_length=S)
    companyAddress: str = Field("", max_length=S)
    jobTitle: str = Field("", max_length=S)
    hiringManager: str = Field("", max_length=S)
    jobDescription: str = Field("", max_length=6000)   # kept for the user's reference; not printed
    reasons: str = Field("", max_length=M)
    body: str = Field("", max_length=8000)             # the letter itself (paragraphs separated by blank lines)
    closing: str = Field("", max_length=100)


def _validate(model, data):
    from fastapi import HTTPException
    from pydantic import ValidationError
    try:
        return model.model_validate(data or {}).model_dump()
    except ValidationError as e:
        fields = [".".join(str(x) for x in err["loc"]) for err in e.errors()[:5]]
        raise HTTPException(422, {"code": "invalid_document", "fields": fields}) from None


def normalize_cv(data: dict | None) -> dict:
    return _validate(CvData, data)


def normalize_letter(data: dict | None) -> dict:
    return _validate(LetterData, data)
