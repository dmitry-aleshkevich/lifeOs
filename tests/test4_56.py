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
    # план: отметки до 22.12, по три дня 13 / 7+6 / 4+9, ноль с 1 января
    assert ev("()=>skPlan(D(),'2026-12-20').map(s=>[s.k,s.a,s.b,s.gap,s.n,s.g])") == [['m', '2026-12-17', '2026-12-22', 0, 20, 0], [1, '2026-12-23', '2026-12-25', 75, 13, 0],
        [2, '2026-12-26', '2026-12-28', 150, 7, 6], [3, '2026-12-29', '2026-12-31', 300, 4, 9], [0, '2027-01-01', '2099-12-31', 0, 0, 0]]
    # другая дата нуля: этапы без дыр
    for q in ['2026-12-20', '2026-12-22', '2026-12-28', '2027-01-10']:
        ks = ev("(q)=>{const d=D();d.quit=q;const r=[];for(let x='2026-12-17';x<=q;x=skAdd(x,1))r.push(skStage(d,x).k);return r}", q)
        assert ks[0] == 'm' and ks[-1] == 0 and 0 not in ks[:-1] and ks[-2] == 3, (q, ks)
    # старая дата нуля переезжает один раз; выбранная вручную — остаётся
    assert ev("()=>[skInit({quit:'2026-12-26'}).quit,skInit({quit:'2026-12-26',v3:1}).quit,skInit({quit:'2026-12-28'}).quit]") == ['2027-01-01', '2026-12-26', '2026-12-28']
    # база: замер, но не меньше 15; вручную — важнее
    assert ev("()=>{const d=D();d.adj['2026-12-21']=30;return[skBase(d,'2026-12-21'),skBase(d,'2026-12-23')]}") == [20, 30]
    assert ev("()=>{const d=D();d.adj['2026-12-17']=3;const a=skBase(d,'2026-12-23');d.base=12;return[a,skBase(d,'2026-12-23')]}") == [15, 12]
    # расписание: первый шаг через 30 минут, дальше через 75; сигареты и жвачка по очереди
    T = """(seq,acts,now)=>{const t=(x)=>at('2026-12-26T'+x),p=skSched(seq,75,t('08:00'),acts.map(a=>({k:a[0],at:t(a[1])})),t(now));return[p.q,p.m.join(' '),p.k,skHm(p.next),p.nextC?skHm(p.nextC):'',skHm(p.from),p.due]}"""
    sched = lambda seq, acts, now: ev("([a,b,c])=>(" + T + ")(a,b,c)", [seq, acts, now])
    S2 = 'cgcgcgcgcgcgc'
    assert sched(S2, [], '08:10') == [S2, '', 'c', '08:30', '08:30', '08:00', False]
    assert sched(S2, [['smoke', '08:30']], '09:00') == [S2, 'ok', 'g', '09:45', '11:00', '08:30', False]
    # жвачка с опозданием сигарету не двигает, но полчаса на жвачку есть
    assert sched(S2, [['smoke', '08:30'], ['gum', '10:00']], '10:05')[3:5] == ['11:00', '11:00']
    assert sched(S2, [['smoke', '08:30'], ['gum', '10:50']], '10:55')[3:5] == ['11:20', '11:20']
    # неотмеченная жвачка проходит сама
    assert sched(S2, [['smoke', '08:30']], '11:00') == [S2, 'ok miss', 'c', '11:00', '11:00', '08:30', True]
    # покурил раньше: ближайшая сигарета плана становится жвачкой, всего их столько же
    assert sched(S2, [['smoke', '08:30'], ['smoke', '09:00']], '09:05') == ['ccggcgcgcgcgc', 'ok ok', 'g', '10:15', '12:45', '09:00', False]
    # опоздал с сигаретой — дальше сдвинулось; пропуск тоже
    assert sched(S2, [['smoke', '09:30']], '09:31')[3:5] == ['10:45', '12:00'] and sched(S2, [['skip', '08:40']], '08:41')[1:5] == ['skip', 'g', '09:55', '11:10']
    # жвачка вместо сигареты, когда уже пора
    assert sched(S2, [['gum', '08:40']], '08:41')[0] == 'ggcgcgcgcgcgc'
    # экран дня: утро, ожидание, пора, жвачка
    r = ev("""()=>{const d=D();for(let x='2026-12-17';x<'2026-12-26';x=skAdd(x,1))d.ok[x]=1;const V=(t)=>skView(d,at('2026-12-26T'+t),null),o=[];let v=V('08:00');o.push(v.title,v.mid,v.btns.map(b=>b.t).join());
      add(d,'wake','2026-12-26T08:00');v=V('08:10');o.push(v.title,v.big,v.lines[0]);v=V('08:30');o.push(v.title+' '+v.big);add(d,'smoke','2026-12-26T08:30');
      v=V('09:00');o.push(v.big,v.lines[0]);v=V('09:45');o.push(v.title+' '+v.big,v.lines[0],Math.round(v.bar*100));return o}""")
    assert r == ['Доброе утро', 'Сегодня 7 сигарет и 6 жвачек', 'Проснулся,Уже покурил', 'До сигареты', '20:00', 'Сигарета в 08:30', 'Пора Сигарета',
        '2:00:00', 'Сигарета в 11:00, сначала жвачка в 09:45', 'Пора Жвачка', 'Сигарета в 11:00', 50], r
    # пустой день — серый (не чистый), про него спрашивают; «не помню» — больше не спрашивают
    r = ev("""()=>{const d=D(),n=at('2026-12-18T10:00'),o=[skKnown(d,'2026-12-17'),skNow(d,n).ask.day];skAct(d,'a-day:2026-12-17:x',n,null,'a').ev.forEach(e=>skApply(d,e));
      o.push(skKnown(d,'2026-12-17'),skNow(d,n).ask);skApply(d,{id:'q',k:'ans',day:'2026-12-17',n:0,at:n});o.push(skKnown(d,'2026-12-17'),skN(d,'2026-12-17'));return o}""")
    assert r == [False, '2026-12-17', False, None, True, 0], r
    # пауза 4 часа: «Сколько было с …»; ответ 2 — две сигареты внутри паузы
    r = ev("""()=>{const d=D();add(d,'smoke','2026-12-17T10:00');const n=at('2026-12-17T14:00'),v=skView(d,n,null),o=[skNow(d,n-6e4).ask,v.mid];skAct(d,v.chips[2].k,n,null,'a').ev.forEach(e=>skApply(d,e));
      o.push(skN(d,'2026-12-17'),skNow(d,n).ask,d.ev.map(e=>skHm(e.ts)));return o}""")
    assert r == [None, 'Сколько было с 10:00?', 3, None, ['10:00', '11:20', '12:40']], r
    assert ev("()=>skNow(D(),at('2026-12-17T08:00')).ask") is None and ev("()=>skView(D(),at('2026-12-17T13:30'),null).mid") == 'Сколько было с утра?'
    # после нуля: чистые дни копятся, срыв их не обнуляет, неотмеченный день не считается, «Проснулся» — уже отметка
    r = ev("""()=>{const d=D();for(let x='2026-12-17';x<'2027-01-04';x=skAdd(x,1))d.ok[x]=1;const o=[skView(d,at('2027-01-04T08:00'),null).mid];add(d,'wake','2027-01-04T08:00');o.push(skView(d,at('2027-01-04T08:05'),null).big);add(d,'smoke','2027-01-04T21:10');
      const v=skView(d,at('2027-01-04T21:11'),null);o.push(v.mid);add(d,'go','2027-01-04T21:12');o.push(skView(d,at('2027-01-04T21:13'),null).big);add(d,'wake','2027-01-05T08:00');o.push(skCleanDays(d,'2027-01-06'),skCleanDays(d,'2027-01-07'));return o}""")
    assert r == ['3 дня без сигарет', '3 дня', 'Следующую не курим', '3 дня', 4, 4], r
    # жвачка после нуля: 1,5 часа, потом реже, после 12 недель — всё
    assert ev("()=>['2026-12-31','2027-01-01','2027-02-12','2027-03-05','2027-03-26'].map(x=>skGumEvery(D(),x))") == [0, 90, 180, 360, 0]
    assert ev("()=>['2027-01-01','2027-02-12','2027-03-05','2027-03-26'].map(x=>skSeq(D(),x,skStage(D(),x))[0].length)") == [11, 5, 2, 0]
    # событие — один раз; отмена действует и если пришла раньше самого события
    assert ev("()=>{const d=D(),e={id:'x',k:'smoke',at:at('2026-12-17T11:00')};return[skApply(d,e),skApply(d,e),d.ev.length]}") == [True, False, 1]
    assert ev("()=>{const d=D(),n=at('2026-12-17T11:00');skApply(d,{id:'z',k:'del',ref:'x',at:n});skApply(d,{id:'x',k:'smoke',at:n});return d.ev.length}") == 0
    assert errs == [], errs
    print("ERRORS:", errs)
    br.close()
