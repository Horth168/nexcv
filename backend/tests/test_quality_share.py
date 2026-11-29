from datetime import timedelta

from app.models import CvShareLink
from app.services import quality
from app.services.examples import sample_cv
from app.utils import utcnow


def test_empty_cv_lists_missing_fields():
    r = quality.check({})
    codes = {p["code"] for p in r["problems"]}
    assert {"missing_name", "missing_email", "missing_summary", "missing_education", "missing_skills"} <= codes
    assert r["score"] < 20 and r["completion"]["percent"] == 0


def test_good_cv_scores_well_and_is_deterministic():
    a, b = quality.check(sample_cv("en")), quality.check(sample_cv("en"))
    assert a == b
    assert a["score"] >= 75 and "measurable_results" in a["strengths"]
    assert sum(s["max"] for s in a["sections"].values()) == 100


def test_suggestions_for_weak_and_inconsistent_content():
    cv = sample_cv("en")
    cv["experience"][0].update(responsibilities="Responsible for sales\nHelped the team", achievements="", start="2024-05",
                               end="2023-01", current=False)
    for e in cv["experience"][1:]:
        e["achievements"] = ""
        e["responsibilities"] = "Worked on reports"
    codes = {p["code"] for p in quality.check(cv)["problems"]}
    assert {"weak_verbs", "end_before_start", "no_measurable_results"} <= codes


def test_khmer_and_chinese_summary_length_rules():
    for lang in ("km", "zh"):
        r = quality.check(sample_cv(lang), lang)
        assert r["sections"]["summary"]["score"] >= 12, lang


def test_quality_endpoint(client):
    r = client.post("/api/quality/check", json={"data": sample_cv("zh"), "language": "zh"})
    assert r.status_code == 200 and r.json()["max"] == 100


# ---------------------------------------------------------------- sharing
def _cv(client, h):
    return client.post("/api/cvs", headers=h, json={"title": "Shared", "template_id": "clarity", "data": sample_cv("en")}).json()


def test_share_create_view_revoke(client, user_headers):
    cv = _cv(client, user_headers)
    s = client.post(f"/api/cvs/{cv['id']}/shares", headers=user_headers, json={}).json()
    token = s["token"]
    assert len(token) >= 30 and s["url"].endswith(token) and str(cv["id"]) not in s["url"]
    r = client.post(f"/api/share/{token}", json={})
    assert r.status_code == 200 and "Sophea Chan" in r.json()["html"]
    assert "noindex" in r.headers["x-robots-tag"]
    assert client.post("/api/share/not-a-real-token", json={}).status_code == 404
    assert client.delete(f"/api/cvs/{cv['id']}/shares/{s['id']}", headers=user_headers).json()["status"] == "revoked"
    assert client.post(f"/api/share/{token}", json={}).status_code == 404     # stops working immediately


def test_share_password_and_expiry(client, user_headers, db):
    cv = _cv(client, user_headers)
    s = client.post(f"/api/cvs/{cv['id']}/shares", headers=user_headers, json={"password": "s3cret", "expires_in_days": 7}).json()
    assert client.post(f"/api/share/{s['token']}", json={}).status_code == 401
    assert client.post(f"/api/share/{s['token']}", json={"password": "wrong"}).status_code == 401
    assert client.post(f"/api/share/{s['token']}", json={"password": "s3cret"}).status_code == 200
    link = db.get(CvShareLink, s["id"])
    link.expires_at = utcnow() - timedelta(seconds=1)
    db.commit()
    assert client.post(f"/api/share/{s['token']}", json={"password": "s3cret"}).status_code == 404


def test_only_owner_manages_shares(client, user_headers):
    from conftest import auth, register
    cv = _cv(client, user_headers)
    other = auth(register(client, "x@example.com"))
    assert client.post(f"/api/cvs/{cv['id']}/shares", headers=other, json={}).status_code == 404
