# 23.12 (OPEN п. 163) · страница «Разрешить» (/connect/): вход, согласие, возврат только в Claude. Облако подменено
import os
from playwright.sync_api import sync_playwright
from paths import URL
FAKE = """(()=>{const L=window.__log=[],g=(k,d)=>new URLSearchParams(location.search).get(k)||d;let s=g('in')?{user:{id:'u'}}:null;
window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:s}}),signInWithPassword:async(x)=>{if(x.password!=='ok')return{error:{status:400}};s={user:{id:'u'}};return{error:null}},
oauth:{getAuthorizationDetails:async(i)=>{L.push(i);if(i==='old')return{data:null,error:{message:'x'}};const to=g('to','https://claude.ai/api/mcp/auth_callback');return i==='again'?{data:{redirect_url:to+'?code=1'}}:{data:{authorization_id:i,redirect_uri:to,client:{name:'Claude'},scope:'email'}}},
approveAuthorization:async(i,o)=>{L.push(['yes',i,o]);return{data:{redirect_url:'https://claude.ai/api/mcp/auth_callback?code=1'}}},denyAuthorization:async(i,o)=>({data:{redirect_url:'https://claude.ai/api/mcp/auth_callback?error=access_denied'}})}}})}})()"""
with sync_playwright() as p:
    br = p.chromium.launch(); cx = br.new_context(viewport=dict(width=390, height=780)); cx.set_default_timeout(8000); errs = []; went = []
    cx.route("**/cdn.jsdelivr.net/**", lambda r: r.fulfill(body=FAKE, content_type="text/javascript"))
    def back(r): went.append(r.request.url); r.fulfill(body="ok", content_type="text/html")
    for host in ("claude.ai", "evil.example"): cx.route("https://%s/**" % host, back)
    m = cx.new_page(); m.on("pageerror", lambda e: errs.append(str(e)))
    def at(q, title): m.goto(URL + "/connect/index.html" + q); m.wait_for_function("(t)=>document.querySelector('#title').textContent===t", arg=title)
    at("?authorization_id=a1", "Подключение LifeOS"); m.locator('#login').wait_for(state='visible'); assert not m.locator('#ask').is_visible()
    m.fill('#email', 'a@b.c'); m.fill('#password', 'no'); m.click('#login button'); m.wait_for_function("()=>document.querySelector('#err').textContent.includes('Неверная')")
    m.fill('#password', 'ok'); m.click('#login button'); m.locator('#ask').wait_for(state='visible'); assert not went and 'выдуманное' in m.locator('#info').inner_text() and not m.locator('#err').is_visible()
    if os.environ.get('SHOT'): m.screenshot(path=os.environ['SHOT'])
    m.click('#yes'); m.wait_for_url("https://claude.ai/**"); assert went == ['https://claude.ai/api/mcp/auth_callback?code=1'], went
    at("?authorization_id=a1&in=1", "Подключить к Claude?"); m.click('#no'); m.wait_for_url("https://claude.ai/**"); assert 'access_denied' in went[-1]
    m.goto(URL + "/connect/index.html?authorization_id=again&in=1"); m.wait_for_url("https://claude.ai/**")
    n = len(went)   # чужой адрес возврата, похожий адрес, устаревший запрос, страница без запроса
    for q in ("?authorization_id=a1&in=1&to=https://evil.example/api/mcp/auth_callback", "?authorization_id=again&in=1&to=https://claude.ai.evil.example/api/mcp/auth_callback", "?authorization_id=a1&in=1&to=https://claude.ai/other", "?authorization_id=a1&in=1&to=javascript:alert(1)", "?authorization_id=old&in=1", ""):
        at(q, "Не получилось"); assert not m.locator('#ask').is_visible() and len(went) == n, q
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
