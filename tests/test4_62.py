# 29.12 · «Не курю»: появляется сама один раз (удалил — не возвращается) и ждёт кнопку; старая «Бросить курить» переезжает сама, данные прошлых версий не теряются, счёт сам не начинается
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_context(viewport=dict(width=1440, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-28T21:50:00")
    pg.add_init_script("localStorage.getItem('lifeos.v1')||localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v4/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(800)
    ev = pg.evaluate
    day = "()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;UI.view='prog';UI.progId='smoke';save();render()}"
    ev(day)
    assert ev("()=>smokeOf().name==='Не курю'&&!smNow(smokeOf()).on&&S.smAuto===1&&hwList().some(w=>w.kind==='smoke')")
    # как у него 27.12: плавный план до 1 января, старые планы по умолчанию, отметок нет, плюс данные версии до 17.12
    ev("""()=>{const p=smokeOf();p.name='Бросить курить';p.start='2026-12-10';p.d={v3:1,quit:'2027-01-01',plans:{'кофе':'глоток воды и пройтись 5 минут','скука':'гитара'},log:[{id:'l1',k:'last',ts:+new Date('2026-12-20T22:00')}],ev:[{id:'o1',ts:+new Date('2026-12-10T12:00'),day:'2026-12-10',v:'bb'}],adj:{'2026-12-12':12},bf:{'2026-12-16':1},ck:{},
      ladder:[{k:2,a:'2026-12-14',b:'2026-12-17',bb:1,cap:null}],lv2:1,cfg:{base:20},q:1,ses:[{id:'s1',at:+new Date('2026-12-11T12:00'),day:'2026-12-11',strength:3,why:'привычка',plan:'вода',out:'passed',dur:1}]};save()}""")
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    # перенёс сам при открытии: имя и планы; ни старая дата, ни старая «последняя» счёт не запускают
    assert ev("()=>[smokeOf().name,smNow(smokeOf()).on,smokeOf().d.v4]") == ['Не курю', False, 1]
    ev(day); pg.clock.run_for(300)
    assert 'Готов?' in pg.inner_text('.smc') and 'ждёт кнопку' in pg.inner_text('#view') and ev("()=>[smN(smokeOf(),'2026-12-10'),smN(smokeOf(),'2026-12-12'),smokeOf().d.ses.length,smokeOf().d.plans['скука'],smokeOf().d.plans['кофе']]") == [1, 12, 1, 'гитара', 'беру с собой или сажусь там, где не курят']
    ev("()=>{UI.smWk=-3;render()}"); assert '12' in pg.inner_text('.sm-week')
    # нажал — счёт переживает перезапуск; переименовал сам — больше не трогаем
    pg.click('.smc >> text=Хочу бросить курить'); pg.clock.run_for(300); assert ev("()=>smNow(smokeOf()).from") == 'с 21:50'
    ev("()=>{smokeOf().name='Бросить курить';save()}"); pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    assert ev("()=>[smokeOf().name,smNow(smokeOf()).on,smNow(smokeOf()).from]") == ['Бросить курить', True, 'с 21:50']
    ev("()=>{S.programs=S.programs.filter(q=>q.kind!=='smoke');S.home.ws=hwList().filter(x=>x.kind!=='smoke');save()}")
    pg.reload(); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(800)
    assert ev("()=>!smokeOf()")
    # добавил заново — снова ждёт кнопку
    assert ev("()=>{smokeAdd();return[!!smokeOf(),smNow(smokeOf()).on]}") == [True, False]
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
