# Снимок вычисленных стилей всех экранов — чтобы доказать, что чистка кода и CSS не поменяла вид. Не тест.
#   cd tests && LO_ROOT=<корень со сборкой> PYTHONPATH=pwshim SNAP=/путь/файл.json python style_snapshot.py
#   python style_snapshot.py --diff до.json после.json
# Данные и экраны — из audit_layout.py. Время заморожено. Наведение (:hover) и анимации не проверяются.
import sys, os, json
if '--diff' in sys.argv:
    a, b = [json.load(open(f)) for f in sys.argv[-2:]]
    bad = 0
    for k in sorted(set(a) | set(b)):
        x, y = a.get(k, []), b.get(k, [])
        if x == y:
            continue
        sx, sy = set(x), set(y)
        only_a = [l for l in x if l not in sy]
        only_b = [l for l in y if l not in sx]
        bad += 1
        print(k, 'строк до/после', len(x), len(y), 'отличий', len(only_a), len(only_b))
        for l in only_a[:4]: print('   -', l[:400])
        for l in only_b[:4]: print('   +', l[:400])
    print('ОТЛИЧАЮЩИХСЯ ЭКРАНОВ:', bad, 'из', len(a))
    sys.exit(1 if bad else 0)

from playwright.sync_api import sync_playwright
from paths import URL
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'audit_layout.py'), encoding='utf8').read()
ns = {}
exec(src[src.index('SEED = r'):src.index('CHECK = r')], ns)   # SEED, SCREENS, WIDTHS
DUMP = r"""()=>{const P=['display','position','top','left','right','bottom','width','height','margin','padding','border-top','border-right','border-bottom','border-left','border-radius','outline','box-shadow','background-color','background-image','color','opacity','visibility','font-family','font-size','font-weight','line-height','letter-spacing','text-align','text-transform','text-decoration-line','white-space','overflow','text-overflow','flex','flex-direction','flex-wrap','align-items','align-self','justify-content','gap','grid-template-columns','grid-template-rows','grid-column','grid-row','z-index','transform','filter','cursor','pointer-events','content','fill','stroke'];
  const out=[];const one=(e,ps)=>{const cs=getComputedStyle(e,ps||null);if(ps&&(cs.content==='none'||cs.content==='normal'))return null;return P.map((p)=>cs.getPropertyValue(p)).join(';')};
  const path=(e)=>{const a=[];for(;e&&e!==document.body;e=e.parentElement){const i=e.parentElement?[...e.parentElement.children].indexOf(e):0;a.push(e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className?'.'+e.className.trim().replace(/\s+/g,'.'):'')+':'+i)}return a.reverse().join('>')};
  for(const e of [document.body,...document.querySelectorAll('body *')]){if(/^(SCRIPT|STYLE)$/.test(e.tagName))continue;const k=path(e);out.push(k+' | '+one(e)+' | '+[...e.childNodes].filter((n)=>n.nodeType===3).map((n)=>n.textContent).join('')+(e.title?' | '+e.title:''));
    for(const ps of ['::before','::after','::placeholder']){const v=one(e,ps);if(v)out.push(k+ps+' | '+v)}}
  return out}"""
res = {}
with sync_playwright() as p:
    br = p.chromium.launch()
    for (w, h) in ns['WIDTHS'] + [(720, 900)]:
        pg = br.new_page(viewport=dict(width=w, height=h))
        pg.clock.set_fixed_time('2026-12-13T15:00:00')
        pg.add_init_script("let s=1;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
        pg.goto(URL + "/v4/build.html")
        pg.wait_for_selector('#viewSeg button')
        pg.add_style_tag(content='*,*::before,*::after{animation:none!important;transition:none!important}')
        pg.wait_for_timeout(500)
        pg.evaluate(ns['SEED'])
        for name, js in ns['SCREENS']:
            pg.evaluate(js); pg.evaluate("()=>render()"); pg.wait_for_timeout(350)
            res[f'{name}@{w}'] = pg.evaluate(DUMP)
        pg.close()
    br.close()
json.dump(res, open(os.environ['SNAP'], 'w'), ensure_ascii=False)
print('снимок:', len(res), 'экранов,', sum(map(len, res.values())), 'строк')
