"""Playwright E2E test for Gemini-powered right-side menu language switcher.

Tests:
- Right-side floating menu exposes En, Te, Hi, Ta, Kn, Ml selector.
- Switching to Telugu (te) calls POST /api/translate and translates:
  * Dashboard / Subject workspace
  * Anatomy syllabus
  * Detailed Study lesson + Interactive Animation (ANAT-S01-C01-U02)
  * Visual Spotters (OSPE) tab
  * MCQs view
  while preserving English anatomical/medical terms in brackets.
- Selected language persists across reload via localStorage.
- Switching back to English (en) restores original text cleanly with zero page errors.
"""
from __future__ import annotations

import json
import os
import time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("PG_FRONTEND_URL", "http://127.0.0.1:5174").rstrip("/")


def make_te_translation(text: str) -> str:
    # Produce deterministic Telugu script + preserve/append bracketed English medical terms
    specific = {
        "Which year do you want to study?": "మీరు ఏ సంవత్సరం చదవాలనుకుంటున్నారు? (Study Year)",
        "Explore Anatomy": "అనాటమీ సిలబస్ అన్వేషించండి (Anatomy)",
        "Joint Movements": "కీళ్ళ కదలికలు (Joint Movements)",
        "Practice": "అభ్యాసం (Practice)",
        "MCQs": "బహుళైచ్ఛిక ప్రశ్నలు (MCQs)",
        "Pronation": "ప్రొనేషన్ (Pronation)",
        "Brachial plexus": "బ్రాకియల్ ప్లెక్సస్ (Brachial plexus)",
        "Visual Spotters (OSPE)": "విజువల్ స్పాటర్స్ (Visual Spotters OSPE)",
        "Interactive Video Lab": "ఇంటరాక్టివ్ వీడియో ల్యాబ్ (Interactive Video Lab)",
        "Angular & Rotational Movements at Synovial Joints": "సినోవియల్ కీళ్ల వద్ద కోణీయ కదలికలు (Synovial Joints)",
        "Special Compound Movements: Forearm, Foot, Jaw & Scapula": "ప్రత్యేక సమ్మేళన కదలికలు (Forearm, Foot, Jaw & Scapula)",
    }
    if text in specific:
        return specific[text]
    short_tag = text[:28].strip()
    return f"తెలుగు: {short_tag} ({short_tag})" if len(short_tag) > 2 else text


def run() -> None:
    page_errors: list[str] = []
    translate_calls = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1366, "height": 900})
        page = context.new_page()
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        def handle_translate(route):
            nonlocal translate_calls
            translate_calls += 1
            body = json.loads(route.request.post_data or "{}")
            texts = body.get("texts", [])
            target = body.get("targetLang", "en")
            if target == "en":
                out = list(texts)
            else:
                out = [make_te_translation(t) for t in texts]
            route.fulfill(
                status=200,
                content_type="application/json",
                body=json.dumps(
                    {
                        "targetLang": target,
                        "translations": out,
                        "cachedCount": 0,
                        "generatedCount": len(out),
                    },
                    ensure_ascii=False,
                ),
            )

        page.route("**/api/translate", handle_translate)
        page.route(
            "**/api/translate/status",
            lambda route: route.fulfill(
                status=200,
                content_type="application/json",
                body=json.dumps({"configured": True, "model": "gemini-2.5-flash"}),
            ),
        )

        # Sign up a throwaway student so Spotters, Animations, and MCQs are unlocked
        page.goto(f"{BASE}/#/login", wait_until="domcontentloaded")
        email = f"i18n_test_{int(time.time() * 1000)}@example.com"
        page.locator(".login-mode-toggle button", has_text="Create Account").click()
        page.locator("#login-name").fill("I18n Tester")
        page.locator("#login-email").fill(email)
        page.locator("#login-password").fill("TestPass#1234")
        page.locator("form.login-form button[type='submit']").click()
        page.get_by_role("heading", name="Which year do you want to study?").wait_for(timeout=15000)

        # Open right-side floating menu and verify all 6 language options
        menu_btn = page.locator("button.floating-menu-trigger")
        menu_btn.click()
        lang_select = page.locator("#right-menu-language")
        lang_select.wait_for(state="visible", timeout=5000)
        option_values = lang_select.locator("option").evaluate_all(
            "els => els.map(e => e.value)"
        )
        assert option_values == ["en", "te", "hi", "ta", "kn", "ml"], f"Unexpected options: {option_values}"

        # Switch to Telugu
        lang_select.select_option("te")
        page.locator("button.sidebar-collapse-btn").click()
        page.locator(".floating-lang-tag", has_text="TE").wait_for(state="visible", timeout=5000)
        page.wait_for_function(
            "() => document.body.innerText.includes('మీరు ఏ సంవత్సరం చదవాలనుకుంటున్నారు? (Study Year)')",
            timeout=10000,
        )
        assert translate_calls >= 1, "Expected /api/translate to be called"
        stored_lang = page.evaluate("() => localStorage.getItem('pg-notebook:language:v1')")
        assert stored_lang == "te", f"Expected persisted 'te', got {stored_lang!r}"
        print("PASS: Right-side menu switched Dashboard to Telugu with bracketed English terms")

        # Navigate to Anatomy syllabus & verify translated headings
        page.goto(f"{BASE}/#/anatomy", wait_until="domcontentloaded")
        page.wait_for_function(
            "() => document.body.innerText.includes('అనాటమీ సిలబస్ అన్వేషించండి (Anatomy)')",
            timeout=10000,
        )
        print("PASS: Anatomy syllabus translated cleanly")

        # Navigate to Lesson + Interactive Video Lab (ANAT-S01-C01-U02)
        page.goto(f"{BASE}/#/study/ANAT-S01-C01-U02", wait_until="domcontentloaded")
        page.wait_for_function(
            "() => (document.querySelector('h1')?.innerText || '').includes('తెలుగు:') && (document.querySelector('.sp-lab-card')?.innerText || '').includes('తెలుగు:')",
            timeout=12000,
        )
        # Verify interactive animation lab text & spotter tab translate
        page.locator(".learning-tabs button", has_text="Visual Spotters").click()
        page.wait_for_function(
            "() => (document.querySelector('.embedded-spotter-lab')?.innerText || '').includes('తెలుగు:')",
            timeout=12000,
        )
        # Verify spotter pin dot click remains functional while translated
        page.locator(".spotter-pin-dot").first.click()
        print("PASS: Lesson study, animation lab, and visual spotters translated & interactive")

        # Navigate to merged Sectional Anatomy lab (ANAT-S01-C07-U02) sessions & spotters
        page.goto(f"{BASE}/#/study/ANAT-S01-C07-U02", wait_until="domcontentloaded")
        page.wait_for_function(
            "() => (document.querySelector('.diaphragm-lab')?.innerText || '').includes('తెలుగు:')",
            timeout=12000,
        )
        page.locator(".session-sidebar button.session-button").nth(1).click()
        page.wait_for_function(
            "() => (document.querySelector('.abdominal-levels')?.innerText || '').includes('తెలుగు:')",
            timeout=12000,
        )
        page.locator(".session-sidebar button.session-button").nth(2).click()
        page.wait_for_function(
            "() => (document.querySelector('.clinical-triangles')?.innerText || '').includes('తెలుగు:')",
            timeout=12000,
        )
        page.locator(".learning-tabs button", has_text="Visual Spotters").click()
        page.wait_for_function(
            "() => (document.querySelector('.diaphragm-ospe')?.innerText || '').includes('తెలుగు:')",
            timeout=12000,
        )
        print("PASS: Merged Sectional Anatomy (Diaphragm, Abdominal Levels, Clinical Triangles & Spotters) translated cleanly")

        # Verify MCQs translation (stubbing /api/practice/fetch with sufficient bank items)
        sample_questions = [
            {
                "id": f"q-te-{idx}",
                "subject": "Anatomy",
                "module": "Brachial plexus",
                "type": "clinical",
                "difficulty": "light",
                "question": "A lesion of the upper trunk affects which root?",
                "options": ["C5-C6", "C8-T1", "C3-C4", "L4-L5"],
                "answerIndex": 0,
                "explanation": "Erb palsy involves C5-C6.",
                "source": "Test Bank",
            }
            for idx in range(30)
        ]
        page.route(
            "**/api/practice/fetch",
            lambda route: route.fulfill(
                status=200,
                content_type="application/json",
                body=json.dumps(
                    {
                        "mode": "fetch",
                        "source": "bank",
                        "sufficient": True,
                        "promptRequired": False,
                        "bankStats": {"total": 30, "clinical": 30, "theoretical": 0},
                        "items": sample_questions,
                    }
                ),
            ),
        )
        page.route(
            "**/api/practice/bank-stats*",
            lambda route: route.fulfill(
                status=200,
                content_type="application/json",
                body=json.dumps({"total": 30, "clinical": 30, "theoretical": 0}),
            ),
        )
        page.goto(f"{BASE}/#/mcqs", wait_until="domcontentloaded")
        page.locator("form.practice-form button[type='submit']").click()
        page.wait_for_function(
            "() => document.body.innerText.includes('A lesion of the upper trunk') && document.body.innerText.includes('తెలుగు:') && document.body.innerText.includes('(Brachial plexus)')",
            timeout=12000,
        )
        print("PASS: MCQs translated cleanly with English terms preserved in brackets")

        # Reload & confirm persistence of 'te'
        page.reload(wait_until="domcontentloaded")
        page.locator("button.floating-menu-trigger").click()
        assert page.locator("#right-menu-language").input_value() == "te"

        # Switch back to English and verify restoration
        page.locator("#right-menu-language").select_option("en")
        page.goto(f"{BASE}/#/", wait_until="domcontentloaded")
        page.get_by_role("heading", name="Which year do you want to study?").wait_for(timeout=10000)
        assert not page_errors, f"Unexpected pageerrors: {page_errors}"
        print("PASS: Reload persistence and English restore verified with 0 pageerrors")

        browser.close()


if __name__ == "__main__":
    run()
