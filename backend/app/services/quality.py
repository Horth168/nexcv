"""CV quality checker (Feature D) and completion checklist (Feature B). Rule-based, no AI, fully transparent.

Scoring (100 points), shown to users in the UI as "how this score works":
  Contact information  15   name 4, email 4, phone 4, city/country 3
  Summary              15   present 8, length 40-120 words 4 (Khmer/Chinese: 40-400 characters), no first-person overuse 3
  Experience           30   at least one entry 10, every entry has title+company+dates 8, bullet points 6,
                            measurable results (numbers) 6
  Education            15   at least one entry 10, school + degree 5
  Skills               15   at least 5 skills 10, languages listed 5
  Presentation         10   no inconsistent dates 4, no excessive length 3, no heavy word repetition 3

The score is guidance only and never a guarantee of interviews, employment or ATS results.
Suggestions never rewrite the user's text: they explain what to improve.
"""
from __future__ import annotations

import re
from collections import Counter

from app.cvschema import normalize_cv

WEAK_STARTS = {"responsible for", "worked on", "helped", "in charge of", "duties included", "tasked with", "did"}
FIRST_PERSON = re.compile(r"\b(i|me|my)\b", re.I)
NUM = re.compile(r"\d")
YM = re.compile(r"^(\d{4})(?:-(\d{1,2}))?$")
STOP = {"the", "and", "a", "an", "of", "to", "in", "for", "with", "on", "at", "by", "from", "as", "is", "was", "be",
        "or", "our", "their", "my", "i"}


def _ym(v: str) -> int | None:
    m = YM.match((v or "").strip())
    if not m:
        return None
    return int(m.group(1)) * 12 + (int(m.group(2)) if m.group(2) else 1)


def _is_cjk_or_khmer(text: str) -> bool:
    return bool(re.search(r"[ក-៿一-鿿]", text or ""))


def _lines(text: str) -> list[str]:
    return [l.strip().lstrip("-•*·").strip() for l in (text or "").splitlines() if l.strip()]


def check(data: dict, lang: str = "en") -> dict:
    cv = normalize_cv(data)
    p, problems, strengths = cv["personal"], [], []
    sec: dict[str, dict] = {}

    def issue(code: str, section: str, severity: str = "warning", **params):
        problems.append({"code": code, "section": section, "severity": severity, "params": params})

    # ---- contact (15)
    s = 0
    s += 4 if p["fullName"].strip() else (issue("missing_name", "contact", "error") or 0)
    s += 4 if p["email"].strip() else (issue("missing_email", "contact", "error") or 0)
    s += 4 if p["phone"].strip() else (issue("missing_phone", "contact") or 0)
    s += 3 if (p["city"] or p["country"] or p["address"]).strip() else (issue("missing_location", "contact") or 0)
    if p["email"] and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", p["email"].strip()):
        issue("invalid_email", "contact", "error")
        s -= 2
    sec["contact"] = {"score": max(s, 0), "max": 15}

    # ---- summary (15)
    text = cv["summary"]["text"].strip()
    s = 0
    if not text:
        issue("missing_summary", "summary", "error")
    else:
        s += 8
        if _is_cjk_or_khmer(text):
            ok = 40 <= len(text) <= 400
            n = len(text)
        else:
            n = len(text.split())
            ok = 40 <= n <= 120
        if ok:
            s += 4
        else:
            issue("summary_too_short" if n < 40 else "summary_too_long", "summary")
        if len(FIRST_PERSON.findall(text)) > 3:
            issue("summary_first_person", "summary", "info")
        else:
            s += 3
    sec["summary"] = {"score": s, "max": 15}

    # ---- experience (30)
    exp, s = cv["experience"], 0
    now_ym = None
    if not exp:
        issue("missing_experience", "experience", "error" if "experience" in cv["sections"] else "info")
    else:
        s += 10
        complete = all(e["jobTitle"] and e["company"] and e["start"] for e in exp)
        s += 8 if complete else (issue("incomplete_experience", "experience") or 0)
        with_bullets = [e for e in exp if _lines(e["responsibilities"]) or _lines(e["achievements"])]
        s += 6 if len(with_bullets) == len(exp) else (issue("missing_responsibilities", "experience") or 0)
        all_lines = [l for e in exp for l in _lines(e["responsibilities"]) + _lines(e["achievements"])]
        if any(NUM.search(l) for l in all_lines):
            s += 6
            strengths.append("measurable_results")
        else:
            issue("no_measurable_results", "experience")
        weak = [l for l in all_lines if any(l.lower().startswith(w) for w in WEAK_STARTS)]
        if weak:
            issue("weak_verbs", "experience", "info", count=len(weak), example=weak[0][:60])
        long_lines = [l for l in all_lines if len(l) > 220]
        if long_lines:
            issue("long_bullets", "experience", "info", count=len(long_lines))
        for e in exp:
            a, b = _ym(e["start"]), (None if e["current"] else _ym(e["end"]))
            if e["start"] and a is None or (e["end"] and not e["current"] and b is None):
                issue("bad_date_format", "experience", item=e["jobTitle"][:40])
            elif a and b and b < a:
                issue("end_before_start", "experience", "error", item=e["jobTitle"][:40])
        currents = [e for e in exp if e["current"]]
        if len(currents) > 2:
            issue("many_current_jobs", "experience", "info")
    sec["experience"] = {"score": s, "max": 30}

    # ---- education (15)
    edu, s = cv["education"], 0
    if not edu:
        issue("missing_education", "education", "error")
    else:
        s += 10
        s += 5 if all(e["school"] and (e["degree"] or e["major"]) for e in edu) else (issue("incomplete_education", "education") or 0)
        for e in edu:
            a, b = _ym(e["start"]), _ym(e["end"])
            if a and b and b < a:
                issue("end_before_start", "education", "error", item=e["school"][:40])
    sec["education"] = {"score": s, "max": 15}

    # ---- skills (15)
    sk = cv["skills"]
    n_sk = len([x for x in sk["technical"] + sk["soft"] if x["name"].strip()])
    s = 0
    if n_sk == 0:
        issue("missing_skills", "skills", "error")
    elif n_sk < 5:
        issue("few_skills", "skills", count=n_sk)
        s += 5
    else:
        s += 10
        strengths.append("good_skills")
        if n_sk > 25:
            issue("too_many_skills", "skills", "info", count=n_sk)
    s += 5 if [x for x in sk["languages"] if x["name"].strip()] else (issue("missing_languages", "skills", "info") or 0)
    sec["skills"] = {"score": s, "max": 15}

    # ---- presentation (10)
    s = 10
    corpus = " ".join([text] + [l for e in exp for l in _lines(e["responsibilities"]) + _lines(e["achievements"])])
    words = [w for w in re.findall(r"[A-Za-z]{4,}", corpus.lower()) if w not in STOP]
    common = [(w, c) for w, c in Counter(words).most_common(3) if c >= 5]
    if common:
        issue("repeated_words", "presentation", "info", words=", ".join(w for w, _ in common))
        s -= 3
    if any(pr["code"] in ("end_before_start", "bad_date_format") for pr in problems):
        s -= 4
    total_chars = len(corpus) + sum(len(e["description"]) for e in edu)
    if total_chars > 9000 or len(exp) > 10:
        issue("too_long", "presentation", "warning")
        s -= 3
    if p["photo"] and "ats" in (data.get("_target") or ""):
        issue("photo_ats", "presentation", "info")
    if any(ch in corpus for ch in "★✓➤►◆"):
        issue("special_symbols_ats", "presentation", "info")
    sec["presentation"] = {"score": max(s, 0), "max": 10}

    if sec["contact"]["score"] == 15:
        strengths.append("complete_contact")
    if sec["summary"]["score"] >= 12:
        strengths.append("strong_summary")
    if sec["education"]["score"] == 15:
        strengths.append("complete_education")

    score = sum(v["score"] for v in sec.values())
    return {"score": score, "max": 100, "band": "excellent" if score >= 85 else "good" if score >= 70 else
            "fair" if score >= 50 else "needs_work", "sections": sec, "problems": problems,
            "strengths": strengths, "completion": completion(cv)}


def completion(cv: dict) -> dict:
    p = cv["personal"]
    items = {
        "personal": bool(p["fullName"] and p["title"]),
        "contact": bool(p["email"] and p["phone"]),
        "summary": bool(cv["summary"]["text"].strip()),
        "experience": bool(cv["experience"]),
        "education": bool(cv["education"]),
        "skills": bool([x for x in cv["skills"]["technical"] + cv["skills"]["soft"] if x["name"]]),
    }
    return {"items": items, "percent": round(100 * sum(items.values()) / len(items))}
