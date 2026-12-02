"""The assistant is a harness: the model proposes typed JSON, code gates it, failures go back, max 3 tries.
The network is intercepted inside this test only, so no key and no real API call is involved."""
import json
from pathlib import Path

import pytest

playwright = pytest.importorskip("playwright.sync_api")

PAGE = (Path(__file__).resolve().parents[2] / "site" / "index.html").as_uri()
BAD = {"ideas": [{"hook": "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen", "beats": ["a", "b", "c"], "payoff": "p"}]}
GOOD = {"ideas": [{"hook": "Short honest hook", "beats": ["First beat", "Second beat", "Third beat"], "payoff": "A clear payoff"}]}


def _reply(obj):
    return {"status": 200, "content_type": "application/json", "body": json.dumps({"content": [{"type": "text", "text": json.dumps(obj)}]})}


def _open(p, answers):
    b = p.chromium.launch()
    pg = b.new_page()
    calls = []

    def handler(route):
        calls.append(json.loads(route.request.post_data))
        route.fulfill(**_reply(answers[min(len(calls) - 1, len(answers) - 1)]))

    pg.route("https://api.anthropic.com/**", handler)
    pg.goto(PAGE)
    pg.evaluate("localStorage.setItem('reelsmith_api_key', 'test-key-for-intercepted-network')")
    pg.reload()
    pg.click("text=Explainer")
    pg.click("#b-next")
    pg.click("#b-ai")
    return b, pg, calls


def test_bad_answer_is_rejected_then_good_one_accepted():
    with playwright.sync_playwright() as p:
        b, pg, calls = _open(p, [BAD, GOOD])
        pg.click("text=Suggest story ideas")
        pg.wait_for_selector("text=passed the checks after 2 tries")
        assert len(calls) == 2
        assert "failed these checks" in calls[1]["messages"][0]["content"]
        assert "15 words" in calls[1]["messages"][0]["content"]
        b.close()


def test_cap_stops_after_three_bad_answers():
    with playwright.sync_playwright() as p:
        b, pg, calls = _open(p, [BAD])
        pg.click("text=Suggest story ideas")
        pg.wait_for_selector("text=No answer passed the checks in 3 tries")
        assert len(calls) == 3
        b.close()


def test_without_a_key_nothing_is_sent_and_helper_trims_hook():
    with playwright.sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        sent = []
        pg.route("https://api.anthropic.com/**", lambda r: (sent.append(1), r.abort()))
        pg.goto(PAGE)
        pg.click("text=Explainer")
        pg.click("#b-next")
        pg.fill("input[aria-label^='Hook']", "one two three four five six seven eight nine ten eleven twelve thirteen fourteen")
        pg.click("#b-ai")
        pg.click("text=Tighten my hook")
        pg.wait_for_selector("text=BUILT-IN")
        assert sent == []
        b.close()
