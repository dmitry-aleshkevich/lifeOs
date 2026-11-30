# строка меню на Mac: bot-plan.menu — сегодняшние задачи со временем, три дела дня и таймеры (INTEGRATION.md п. 0.09)
from playwright.sync_api import sync_playwright
from paths import URL
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport=dict(width=1200, height=900)).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.clock.install(time="2026-12-02T14:00:00")
    pg.add_init_script("localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))")
    pg.goto(URL + "/v2b/build.html")
    pg.wait_for_selector('#viewSeg button')
    pg.clock.run_for(1000)
    r = pg.evaluate("""()=>{S.morningOnly=false;S.day.phase='day';CORE.show=false;const d=dayISO();S.tasks=[];
      const add=(id,f,o)=>S.tasks.push(Object.assign(task(Object.assign({name:id},f)),{id,type:'дела',where:'today',due:d},o||{}));
      add('timed',{min:30,at:'15:00'});add('free',{min:10});add('star',{min:20},{pick:{day:d,star:true,at:1}});
      add('work',{min:45,at:'16:00'},{type:'работа',where:'',status:'todo',due:''});add('back',{min:45,at:'16:00'},{type:'работа',where:'',status:'',due:''});
      add('tom',{min:5,at:'10:00'},{where:'tomorrow',due:'2026-12-03'});add('run',{min:25},{where:'backlog',due:''});
      add('old',{min:5,at:'09:00'},{done:true,doneAt:Date.now()-3*864e5});add('now',{min:5,at:'09:30'},{done:true,doneAt:Date.now()-3600e3});
      add('arch',{min:5,at:'11:00'},{archived:true});startT(byId('run'));save();return botDocs()['bot-plan'].menu}""")
    got = {t['id']: t for t in r['tasks']}
    assert r['day'] == '2026-12-02' and sorted(got) == ['now', 'run', 'star', 'timed', 'work'], sorted(got)
    assert got['timed'] == dict(id='timed', name='timed', type='дела', day='2026-12-02', time='15:00', min=30, done=False, pick=None, run=None), got['timed']
    assert got['star']['pick'] == 'star' and got['now']['done'] is True and got['work']['type'] == 'работа'
    run = got['run']['run']
    assert run['pausedAt'] == 0 and run['endsAt'] - run['startedAt'] == 25 * 60000, run
    assert errs == [], errs
    print("ERRORS:", errs)
    b.close()
