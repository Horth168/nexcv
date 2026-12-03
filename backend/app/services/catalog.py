"""Template catalog: design configuration only. CV content never lives here.

Each template picks a layout *family* (the page structure) and design tokens (colours, fonts, heading style,
photo shape). The seed is idempotent: `sync_templates()` inserts new templates and updates design/version of
existing ones without touching admin choices such as is_active / is_premium overrides made later.
"""
from sqlalchemy.orm import Session

from app.models import CvTemplate

NAVY, BLUE, GOLD, SLATE, GREEN = "#101827", "#356AE6", "#C7A66A", "#64748B", "#15966A"

T = dict  # readability

TEMPLATES: list[dict] = [
    # ------------------------------------------------------------------ FREE (10)
    T(id="clarity", name="Clarity", style="minimal", premium=False, cats=["administration", "customer_service", "general"],
      layout=T(family="classic", accent=NAVY, heading="caps-rule", font="sans", photo="none", align="left")),
    T(id="ats-pro", name="ATS Pro", style="ats", premium=False, cats=["accounting", "finance", "it", "engineering", "general"],
      layout=T(family="ats", accent="#111827", heading="caps", font="sans", photo="none", align="left")),
    T(id="student-start", name="Student Start", style="student", premium=False, cats=["student"],
      layout=T(family="banner", accent=BLUE, band="#EAF0FD", band_text=NAVY, heading="bar", font="sans", photo="round")),
    T(id="graduate", name="Graduate", style="fresh_graduate", premium=False, cats=["fresh_graduate", "student"],
      layout=T(family="sidebar-left", accent=BLUE, sidebar="#F1F5F9", sidebar_text=NAVY, heading="caps-rule", font="sans",
               photo="round")),
    T(id="horizon", name="Horizon", style="modern", premium=False, cats=["it", "marketing", "sales", "general"],
      layout=T(family="sidebar-left", accent=BLUE, sidebar=NAVY, sidebar_text="#F8FAFC", heading="caps", font="sans",
               photo="round")),
    T(id="ledger", name="Ledger", style="corporate", premium=False, cats=["accounting", "finance", "administration"],
      layout=T(family="classic", accent="#1E3A5F", heading="underline", font="serif", photo="none", align="center")),
    T(id="metro", name="Metro", style="professional", premium=False, cats=["sales", "marketing", "management"],
      layout=T(family="banner", accent=BLUE, band=BLUE, band_text="#FFFFFF", heading="caps-rule", font="sans", photo="square")),
    T(id="harbor", name="Harbor", style="professional", premium=False, cats=["hospitality", "customer_service"],
      layout=T(family="sidebar-right", accent="#0F766E", sidebar="#F0FDFA", sidebar_text="#134E4A", heading="bar", font="sans",
               photo="round")),
    T(id="scholar", name="Scholar", style="minimal", premium=False, cats=["education", "student"],
      layout=T(family="timeline", accent="#4F46E5", heading="caps", font="sans", photo="none")),
    T(id="global", name="Global", style="international", premium=False, cats=["international", "general"],
      layout=T(family="split", accent=NAVY, heading="caps-rule", font="sans", photo="square")),

    # ------------------------------------------------------------------ PREMIUM (12)
    T(id="executive-gold", name="Executive Gold", style="executive", premium=False, cats=["management", "finance"],
      layout=T(family="classic", accent=NAVY, accent2=GOLD, heading="gold-rule", font="serif", photo="none", align="center")),
    T(id="aurora", name="Aurora", style="creative", premium=True, cats=["marketing", "creative", "general"],
      layout=T(family="creative", accent="#7C3AED", accent2="#EC4899", heading="pill", font="sans", photo="round")),
    T(id="summit", name="Summit", style="executive", premium=True, cats=["management", "sales"],
      layout=T(family="banner", accent=GOLD, band=NAVY, band_text="#F8FAFC", heading="caps-rule", font="sans", photo="round")),
    T(id="vertex", name="Vertex", style="modern", premium=True, cats=["it", "engineering"],
      layout=T(family="sidebar-left", accent="#0284C7", sidebar="#0B1220", sidebar_text="#E2E8F0", heading="caps", font="sans",
               photo="square", bars=True)),
    T(id="prism", name="Prism", style="creative", premium=True, cats=["marketing", "sales", "creative"],
      layout=T(family="sidebar-right", accent="#F97316", sidebar="#FFF7ED", sidebar_text="#7C2D12", heading="pill", font="sans",
               photo="round", bars=True)),
    T(id="capital", name="Capital", style="corporate", premium=False, cats=["finance", "accounting", "management"],
      layout=T(family="split", accent="#14532D", accent2=GOLD, heading="underline", font="serif", photo="none")),
    T(id="atlas", name="Atlas", style="international", premium=True, cats=["international", "management"],
      layout=T(family="sidebar-left", accent=GOLD, sidebar="#1E293B", sidebar_text="#F1F5F9", heading="gold-rule", font="serif",
               photo="round")),
    T(id="nova", name="Nova", style="modern", premium=True, cats=["it", "marketing", "general"],
      layout=T(family="timeline", accent=BLUE, accent2=GREEN, heading="bar", font="sans", photo="round")),
    T(id="monarch", name="Monarch", style="executive", premium=False, cats=["management", "administration"],
      layout=T(family="sidebar-right", accent=NAVY, sidebar="#F8FAFC", sidebar_text=NAVY, heading="gold-rule", font="serif",
               photo="square", accent2=GOLD)),
    T(id="zen", name="Zen", style="minimal", premium=True, cats=["education", "administration", "general"],
      layout=T(family="classic", accent="#334155", heading="spaced", font="sans", photo="round", align="center")),
    T(id="forge", name="Forge", style="professional", premium=True, cats=["engineering", "it"],
      layout=T(family="banner", accent="#DC2626", band="#18181B", band_text="#FAFAFA", heading="bar", font="sans",
               photo="square", bars=True)),
    T(id="pulse", name="Pulse", style="modern", premium=True, cats=["sales", "customer_service", "hospitality"],
      layout=T(family="creative", accent=GREEN, accent2=BLUE, heading="caps-rule", font="sans", photo="round", bars=True)),
    # ------------------------------------------------------------------ PREMIUM signature collection (7)
    T(id="meridian", name="Meridian", style="professional", premium=True, cats=["management", "marketing", "general"],
      layout=T(family="ribbon", accent="#0F4C75", accent2="#081F33", sidebar="#0E3A57", sidebar_text="#F8FAFC", heading="plain",
               font="sans", photo="round", icons=True)),
    T(id="apex", name="Apex", style="modern", premium=True, cats=["marketing", "sales", "it"],
      layout=T(family="stripe", accent=BLUE, sidebar="#E8EDF7", sidebar_text=NAVY, heading="plain", font="sans", photo="round")),
    T(id="aurum", name="Aurum", style="executive", premium=True, cats=["administration", "management", "finance"],
      layout=T(family="luxe", accent="#3A2E23", accent2="#C2B193", heading="plain", font="sans", photo="square")),
    T(id="cobalt", name="Cobalt", style="corporate", premium=True, cats=["education", "administration", "customer_service"],
      layout=T(family="bars", accent="#0B74C4", heading="plain", font="sans", photo="square", bars=True)),
    T(id="monochrome", name="Monochrome", style="minimal", premium=True, cats=["sales", "marketing", "general"],
      layout=T(family="editorial", accent="#111111", heading="plain", font="sans", photo="square")),
    T(id="contour", name="Contour", style="international", premium=True, cats=["management", "international", "it"],
      layout=T(family="curve", accent="#0F3460", accent2="#3B5B8C", sidebar="#0F3460", sidebar_text="#F8FAFC", heading="plain",
               font="sans", photo="round", bars=True)),
    T(id="lumen", name="Lumen", style="creative", premium=True, cats=["management", "education", "creative"],
      layout=T(family="arc", accent="#6A60B5", band="#5B4F99", band_text="#FFFFFF", sidebar="#8F86D4", sidebar_text="#FFFFFF",
               heading="plain", font="sans", photo="round")),
]

TEMPLATE_VERSION = 1
DEFAULT_TEMPLATE = "clarity"
STYLES = ["minimal", "modern", "corporate", "executive", "creative", "student", "fresh_graduate", "professional", "ats",
          "international"]
JOB_CATEGORIES = ["accounting", "finance", "administration", "sales", "marketing", "it", "engineering", "hospitality",
                  "customer_service", "education", "management", "student", "fresh_graduate", "international"]


CATALOG_REV = 2   # bump to re-apply free/premium tiers + order from code ONCE (rev 2: Executive Gold, Capital, Monarch free)


def _ordered() -> list[dict]:
    return [t for t in TEMPLATES if not t["premium"]] + [t for t in TEMPLATES if t["premium"]]


def sync_templates(db: Session) -> None:
    from app.models import SystemSetting
    order = {spec["id"]: i for i, spec in enumerate(_ordered())}
    for spec in TEMPLATES:
        i = order[spec["id"]]
        row = db.get(CvTemplate, spec["id"])
        if row is None:
            db.add(CvTemplate(id=spec["id"], name=spec["name"], style=spec["style"], categories=spec["cats"],
                              is_premium=spec["premium"], layout=spec["layout"], version=TEMPLATE_VERSION,
                              sort_order=i, preview_url=f"/templates/{spec['id']}.jpg"))
        elif row.version < TEMPLATE_VERSION or row.layout != spec["layout"]:
            row.layout, row.version = spec["layout"], max(row.version + 1, TEMPLATE_VERSION)
    db.flush()
    rev = db.get(SystemSetting, "catalog_rev")
    if rev is None or int((rev.value or {}).get("rev", 0)) < CATALOG_REV:
        # one-time catalog change: tiers and order come from code; later admin edits are kept
        for spec in TEMPLATES:
            row = db.get(CvTemplate, spec["id"])
            if row:
                row.is_premium, row.sort_order = spec["premium"], order[spec["id"]]
        if rev is None:
            db.add(SystemSetting(key="catalog_rev", value={"rev": CATALOG_REV}))
        else:
            rev.value = {"rev": CATALOG_REV}
    db.commit()


def serialize(t: CvTemplate) -> dict:
    return {"id": t.id, "name": t.name, "style": t.style, "categories": t.categories, "is_premium": t.is_premium,
            "languages": t.languages, "layout": t.layout, "version": t.version, "is_active": t.is_active,
            "preview_url": t.preview_url}
