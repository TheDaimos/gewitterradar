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
 const state={link_id:'L',sending_enabled:true,push_limit:30,usage:{attempts_today:{'mobile_app:a':4},held_back_24h:2},source:{connection:'connected',reception_proven:false},targets:{selected:[],
   available:[{key:'mobile_app:a',name:'Testtelefon',critical_supported:true}]},
  preferences:{revision:1,push_enabled:0,notification_mode:'both',closure_enabled:0,quiet_minutes:15,critical_enabled:0,status_push:0}};
 window.calls=[];window.fail=false;window.profileOk=true;
 window.open_=()=>m.openNotificationSettings(owner,{placeName:'Testort',verifyContext:()=>window.profileOk,
  load:async()=>structuredClone(state),
  test:async()=>({status:'accepted'}),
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
        save = dialog.get_by_role("button", name="Speichern")
        status = dialog.locator("[role=status]")

        limit_hint = dialog.locator("[data-hint=limit]")
        sync_api.expect(limit_hint).to_be_hidden()
        assert mode.input_value() == "off" and dialog.get_by_label("Abschlussmeldung senden").is_checked()
        sync_api.expect(dialog).to_contain_text("heute 4 Versandversuche")
        sync_api.expect(dialog).to_contain_text("nicht das verbleibende Tageskontingent")
        sync_api.expect(dialog).to_contain_text("2 Meldungen durch die Versandbegrenzung")
        mode.select_option("strikes")
        sync_api.expect(limit_hint).to_contain_text("auf 30 Blitzmeldungen")
        sync_api.expect(limit_hint).to_contain_text("500 Cloud-Pushs")
        mode.select_option("storm")                      # push on without a device: nothing is sent
        sync_api.expect(limit_hint).to_be_hidden()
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

        dialog.get_by_role("button", name="Probealarm senden").click()   # sends the stored selection
        sync_api.expect(status).to_have_text("Probealarm an Home Assistant übergeben. Bitte am Gerät prüfen.")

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


SWITCHES = """async()=>{
 const m=await import('/modules/monitored-areas/activation-settings.js');
 const host=document.createElement('div');document.body.append(host);
 const owner={shadow:host.attachShadow({mode:'open'}),_languageValue:()=>'Deutsch'};
 const state={capture_requested:false,push_requested:false,capture_running:false,push_running:false,
  capture_blockers:[],push_blockers:['capture_off'],capture_error:null,push_error:null,schema_version:9,
  storage_failing:false,locations_monitored:2,locations_covered:1,push_limit:30,deliveries:{last_limit_at:1,
  strikes:{qualified:33,accepted:30,held_back:3,failed:0,unknown:0,pending:0,not_sent_other:0}}};
 window.calls=[];window.refuse=null;window.admin=true;
 m.openActivationSettings(owner,{verifyContext:()=>window.admin,load:async()=>structuredClone(state),
  setLimit:async value=>{window.calls.push(['limit',value]);state.push_limit=value;return {error:null,state:structuredClone(state)};},
  set:async(name,value)=>{window.calls.push([name,value]);
   if(window.refuse)return {error:window.refuse,state:structuredClone(state)};
   state[name+'_requested']=state[name+'_running']=value;state.push_blockers=state.capture_running?[]:['capture_off'];
   return {error:null,state:structuredClone(state)};}});
}"""


@pytest.mark.parametrize("size", [(1280, 800), (390, 844)], ids=["desktop", "mobile"])
def test_switches_show_state_and_reasons(size):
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
        page.evaluate(SWITCHES)
        dialog = page.locator("#gr-ma-activation")
        capture = dialog.locator("fieldset[data-function=capture]")
        push = dialog.locator("fieldset[data-function=push]")
        sync_api.expect(push.locator("button")).to_be_disabled()
        sync_api.expect(push).to_contain_text("Zuerst die Erfassung einschalten.")
        sync_api.expect(push).to_contain_text("Ältere GewitterRadar-Versionen")
        sync_api.expect(dialog).to_contain_text("1 von 2")
        sync_api.expect(dialog).to_contain_text("33 qualifiziert, 30 von Home Assistant angenommen, 3 durch")
        sync_api.expect(dialog).to_contain_text("Versandbegrenzung hat in den letzten 24 Stunden gegriffen")
        assert page.evaluate("window.calls") == []                  # opening changes nothing
        page.evaluate("window.refuse='insufficient_space'")
        capture.locator("button").click()
        sync_api.expect(dialog.locator("[role=status]")).to_contain_text("Zu wenig Speicherplatz")
        sync_api.expect(capture.locator("[data-state]")).to_have_text("Aus")
        page.evaluate("window.refuse=null")
        capture.locator("button").click()
        sync_api.expect(capture.locator("[data-state]")).to_have_text("Aktiv")
        sync_api.expect(push.locator("[data-state]")).to_have_text("Aus")
        push.locator("button").click()
        sync_api.expect(push.locator("[data-state]")).to_have_text("Aktiv")
        assert page.evaluate("window.calls.at(-1)") == ["push", True]
        panel = dialog.locator("section").bounding_box()
        assert panel["x"] >= 0 and panel["x"] + panel["width"] <= size[0] and panel["height"] <= size[1]
        push.locator("select").select_option("10")
        sync_api.expect(push.locator("select")).to_have_value("10")
        assert page.evaluate("window.calls.at(-1)") == ["limit", 10]
        page.evaluate("window.admin=false")
        push.locator("button").click()
        assert page.evaluate("window.calls.length") == 4
        assert errors == []
        browser.close()
