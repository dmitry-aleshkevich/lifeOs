# 17.12 · «Бросить курить»: запускается сама один раз (удалил — не возвращается); данные старой лесенки не теряются и не мешают
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-17T12:00:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;save()}")
    assert ev("()=>!!smokeOf()&&S.smAuto===1&&hwList().some(w=>w.kind==='smoke')")
    # данные версии до 17.12: лесенка, окна, галочки, отметки с нарушениями
    ev("""()=>{const p=smokeOf();p.start='2026-12-10';p.d={ev:[{id:'o1',ts:+new Date('2026-12-10T12:00'),day:'2026-12-10',v:'bb'}],adj:{'2026-12-12':12},bf:{'2026-12-16':1},ck:{},ladder:[{k:2,a:'2026-12-14',b:'2026-12-17',bb:1,cap:null}],lv2:1,cfg:{base:20},q:1,ses:[{id:'s1',at:+new Date('2026-12-11T12:00'),day:'2026-12-11',strength:3,why:'привычка',plan:'вода',out:'passed',dur:1}]};save()}""")
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    ev("()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;UI.view='prog';UI.progId='smoke';render()}"); pg.clock.run_for(300)
    assert 'Замер' in pg.inner_text('.smc') and ev("()=>[smN(smokeOf(),'2026-12-10'),smN(smokeOf(),'2026-12-12'),smokeOf().d.ses.length,smokeOf().d.quit]") == [1, 12, 1, '2027-01-01']
    ev("()=>{UI.smWk=-1;render()}"); assert '12' in pg.inner_text('.sm-week')
    assert pg.locator('#smq').count() == 0      # всплывающей плашки «Сколько сегодня?» больше нет
    ev("()=>{S.programs=S.programs.filter(q=>q.kind!=='smoke');S.home.ws=hwList().filter(x=>x.kind!=='smoke');save()}")
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    assert ev("()=>!smokeOf()")
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
