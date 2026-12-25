# Общая часть тестов переводчика: страница translator/ с поддельными сетью, входом и микрофоном
from urllib.parse import urlparse
import os
from paths import ROOT
SHOTS = os.environ.get("TR_SHOTS")
# микрофон — тон, которым управляет voice(): true — речь (дрожит по громкости), false — тишина комнаты, null — ровный громкий гул, "cafe" — голоса вокруг, тише речи
STUB = """window.calls=[];window.reply=null;window.delay=150;window.done=true;window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{}}})},
 functions:{invoke:async(n,{body})=>{calls.push(body);if(body.mode==='ping')return{data:{ok:true,t:[1]}};if(body.mode==='usage'){if(window.usage?.error)return{data:usage};if(body.balance!==undefined)usage.balance={left:body.balance,at:new Date().toISOString()};return{data:{ok:true,...usage}}}if(body.mode==='speak')return{data:{ok:false,error:'server'}};
  const fin=done,own=typeof reply==='function'?reply(body):reply;await new Promise(r=>setTimeout(r,window.delay));if(own||window.reply)return{data:own||window.reply};
  const to=body.from===body.a?body.b:body.a,v={ru:'Давай завтра встретимся в семь?',vi:'Ngày mai mình gặp nhau lúc bảy giờ nhé?'};
  return{data:{ok:true,source:body.from,target:to,original:body.text||v[body.from],translation:v[to],t:[40,80,1500],...(fin?{}:{done:false})}}}}})};
 window.story=(o,t,end=true)=>{let k=0;window.reply=(b)=>{const n=Math.min(k++,o.length-1),original=o.slice(0,n+1).join(' ');return{ok:true,original,translation:t.slice(0,n+1).join(' '),...(n<o.length-1||!end?{done:false}:{})}}};
 window.gains=new Set();window.level=false;window.voice=on=>{window.level=on};
 const loudness=()=>{const r=Math.random();return level===null?.3:level==='cafe'?(r<.3?.008:.03+r*.05):level?(r<.25?.01:.2+r*.4):.0006};
 setInterval(()=>gains.forEach(g=>{g.gain.value=loudness()}),40);
 navigator.mediaDevices.getUserMedia=async()=>{const c=new AudioContext();await c.resume();const o=c.createOscillator(),g=c.createGain(),d=c.createMediaStreamDestination();g.gain.value=.0006;gains.add(g);o.connect(g).connect(d);o.start();return d.stream};
 Object.defineProperty(window,'speechSynthesis',{value:undefined});"""
TYPES = dict(html="text/html", js="text/javascript", css="text/css", png="image/png", json="application/json")
def serve(route):
    u = urlparse(route.request.url)
    if u.scheme == "blob": return route.continue_()
    if u.netloc != "tr.test": return route.fulfill(body=STUB, content_type="text/javascript")
    f = ROOT / "translator" / (u.path.lstrip("/") or "index.html")
    route.fulfill(body=f.read_bytes(), content_type=TYPES[f.suffix[1:]]) if f.exists() else route.fulfill(status=404)

class Translator:
    def __init__(self, p, eager=True):  # eager — «переводить, пока говорят»; в приложении по умолчанию выключено
        self.br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        cx = self.br.new_context(viewport=dict(width=390, height=780), has_touch=True, permissions=["clipboard-read", "clipboard-write"])
        self.pg = pg = cx.new_page(); self.errs = []; pg.set_default_timeout(12000)
        pg.on("pageerror", lambda e: self.errs.append(str(e)))
        cx.route("**/*", serve)
        pg.add_init_script("localStorage.getItem('lifeos.translator.langs')||localStorage.setItem('lifeos.translator.langs','[\"ru\",\"vi\"]')")
        if eager: pg.add_init_script("localStorage.getItem('lifeos.translator.eager')||localStorage.setItem('lifeos.translator.eager','true')")
        pg.goto("https://tr.test/"); pg.wait_for_selector(".s0 .mic")
        self.ev, self.wait = pg.evaluate, pg.wait_for_timeout
    def shot(self, name):
        if SHOTS: self.wait(350); self.pg.screenshot(path=f"{SHOTS}/tr-{name}.png")
    def box(self, s): return self.pg.locator(s).bounding_box()
    def idle(self): self.pg.wait_for_function("!document.querySelector('#openFeed').disabled")
    def sent(self): return self.ev("calls.filter(c=>c.mode=='translate').length")
    def last(self): return self.ev("calls.filter(c=>c.mode=='translate').at(-1)")
    def log(self, event): return self.ev("e=>JSON.parse(localStorage.getItem('lifeos.translator.log')).filter(x=>x[1]==e).map(x=>x[2])", event)
    def whole(self): return len(self.log("send"))  # отправки целиком, когда черновика не хватило
    def tap(self, side): self.pg.click(f".s{side} .mic"); self.pg.wait_for_selector(f".s{side} .mic.rec")
    def hold(self, side):
        b = self.box(f".s{side} .mic"); self.pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2); self.pg.mouse.down(); self.pg.wait_for_selector(f".s{side} .mic.rec")
