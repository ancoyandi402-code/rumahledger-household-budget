"""Smoke test + screenshot script for RumahLedger. Loads every view at
1280x720, collects console errors and failed requests, exercises the
interactions, and writes the four submission screenshots."""
import json, sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8080"
OUT = "/home/hatch/workspace/makefun/household-budget/entry/screenshots"

def main():
    errors, failed = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome")
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("requestfailed", lambda r: failed.append(r.url))

        # Overview
        page.goto(BASE + "/#/overview", wait_until="networkidle")
        page.wait_for_timeout(400)
        hero = page.locator(".hero-amount").inner_text()
        print("hero safe-to-spend:", hero)
        assert hero == "$133.62", hero
        page.screenshot(path=f"{OUT}/1-overview.png")

        # Envelopes
        page.goto(BASE + "/#/envelopes", wait_until="networkidle")
        page.wait_for_timeout(300)
        print("envelope cards:", page.locator(".envelope-grid .card").count())
        page.screenshot(path=f"{OUT}/2-envelopes.png")

        # Bills (+ goals snapshot)
        page.goto(BASE + "/#/bills", wait_until="networkidle")
        page.wait_for_timeout(300)
        print("bill rows:", page.locator("table tbody tr").count())
        page.screenshot(path=f"{OUT}/3-bills-goals.png")

        # What-If with one slider moved (Dining 376.15 -> 200)
        page.goto(BASE + "/#/whatif", wait_until="networkidle")
        page.wait_for_timeout(300)
        slider = page.locator('[data-whatif="dining"]')
        slider.fill("200")
        page.wait_for_timeout(200)
        print("what-if projected saved:", page.locator("#wi-saved").inner_text())
        print("what-if projected rate:", page.locator("#wi-rate").inner_text())
        page.screenshot(path=f"{OUT}/4-whatif.png")

        # Ledger: add an entry, verify totals move
        page.goto(BASE + "/#/ledger", wait_until="networkidle")
        page.wait_for_timeout(300)
        before = page.locator("text=entries shown").inner_text()
        print("ledger before:", before)
        page.click('[data-action="add-entry"]')
        page.fill('input[name="description"]', "Test entry - smoke")
        page.fill('input[name="amount"]', "10.00")
        page.click('button[type="submit"]')
        page.wait_for_timeout(300)
        after = page.locator("text=entries shown").inner_text()
        print("ledger after add:", after)
        assert "43 entries shown" in after, after
        # totals moved: overview spent should now be 5685.53
        page.goto(BASE + "/#/overview", wait_until="networkidle")
        page.wait_for_timeout(300)
        spent = page.locator(".grid-3 .card:nth-child(2) .stat-value").inner_text()
        print("overview spent after add:", spent)
        assert spent == "$5,685.53", spent

        # Edit a cap on Envelopes, verify hero moves
        page.goto(BASE + "/#/envelopes", wait_until="networkidle")
        page.wait_for_timeout(300)
        cap = page.locator('[data-cap-for="dining"]')
        cap.fill("500")
        cap.press("Enter")
        page.wait_for_timeout(300)
        page.goto(BASE + "/#/overview", wait_until="networkidle")
        page.wait_for_timeout(300)
        hero2 = page.locator(".hero-amount").inner_text()
        print("hero after cap change (500 cap, +10 entry):", hero2)
        # remaining = 6210-500+350... cap total 6210-350+500=6360; spent 5685.53; remaining 674.47; /4 = 168.62
        assert hero2 == "$168.62", hero2

        # Month start date change
        page.locator("#month-start").fill("10")
        page.locator("#month-start").press("Enter")
        page.wait_for_timeout(300)
        dayline = page.locator(".hero-side .hero-label").inner_text()
        print("day line after month-start 10:", dayline)
        assert "day 17 of 30" in dayline.lower(), dayline

        # Split view renders + settle-up present
        page.goto(BASE + "/#/split", wait_until="networkidle")
        page.wait_for_timeout(300)
        settle = page.locator(".hero div").nth(1).inner_text()
        print("settle-up:", settle)

        # Goals: add funds
        page.goto(BASE + "/#/goals", wait_until="networkidle")
        page.wait_for_timeout(300)
        funds = page.locator('[data-funds-for="g01"]')
        funds.fill("100")
        page.click('[data-action="add-funds"][data-id="g01"]')
        page.wait_for_timeout(300)
        print("goal g01 after +100:", page.locator(".grid-3 .card").first.inner_text()[:200])

        # Every nav link works
        for route in ["overview", "envelopes", "ledger", "bills", "goals", "whatif", "split"]:
            page.goto(BASE + f"/#/{route}", wait_until="networkidle")
            page.wait_for_timeout(200)
            assert page.locator(".view-head h2").count() == 1, route
        print("all 7 views render")

        browser.close()
    print("CONSOLE ERRORS:", errors)
    print("FAILED REQUESTS:", failed)
    assert not errors, errors
    assert not failed, failed
    print("SMOKE OK")

if __name__ == "__main__":
    main()
