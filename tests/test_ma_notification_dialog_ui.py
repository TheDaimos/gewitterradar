"""B2 dialog in a real browser: one save, reopen, clean close. Skipped where Chromium is missing."""
from pathlib import Path

import pytest

sync_api = pytest.importorskip("playwright.sync_api")
FRONTEND = Path(__file__).parents[1] / "frontend"
ORIGIN = "http://gr.test"

SETUP = """async()=>{
 const m=await import('/modules/monitored-areas/notification-settings.js');
 const host=document.createElement('div');document.body.append(host);
 const owner={shadow:host.attachShadow({mode:'open'}),_languageValue:()=>'Deutsch'};
 const state={link_id:'L',source:{connection:'connected',reception_proven:false},targets:{selected:[],
   available:[{key:'mobile_app:a',name:'Testtelefon',critical_supported:true}]},
  preferences:{revision:1,push_enabled:0,notification_mode:'both',closure_enabled:0,quiet_minutes:15,critical_enabled:0,status_push:0}};
 window.calls=[];window.fail=false;window.profileOk=true;
 window.open_=()=>m.openNotificationSettings(owner,{placeName:'Testort',verifyContext:()=>window.profileOk,
  load:async()=>structuredClone(state),
  save:async(id,targets,settings,revision)=>{window.calls.push([targets,settings,revision]);
   if(window.fail)throw new Error('x');
   Object.assign(state.preferences,settings,{revision:revision+1});
   state.targets.selected=targets.map(key=>({key,available:true}));return {preferences:{...state.preferences}};}});
 window.owner=owner;window.open_();
}"""


def serve(route):
    name = route.request.url.removeprefix(ORIGIN).split("?")[0].lstrip("/")
    if not name:
        return route.fulfill(body="<!doctype html><meta charset=utf-8><body>", content_type="text/html")
    path = FRONTEND / name
    if not path.is_file():
        return route.fulfill(status=404)
    kind = {".js": "text/javascript", ".png": "image/png"}.get(path.suffix, "application/octet-stream")
    return route.fulfill(body=path.read_bytes(), content_type=kind)


@pytest.mark.parametrize("size", [(1280, 800), (390, 844)], ids=["desktop", "mobile"])
def test_dialog_saves_once_reopens_and_closes_cleanly(size):
    with sync_api.sync_playwright() as play:
        try:
            browser = play.chromium.launch()
        except sync_api.Error:
            pytest.skip("Chromium not installed")
        page = browser.new_page(viewport={"width": size[0], "height": size[1]})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route(f"{ORIGIN}/**", serve)
        page.goto(ORIGIN + "/")
        page.evaluate(SETUP)
        dialog = page.locator("#gr-ma-notifications")
        mode, device = dialog.locator("select").first, dialog.locator("fieldset input")
        save, status = dialog.locator("footer button"), dialog.locator("[role=status]")

        mode.select_option("storm")                      # push on without a device: nothing is sent
        save.click()
        sync_api.expect(status).to_have_text("Bitte mindestens ein Gerät wählen.")
        assert page.evaluate("window.calls") == []
        device.check()
        page.evaluate("window.fail=true")                # no success message without confirmation
        save.click()
        sync_api.expect(status).to_have_text("Speichern fehlgeschlagen.")
        assert not device.is_checked()
        page.evaluate("window.fail=false")
        mode.select_option("storm")
        device.check()
        save.click()
        sync_api.expect(status).to_have_text("Gespeichert.")
        assert page.evaluate("window.calls.length") == 2

        for close in (lambda: dialog.locator(".gr-ma-topic-close").click(),
                      lambda: dialog.locator(".gr-ma039-back").click(),
                      lambda: page.keyboard.press("Escape")):
            close()
            sync_api.expect(dialog).to_have_count(0)
            page.evaluate("window.open_()")
            sync_api.expect(device).to_be_checked()      # reopened with the stored values
            assert mode.input_value() == "storm"
            save.focus()
        panel = dialog.locator("section").bounding_box()
        assert panel["x"] >= 0 and panel["x"] + panel["width"] <= size[0]
        assert panel["height"] <= size[1]

        page.evaluate("window.profileOk=false")          # profile switched while open: no write
        before = page.evaluate("window.calls.length")
        save.click()
        assert page.evaluate("window.calls.length") == before
        assert errors == []
        browser.close()
