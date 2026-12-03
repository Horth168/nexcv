import base64
import io

from conftest import auth, register

from app.services.examples import sample_cv


def _new(client, h, **kw):
    body = {"title": "Accountant CV", "template_id": "clarity", "language": "en", "data": sample_cv("en")} | kw
    r = client.post("/api/cvs", headers=h, json=body)
    assert r.status_code == 200, r.text
    return r.json()


def test_crud_duplicate_rename_delete(client, user_headers):
    h = user_headers
    cv = _new(client, h)
    assert cv["version"] == 1 and cv["data"]["personal"]["fullName"] == "Sophea Chan"
    r = client.put(f"/api/cvs/{cv['id']}", headers=h, json={"base_version": 1, "title": "Marketing CV"})
    assert r.json()["title"] == "Marketing CV" and r.json()["version"] == 2
    dup = client.post(f"/api/cvs/{cv['id']}/duplicate", headers=h).json()
    assert dup["id"] != cv["id"] and dup["title"] == "Marketing CV (copy)"
    # editing the copy never touches the original
    data = dup["data"]
    data["personal"]["fullName"] = "Changed"
    client.put(f"/api/cvs/{dup['id']}", headers=h, json={"base_version": dup["version"], "data": data})
    assert client.get(f"/api/cvs/{cv['id']}", headers=h).json()["data"]["personal"]["fullName"] == "Sophea Chan"
    lst = client.get("/api/cvs?q=marketing&sort=title", headers=h).json()
    assert len(lst) == 2 and "data" not in lst[0]
    assert client.delete(f"/api/cvs/{dup['id']}", headers=h).status_code == 200
    assert client.get(f"/api/cvs/{dup['id']}", headers=h).status_code == 404


def test_template_switch_keeps_content(client, user_headers):
    cv = _new(client, user_headers)
    for i, tid in enumerate(["aurora", "ats-pro", "vertex"]):
        r = client.put(f"/api/cvs/{cv['id']}", headers=user_headers, json={"base_version": 1 + i, "template_id": tid})
        assert r.status_code == 200 and r.json()["template_id"] == tid
        assert r.json()["data"] == cv["data"]
    assert client.put(f"/api/cvs/{cv['id']}", headers=user_headers, json={"base_version": 4, "template_id": "nope"}).status_code == 400


def test_other_users_cannot_access(client, user_headers):
    cv = _new(client, user_headers)
    other = auth(register(client, "other@example.com"))
    assert client.get(f"/api/cvs/{cv['id']}", headers=other).status_code == 404
    assert client.put(f"/api/cvs/{cv['id']}", headers=other, json={"base_version": 1, "title": "x"}).status_code == 404
    assert client.delete(f"/api/cvs/{cv['id']}", headers=other).status_code == 404
    assert client.get("/api/cvs").status_code == 401


def test_guest_draft_import_is_idempotent(client, user_headers):
    """Guest registers: the local draft is migrated once, never duplicated (retry / second device)."""
    body = {"title": "Guest draft", "template_id": "graduate", "data": sample_cv("km"), "client_id": "draft-123", "language": "km"}
    a = client.post("/api/cvs", headers=user_headers, json=body).json()
    b = client.post("/api/cvs", headers=user_headers, json=body).json()
    assert a["id"] == b["id"]
    assert len(client.get("/api/cvs", headers=user_headers).json()) == 1
    assert a["data"]["personal"]["fullName"] == "ចាន់ សុភា"


def test_sync_conflict_never_overwrites_newer(client, user_headers):
    cv = _new(client, user_headers)
    web = cv["data"]
    web["summary"]["text"] = "Edited on the website"
    r1 = client.put(f"/api/cvs/{cv['id']}", headers=user_headers, json={"base_version": 1, "data": web})
    assert r1.status_code == 200 and r1.json()["version"] == 2
    # Mini App still had version 1 open
    tg_data = cv["data"] | {"summary": {"kind": "summary", "text": "Edited in Telegram"}}
    r2 = client.put(f"/api/cvs/{cv['id']}", headers=user_headers, json={"base_version": 1, "data": tg_data})
    assert r2.status_code == 409
    server = r2.json()["detail"]["server"]
    assert server["version"] == 2 and server["data"]["summary"]["text"] == "Edited on the website"
    # the user explicitly chooses "keep mine"
    r3 = client.put(f"/api/cvs/{cv['id']}", headers=user_headers, json={"base_version": 2, "data": tg_data})
    assert r3.status_code == 200 and r3.json()["data"]["summary"]["text"] == "Edited in Telegram"


def test_versions_and_restore(client, user_headers):
    cv = _new(client, user_headers)
    d = cv["data"]
    d["personal"]["title"] = "Senior"
    client.put(f"/api/cvs/{cv['id']}", headers=user_headers, json={"base_version": 1, "data": d})
    versions = client.get(f"/api/cvs/{cv['id']}/versions", headers=user_headers).json()
    assert versions and versions[0]["version"] == 1
    r = client.post(f"/api/cvs/{cv['id']}/versions/{versions[0]['id']}/restore", headers=user_headers)
    assert r.json()["data"]["personal"]["title"] == "Digital Marketing Specialist"


def test_data_is_validated_and_trimmed(client, user_headers):
    r = client.post("/api/cvs", headers=user_headers, json={"template_id": "clarity", "data": {
        "personal": {"fullName": "A", "photo": "javascript:alert(1)"}, "unknown": "dropped",
        "sections": ["summary", "bogus", "summary"]}})
    d = r.json()["data"]
    assert d["personal"]["photo"] == "" and "unknown" not in d and d["sections"] == ["summary"]
    too_long = client.post("/api/cvs", headers=user_headers, json={"data": {"summary": {"text": "x" * 5000}}})
    assert too_long.status_code == 422


def test_photo_upload_only_usable_by_owner(client, user_headers):
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), "red").save(buf, "PNG")
    r = client.post("/api/uploads/photo", headers=user_headers, files={"file": ("p.png", buf.getvalue(), "image/png")})
    assert r.status_code == 200 and r.json()["photo"].startswith("upload:photos/")
    photo = r.json()["photo"]
    data = sample_cv("en")
    data["personal"]["photo"] = photo
    mine = client.post("/api/render/preview", headers=user_headers, json={"template_id": "horizon", "data": data}).text
    assert "data:image/jpeg;base64," in mine
    other = auth(register(client, "thief@example.com"))
    theirs = client.post("/api/render/preview", headers=other, json={"template_id": "horizon", "data": data}).text
    assert "data:image/jpeg;base64," not in theirs
    bad = client.post("/api/uploads/photo", headers=user_headers, files={"file": ("x.png", b"<svg onload=1>", "image/png")})
    assert bad.status_code == 415


def test_preview_escapes_html(client):
    data = sample_cv("en")
    data["personal"]["fullName"] = "<script>alert(1)</script>"
    html = client.post("/api/render/preview", json={"template_id": "clarity", "data": data}).text
    assert "<script>alert(1)</script>" not in html and "&lt;script&gt;" in html


def test_letters_crud(client, user_headers):
    cv = _new(client, user_headers)
    r = client.post("/api/letters", headers=user_headers, json={"title": "ABA Bank", "template_id": "metro", "cv_id": cv["id"],
                    "data": {"senderName": "Sophea", "company": "ABA Bank", "jobTitle": "Marketing Officer",
                             "body": "First paragraph.\n\nSecond paragraph."}})
    assert r.status_code == 200 and r.json()["cv_id"] == cv["id"]
    letter = r.json()
    r2 = client.put(f"/api/letters/{letter['id']}", headers=user_headers,
                    json={"base_version": 1, "data": letter["data"] | {"hiringManager": "Ms. Lina"}})
    assert r2.json()["data"]["hiringManager"] == "Ms. Lina"
    assert len(client.get("/api/letters", headers=user_headers).json()) == 1
    html = client.post("/api/render/preview", json={"kind": "letter", "template_id": "metro", "data": r2.json()["data"]}).text
    assert "Ms. Lina" in html and "Second paragraph." in html


def test_examples_library(client):
    for lang in ("en", "km", "zh"):
        lib = client.get(f"/api/examples?lang={lang}").json()
        cats = {x["category"] for x in lib}
        assert {"accounting", "finance", "it", "hospitality", "student", "fresh_graduate", "international"} <= cats
        assert all(x["sample"] is True and x["summary"] and x["skills"] for x in lib)


def test_templates_catalog(client):
    tpls = client.get("/api/templates").json()
    assert len([t for t in tpls if not t["is_premium"]]) == 13
    assert {t["id"] for t in tpls if not t["is_premium"]} >= {"executive-gold", "capital", "monarch"}
    assert len([t for t in tpls if t["is_premium"]]) >= 10
    assert all({"id", "name", "style", "categories", "languages", "layout", "version", "is_active", "preview_url"} <= t.keys() for t in tpls)


def test_inline_photo_storage_for_free_hosting(client, user_headers, monkeypatch):
    from PIL import Image
    from app.config import settings
    monkeypatch.setattr(settings, "STORAGE_PROVIDER", "inline")
    buf = io.BytesIO()
    Image.new("RGB", (40, 40), "blue").save(buf, "PNG")
    r = client.post("/api/uploads/photo", headers=user_headers, files={"file": ("p.png", buf.getvalue(), "image/png")})
    photo = r.json()["photo"]
    assert photo.startswith("data:image/jpeg;base64,")
    data = sample_cv("en")
    data["personal"]["photo"] = photo
    cv = client.post("/api/cvs", headers=user_headers, json={"template_id": "horizon", "data": data}).json()
    assert cv["data"]["personal"]["photo"] == photo


def test_catalog_revision_applies_tiers_once(db):
    from app.models import CvTemplate, SystemSetting
    from app.services.catalog import sync_templates
    db.get(SystemSetting, "catalog_rev").value = {"rev": 1}     # an older database
    db.get(CvTemplate, "capital").is_premium = True
    db.commit()
    sync_templates(db)
    assert db.get(CvTemplate, "capital").is_premium is False
    db.get(CvTemplate, "capital").is_premium = True            # admin decides later: kept from now on
    db.commit()
    sync_templates(db)
    assert db.get(CvTemplate, "capital").is_premium is True
