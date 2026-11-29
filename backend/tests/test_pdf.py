"""Real PDF generation with headless Chromium in all three languages (requires `playwright install chromium`)."""
import io

import pytest
from pypdf import PdfReader

from app.services.examples import sample_cv

pytestmark = pytest.mark.pdf


def _pdf(client, headers=None, **body):
    r = client.post("/api/render/pdf", headers=headers or {}, json=body)
    assert r.status_code == 200, r.text
    assert r.content.startswith(b"%PDF-")
    return r, PdfReader(io.BytesIO(r.content))


def _fonts(reader) -> set[str]:
    out = set()
    for page in reader.pages:
        for f in ((page.get("/Resources") or {}).get("/Font") or {}).values():
            f = f.get_object()
            desc = f.get("/FontDescriptor") or (f.get("/DescendantFonts") or [{}])[0].get_object().get("/FontDescriptor")
            if desc:
                d = desc.get_object()
                if d.get("/FontFile2") or d.get("/FontFile3") or d.get("/FontFile"):
                    out.add(str(f.get("/BaseFont")))
    return out


@pytest.mark.parametrize("lang,needle", [("en", "Sophea Chan"), ("zh", "陈素菲"), ("km", "ចាន់")])
def test_pdf_each_language_is_real_text_with_embedded_fonts(client, lang, needle):
    r, reader = _pdf(client, template_id="clarity", language=lang, data=sample_cv(lang))
    text = "".join(p.extract_text() for p in reader.pages)
    assert needle in text                    # selectable / searchable text, not an image
    assert _fonts(reader)                    # fonts are embedded
    assert r.headers["x-watermarked"] == "0"  # free template -> never watermarked
    assert "�" not in text              # no replacement characters


def test_long_cv_spans_multiple_pages(client):
    data = sample_cv("en", long=True)
    data["experience"] = data["experience"] * 2
    _, reader = _pdf(client, template_id="horizon", language="en", data=data)
    assert len(reader.pages) >= 2
    assert "Mekong Retail Group" in reader.pages[-1].extract_text() or len(reader.pages) > 2


def test_watermark_rules(client, user_headers, db):
    from app.models import User
    from app.services import entitlements
    # guest + premium template -> watermark
    r, reader = _pdf(client, template_id="aurora", language="en", data=sample_cv("en"))
    assert r.headers["x-watermarked"] == "1" and "Upgrade to Premium" in reader.pages[0].extract_text()
    # free user + premium template -> watermark
    r, _ = _pdf(client, headers=user_headers, template_id="aurora", language="en", data=sample_cv("en"))
    assert r.headers["x-watermarked"] == "1"
    # premium user -> clean
    entitlements.grant(db, db.query(User).one(), source="admin", reason="test")
    db.commit()
    r, reader = _pdf(client, headers=user_headers, template_id="aurora", language="en", data=sample_cv("en"))
    assert r.headers["x-watermarked"] == "0" and "Upgrade to Premium" not in reader.pages[0].extract_text()


def test_watermark_cannot_be_bypassed_from_frontend(client):
    r, _ = _pdf(client, template_id="executive-gold", language="km", data=sample_cv("km") | {"premium": True, "watermark": False})
    assert r.headers["x-watermarked"] == "1"


def test_saved_cv_and_letter_pdf(client, user_headers):
    cv = client.post("/api/cvs", headers=user_headers, json={"title": "Mine", "template_id": "metro", "data": sample_cv("zh"), "language": "zh"}).json()
    r = client.get(f"/api/cvs/{cv['id']}/pdf", headers=user_headers)
    assert r.status_code == 200 and r.content.startswith(b"%PDF-")
    letter = client.post("/api/letters", headers=user_headers, json={"title": "L", "template_id": "metro", "language": "km",
                         "data": {"senderName": "សុភា", "company": "ធនាគារ ABA", "body": "សូមគោរព។\n\nអរគុណ។"}}).json()
    r = client.get(f"/api/letters/{letter['id']}/pdf", headers=user_headers)
    assert r.status_code == 200 and "ABA" in PdfReader(io.BytesIO(r.content)).pages[0].extract_text()


def test_every_template_renders(client):
    for t in client.get("/api/templates").json():
        r = client.post("/api/render/preview", json={"template_id": t["id"], "language": "en", "data": sample_cv("en")})
        assert r.status_code == 200 and "Sophea Chan" in r.text, t["id"]


def test_unicode_file_names(client):
    r = client.post("/api/render/pdf", json={"template_id": "clarity", "language": "km", "data": sample_cv("km"), "title": "ចាន់ សុភា 陈"})
    assert r.status_code == 200 and "filename*=UTF-8''" in r.headers["content-disposition"]
