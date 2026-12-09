# «Спланировать»: задачи с длительностью без времени встают в свободные окна с этой минуты до 23:00, обтекая запланированное и LifeCore
from playwright.sync_api import sync_playwright
from paths import URL
SEED = """()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;const d=dayISO();S.tasks=[];S.planGen=d;
  const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),{id,type:'дела',where:'today'},o||{}));
  add('call',{min:30,at:'15:00'},{due:d});
  add('lunch',{min:30,at:'16:15'},{due:d,tpl:'p-lunch-b',tplDay:d});
  add('a',{min:20});add('cook',{min:20},{link:'a',rel:'pre'});
  add('b',{min:45});add('long',{min:600});add('nomin',{min:0});
  add('tom',{min:10},{where:'tomorrow'});add('done',{min:10},{done:true});
  add('w',{min:30},{type:'работа',where:'',status:'todo'});add('wp',{min:30},{type:'работа',where:'',status:''});
  UI.view='tasks';UI.sys='дела';UI.env='list';save();render()}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1200, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-11-30T14:22:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(1000)
    pg.evaluate(SEED); pg.evaluate("()=>{UI.env='kanban';render()}")   # «Спланировать» — только в канбане
    times = lambda: pg.evaluate("()=>Object.fromEntries(S.tasks.map(t=>[t.id,t.at||'']))")
    pg.evaluate("()=>planOpen()")
    rows = pg.eval_on_selector_all('#plpop .plr', "a=>a.map(x=>[x.dataset.id,x.querySelector('time').textContent])")
    # занято: 15:00–15:30 звонок, 16:15–16:45 обед (LifeCore, хоть и скрыт); перерыв 10 минут
    # a (с готовкой 40 мин) не лезет до звонка и обеда; следом b и рабочая задача, дела раньше работы
    assert rows == [["a", "16:55–17:35"], ["b", "17:45–18:30"], ["w", "18:40–19:10"]], rows
    got = dict(rows)
    busy = [(900, 930), (975, 1005)]
    spans = []
    for k, v in rows:
        a, z = [int(x[:2]) * 60 + int(x[3:]) for x in v.split("–")]
        assert a >= 862 and z <= 1380, (k, v)
        for s, e in busy + spans:
            assert z + 10 <= s or a >= e + 10, ("наложение или нет перерыва", k, v, rows)
        spans.append((a, z))
    assert sorted(got) == ["a", "b", "w"], got
    assert "long" in pg.inner_text('#plpop .plmiss') and "nomin" not in pg.inner_text('#plpop')
    assert times()["a"] == "", "до «Принять» ничего не меняется"
    pg.click('#plpop .fbx')
    assert pg.locator('#plpop').count() == 0 and times()["b"] == ""
    pg.evaluate("()=>planOpen()")
    pg.click('#plok')
    t = times()
    span_a = [int(x[:2]) * 60 + int(x[3:]) for x in got["a"].split("–")]
    to_min = lambda s: int(s[:2]) * 60 + int(s[3:])
    assert span_a[1] - span_a[0] == 40 and to_min(t["a"]) == span_a[0] and to_min(t["cook"]) == span_a[0], (t, got)  # готовка вплотную перед задачей
    assert t["b"] == got["b"][:5] and t["w"] == got["w"][:5] and t["long"] == "" and t["tom"] == "" and t["wp"] == "" and t["call"] == "15:00" and t["lunch"] == "16:15"
    assert pg.evaluate("()=>byId('b').due===dayISO()")
    # повторно: расставленное не двигается
    pg.evaluate("()=>planOpen()")
    assert pg.locator('#plpop .plr').count() == 0 and "long" in pg.inner_text('#plpop')
    pg.click('#plpop .fbx')
    pg.evaluate("()=>undoNow()")
    assert times()["b"] == "" and times()["w"] == ""
    # поздно вечером — в окно до 23:00 уже не влезает
    pg.clock.set_system_time("2026-11-30T22:50:00")
    assert pg.evaluate("()=>{const p=planDay();return [p.put.length,p.miss.length]}") == [0, 4]
    pg.evaluate("()=>{UI.view='home';render()}")   # 10.12: «Расставить по окнам» в «⋯» на любом виде задач
    assert pg.locator('#plbtn').is_hidden()
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
