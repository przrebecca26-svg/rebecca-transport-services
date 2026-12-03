import sys, time
from playwright.sync_api import sync_playwright
rubriques = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: print("ERREUR PAGE", e))
    pg.goto("http://127.0.0.1:4173/#/admin"); time.sleep(3)
    if pg.locator("input[type=email]").count():
        pg.fill("input[type=email]", "przrebecca26@gmail.com"); pg.fill("input[type=password]", "test1234")
        pg.locator("button[type=submit]").first.click(); time.sleep(4)
    pg.screenshot(path="/home/claude/shots/admin-accueil.png")
    for r in rubriques:
        try:
            pg.locator(".ts-burger").first.click(); time.sleep(0.8)
            pg.locator(".ts-menu button, .ts-menu a", has_text=r).first.click(); time.sleep(2.5)
            pg.screenshot(path=f"/home/claude/shots/admin-{r[:12].replace(' ','_')}.png")
            print("ok", r)
        except Exception as e:
            print("KO", r, str(e)[:120])
    b.close()
