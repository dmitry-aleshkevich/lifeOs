# 4.0 · баги: отступ слева у задач «Недели»; архивные задачи не показываются в «Списке»
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];
  const t=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),Object.assign({id,type:'дела',where:'',due:''},o||{})));
  t('Зал',{min:60,at:'10:00'},{due:'2026-12-02'});t('Живая',{min:10},{where:'today'});t('Старая',{min:10},{where:'today',archived:true});
  UI.view='tasks';UI.sys='дела';UI.env='week';save();render()}"""
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1700, height=1000)).new_page()
    pg.add_init_script("localStorage.setItem('lifeos.v4.homeday','\"off\"')")   # 20.12 (п. 149): здесь прежний вид — список с «Сегодня», Фокус, минутка, таймлайн справа
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T08:30:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev(SEED); pg.clock.run_for(300)
    d = ev("()=>{const s=document.querySelector('.wkc[data-date=\"2026-12-02\"] .slot[data-rid=Зал]'),c=s.closest('.wkc');return s.getBoundingClientRect().left-c.getBoundingClientRect().left}")
    assert d <= 4, d   # слот у левого края колонки, без отступа под ось времени
    ev("()=>{UI.env='list';render()}"); pg.clock.run_for(300)
    ids = ev("()=>[...document.querySelectorAll('.card')].map(c=>c.dataset.cid)")
    assert 'Живая' in ids and 'Старая' not in ids, ids
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
