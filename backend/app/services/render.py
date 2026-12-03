"""HTML rendering of CVs and cover letters (one source of truth for live preview, share viewer and PDF).

The same HTML is shown in the editor's preview iframe and printed by headless Chromium (services/pdf.py), so
what users see is what they download. Jinja autoescaping is on: user text can never inject markup.
"""
from __future__ import annotations

import re
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

from app.config import settings
from app.cvschema import normalize_cv, normalize_letter
from app.i18n import t
from app.services.catalog import DEFAULT_TEMPLATE, TEMPLATES

TPL_DIR = Path(__file__).resolve().parent.parent / "templates"
FONT_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
_env = Environment(loader=FileSystemLoader(TPL_DIR), autoescape=select_autoescape(["html", "j2"]), trim_blocks=True,
                   lstrip_blocks=True)
SPEC = {tpl["id"]: tpl for tpl in TEMPLATES}
SIDEBAR_KEYS = {"skills", "languages", "certifications", "hobbies", "references"}
SIDEBAR_FAMILIES = {"sidebar-left", "sidebar-right"}
# Premium two-column families: which sections go in the secondary column
SIDE_BY_FAMILY = {
    "sidebar-left": SIDEBAR_KEYS, "sidebar-right": SIDEBAR_KEYS,
    "ribbon": {"skills", "languages", "references", "hobbies"},
    "stripe": {"skills", "languages", "hobbies", "certifications"},
    "curve": {"skills", "languages", "hobbies", "certifications"},
    "arc": {"skills", "languages", "hobbies", "certifications"},
    "luxe": {"skills", "languages", "hobbies"},
    "bars": {"experience", "projects", "volunteer"},
    "editorial": {"education", "skills", "languages", "certifications", "hobbies", "awards"},
}

MONTHS = {
    "en": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    "km": ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"],
}
_YM = re.compile(r"^(\d{4})(?:-(\d{1,2}))?$")


def fmt_date(value: str, lang: str) -> str:
    m = _YM.match((value or "").strip())
    if not m:
        return value or ""
    year, month = m.group(1), m.group(2)
    if not month or not 1 <= int(month) <= 12:
        return year
    if lang == "zh":
        return f"{year}年{int(month)}月"
    return f"{MONTHS.get(lang, MONTHS['en'])[int(month) - 1]} {year}"


def date_range(start: str, end: str, current: bool, lang: str) -> str:
    a = fmt_date(start, lang)
    b = t("cv.present", lang) if current else fmt_date(end, lang)
    if a and b:
        return f"{a} – {b}"
    return a or b


def bullets(text: str) -> list[str]:
    out = []
    for line in (text or "").splitlines():
        line = line.strip().lstrip("-•*·▪").strip()
        if line:
            out.append(line)
    return out


def paragraphs(text: str) -> list[str]:
    return [p.strip() for p in re.split(r"\n\s*\n", text or "") if p.strip()]


_env.filters.update(bullets=bullets, paragraphs=paragraphs)


def template_spec(template_id: str) -> dict:
    return SPEC.get(template_id) or SPEC[DEFAULT_TEMPLATE]


def font_base(for_pdf: bool) -> str:
    return "https://fonts.nexcv.internal" if for_pdf else f"{settings.API_PUBLIC_URL.rstrip('/')}/static/fonts"


def _photo(src: str, owner: str | None) -> str:
    """Uploaded photos are only resolved for their owner (key prefix photos/<owner public id>/)."""
    if src.startswith("upload:"):
        key = src.removeprefix("upload:")
        if not owner or not key.startswith(f"photos/{owner}/") or ".." in key:
            return ""
        from app.services import storage
        return storage.data_url(key) or ""
    return src


def render_cv(data: dict, template_id: str, lang: str, *, watermark: bool, for_pdf: bool = False,
              screen_pages: bool = True, photo_owner: str | None = None) -> str:
    cv = normalize_cv(data)
    spec = template_spec(template_id)
    layout = spec["layout"]
    cv["personal"]["photo"] = _photo(cv["personal"]["photo"], photo_owner) if layout.get("photo") != "none" else ""
    sections = cv["sections"]
    if layout["family"] in SIDE_BY_FAMILY:
        keys = SIDE_BY_FAMILY[layout["family"]]
        side = [s for s in sections if s in keys]
        main = [s for s in sections if s not in keys]
    else:
        side, main = [], sections
    return _env.get_template("cv.html.j2").render(
        cv=cv, p=cv["personal"], L=layout, tid=spec["id"], lang=lang, main=main, side=side,
        t=lambda k, **f: t(k, lang, **f), dr=lambda a, b, c=False: date_range(a, b, c, lang),
        fd=lambda v: fmt_date(v, lang), watermark=watermark, watermark_text=t("watermark", lang),
        font_base=font_base(for_pdf), for_pdf=for_pdf, screen_pages=screen_pages and not for_pdf)


def render_letter(data: dict, template_id: str, lang: str, *, watermark: bool, for_pdf: bool = False,
                  photo_owner: str | None = None) -> str:
    letter = normalize_letter(data)
    spec = template_spec(template_id)
    return _env.get_template("letter.html.j2").render(
        d=letter, L=spec["layout"], tid=spec["id"], lang=lang, t=lambda k, **f: t(k, lang, **f),
        watermark=watermark, watermark_text=t("watermark", lang), font_base=font_base(for_pdf), for_pdf=for_pdf,
        screen_pages=not for_pdf)
