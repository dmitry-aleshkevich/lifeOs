# 17.12 · «Курение 2.0», расчёт: план от даты нуля, промежутки, вопрос после паузы, серые дни, жвачка по часам, чистые дни после срыва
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
    ev("""()=>{window.D=()=>skInit({});window.at=(s)=>new Date(s).getTime();window.add=(d,k,s,o)=>skApply(d,Object.assign({id:k+s+Math.random(),k,at:at(s)},o||{}))}""")
    # план: замер 17–18, раз в 1:15 / 2:15 / 4 ч, ноль с 26.12; примерно 13 / 7 / 4 в день
    assert ev("()=>skPlan(D(),'2026-12-17').map(s=>[s.k,s.a,s.b,s.gap,s.n])") == [['m', '2026-12-17', '2026-12-18', 0, 20], [1, '2026-12-19', '2026-12-21', 75, 13],
        [2, '2026-12-22', '2026-12-23', 135, 7], [3, '2026-12-24', '2026-12-25', 240, 4], [0, '2026-12-26', '2099-12-31', 0, 0]]
    # другая дата нуля: этапы без дыр
    for q in ['2026-12-20', '2026-12-22', '2026-12-28', '2027-01-10']:
        ks = ev("(q)=>{const d=D();d.quit=q;const r=[];for(let x='2026-12-17';x<=q;x=skAdd(x,1))r.push(skStage(d,x).k);return r}", q)
        assert ks[0] == 'm' and ks[-1] == 0 and 0 not in ks[:-1] and (len(ks) < 7 or ks.count('m') == 2), (q, ks)
    # база: замер, но не меньше 15; вручную — важнее
    assert ev("()=>{const d=D();d.adj['2026-12-18']=30;return[skBase(d,'2026-12-18'),skBase(d,'2026-12-19')]}") == [20, 30]
    assert ev("()=>{const d=D();d.adj['2026-12-17']=3;const a=skBase(d,'2026-12-19');d.base=12;return[a,skBase(d,'2026-12-19')]}") == [15, 12]
    # часы: после сигареты ждать промежуток; пропуск сдвигает; пропущенные не копятся
    r = ev("""()=>{const d=D();d.ok['2026-12-17']=d.ok['2026-12-18']=1;const o=[];o.push(skView(d,at('2026-12-19T10:00'),null).title);add(d,'smoke','2026-12-19T10:00');
      const v=skView(d,at('2026-12-19T10:33'),null);o.push(v.title,v.big,v.lines[0]);o.push(skView(d,at('2026-12-19T11:15'),null).title);
      add(d,'skip','2026-12-19T11:20');o.push(skView(d,at('2026-12-19T12:00'),null).lines[0]);return o}""")
    assert r == ['Можно одну', 'Ещё рано', '42:00', 'Следующая в 11:15', 'Можно одну', 'Следующая в 12:35'], r
    # пустой день — серый (не чистый), про него спрашивают; «не помню» — больше не спрашивают
    r = ev("""()=>{const d=D(),n=at('2026-12-18T10:00'),o=[skKnown(d,'2026-12-17'),skNow(d,n).ask.day];skAct(d,'a-day:2026-12-17:x',n,null,'a').ev.forEach(e=>skApply(d,e));
      o.push(skKnown(d,'2026-12-17'),skNow(d,n).ask);skApply(d,{id:'q',k:'ans',day:'2026-12-17',n:0,at:n});o.push(skKnown(d,'2026-12-17'),skN(d,'2026-12-17'));return o}""")
    assert r == [False, '2026-12-17', False, None, True, 0], r
    # пауза 4 часа: «Сколько было с …»; ответ 2 — две сигареты внутри паузы
    r = ev("""()=>{const d=D();add(d,'smoke','2026-12-17T10:00');const n=at('2026-12-17T14:00'),v=skView(d,n,null),o=[skNow(d,n-6e4).ask,v.mid];skAct(d,v.chips[2].k,n,null,'a').ev.forEach(e=>skApply(d,e));
      o.push(skN(d,'2026-12-17'),skNow(d,n).ask,d.ev.map(e=>skHm(e.ts)));return o}""")
    assert r == [None, 'Сколько было с 10:00?', 3, None, ['10:00', '11:20', '12:40']], r
    assert ev("()=>skNow(D(),at('2026-12-17T08:00')).ask") is None and ev("()=>skView(D(),at('2026-12-17T13:30'),null).mid") == 'Сколько было с утра?'
    # после нуля: чистые дни копятся, срыв их не обнуляет, неотмеченный день не считается
    r = ev("""()=>{const d=D();for(let x='2026-12-17';x<'2026-12-29';x=skAdd(x,1))d.ok[x]=1;const o=[skView(d,at('2026-12-29T12:00'),null).big];add(d,'smoke','2026-12-29T21:10');
      const v=skView(d,at('2026-12-29T21:11'),null);o.push(v.mid);add(d,'go','2026-12-29T21:12');o.push(skView(d,at('2026-12-29T21:13'),null).big);d.ok['2026-12-30']=1;o.push(skCleanDays(d,'2026-12-31'),skCleanDays(d,'2027-01-01'));return o}""")
    assert r == ['3 дня', 'Следующую не курим', '3 дня', 4, 4], r
    # жвачка после нуля: 1,5 часа, потом реже, после 12 недель — всё; до нуля — не по часам
    assert ev("()=>['2026-12-25','2026-12-26','2027-02-06','2027-02-27','2027-03-20'].map(x=>skGumEvery(D(),x))") == [0, 90, 180, 360, 0]
    # праздник: свой план
    assert ev("()=>{const d=D();for(let x='2026-12-17';x<'2026-12-31';x=skAdd(x,1))d.ok[x]=1;return skView(d,at('2026-12-31T20:00'),null).cards[0].b}").startswith('План на праздник')
    # событие — один раз; отмена действует и если пришла раньше самого события
    assert ev("()=>{const d=D(),e={id:'x',k:'smoke',at:at('2026-12-17T11:00')};return[skApply(d,e),skApply(d,e),d.ev.length]}") == [True, False, 1]
    assert ev("()=>{const d=D(),n=at('2026-12-17T11:00');skApply(d,{id:'z',k:'del',ref:'x',at:n});skApply(d,{id:'x',k:'smoke',at:n});return d.ev.length}") == 0
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
