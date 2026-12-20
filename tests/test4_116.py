# 20.12 (OPEN п. 149, шаг 2) · лента дня: чистый расчёт (features/lane-core.js), одинаковый в LifeOS и в окошке на Mac. Примеры из презентации и 4000 случайных дней
import pathlib
from playwright.sync_api import sync_playwright
from paths import URL, ROOT
H = lambda s: (int(s[:2]) + (24 if int(s[:2]) < 4 else 0)) * 60 + int(s[3:])
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_context().new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    # копия в окошке — тот же файл, только с пометкой, что правят не её
    src = (pathlib.Path(ROOT) / 'v4/src/features/lane-core.js').read_text('utf8'); mini = (pathlib.Path(ROOT) / 'mini/lane-core.js').read_text('utf8')
    assert mini.split('\n', 1)[1] == src and 'править там' in mini.split('\n')[0] and 'lane-core.js' in (pathlib.Path(ROOT) / 'mini/index.html').read_text('utf8')
    pg.goto(URL + "/mini/index.html"); ev = pg.evaluate
    T = lambda id, mn, **k: dict(id=id, min=mn, **{a: (H(b) if isinstance(b, str) else b) for a, b in k.items()})
    def flow(now, l, run=None, end='24:00'):
        r = ev("([n,l,r,e])=>{const f=lnFlow(n,l,r,e);return {rows:f.rows.map(x=>x.gap?'свободно '+lnTm(x.from)+'-'+lnTm(x.to):lnTm(x.from)+' '+x.x.id+(x.cont?' остаток':'')+(x.clash?' накладка':'')),over:f.over.map(o=>o.x.id),why:f.rows.filter(x=>x.why).map(x=>x.x.id)}}", [H(now), l, run, 1440 if end == '24:00' else H(end)]); return r['rows'], r['over'], r['why']
    later = lambda now, l, id, k, run=None: ev("([n,l,r,id,k])=>{const x=lnLater(n,l,r,1440,id,k);return x&&[lnTm(x.m),x.from==null?null:lnTm(x.from),x.after]}", [H(now), l, run, id, k])
    # день из презентации: банк до 16:00 сам встал вперёд, монтаж подвинулся, созвон стоит ровно
    day = [T('монтаж', 120), T('поесть', 40, **{'from': '15:00'}), T('банк', 45, till='16:00'), T('созвон', 30, fix='16:30'), T('письма', 20)]
    r = flow('13:10', day); assert r == (['13:10 банк', '14:05 монтаж', '16:15 свободно 16:15-16:30'.split(' ', 1)[1], '16:30 созвон', '17:10 поесть', '18:00 письма'], [], ['банк']), r
    # срок не горит — порядок твой
    assert flow('10:00', [T('а', 30), T('банк', 45, till='16:00'), T('б', 30)])[0] == ['10:00 а', '10:40 банк', '11:35 б']
    # «не раньше»: перед делом с временем из плана встаёт только то, что помещается
    assert flow('13:10', [T('поесть', 40, **{'from': '14:00'}), T('монтаж', 120), T('письма', 20)])[0] == ['13:10 письма', 'свободно 13:35-14:00', '14:00 поесть', '14:50 монтаж']
    # созвон разрезает то, что делаешь, остаток встаёт следом; место «через 30 минут» держится
    assert flow('16:00', [T('монтаж', 60), T('созвон', 30, fix='16:30'), T('чай', 10, pin='17:45')], 'монтаж')[0] == ['16:00 монтаж', '16:30 созвон', '17:10 монтаж остаток', '17:45 чай']
    # не влезает — честно отдельно; поздний срок не роняет остальных
    r = flow('22:30', [T('а', 60), T('б', 60), T('в', 10)]); assert r[0] == ['22:30 а', '23:40 в'] and r[1] == ['б'], r
    # «Позже»: время сразу настоящее, «после» — не раньше, чем закончится то дело, срок не даёт уйти в вечер
    assert later('13:10', day, 'банк', '30') == ['13:40', '13:40', ''] and later('13:10', day, 'банк', 'eve') is None and later('13:10', day, 'письма', 'eve') == ['20:00', '20:00', '']
    a = later('13:10', [T('а', 30), T('б', 30), T('в', 30)], 'а', 'after'); assert a == ['13:50', None, 'б'], a
    assert later('13:10', [T('а', 30)], 'а', 'after') is None
    # время прошло: созвон кончился, срок уже не влезает; забытый обед — через два часа
    assert ev("()=>[lnGone({fix:600,min:30},629),lnGone({fix:600,min:30},630),lnGone({till:960,min:45},915),lnGone({till:960,min:45},916),lnGone({from:600,min:30},900),lnStale({core:1,from:840,min:60},1019),lnStale({core:1,from:840,min:60},1020),lnStale({from:840,min:60},1200)]") == [False, True, False, True, False, False, True, False]
    # «Перестроить»: главное, которому не хватило места, — первым; остальной порядок прежний
    assert ev("()=>{const l=[['а',120],['б',60],['главное',90,1],['в',30]].map(([id,min,star])=>({id,min,star}));return lnRebuild(1260,l,null,1440).map(x=>x.id)}") == ['главное', 'а', 'б', 'в']
    # случайные дни: ничего не потеряно и не задвоено, ничего раньше плана, после срока и вечера, «ровно» не двигается
    r = ev("""()=>{let s=20261221;const rnd=()=>{s=s+0x6D2B79F5>>>0;let z=s;z=Math.imul(z^z>>>15,z|1);z^=z+Math.imul(z^z>>>7,z|61);return((z^z>>>14)>>>0)/4294967296},ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pk=(a)=>a[ri(0,a.length-1)],END=1500,bad={},no=(k)=>{bad[k]=(bad[k]||0)+1};
      for(let z=0;z<4000;z++){const now=ri(600,1480),T=[];for(let i=0,n=ri(0,9);i<n;i++){const t={id:'t'+i,min:pk([5,10,15,20,30,45,60,90,120,180])},k=rnd();if(k<.15)t.fix=Math.round(ri(now-60,1490)/5)*5;else if(k<.4)t.till=Math.round(ri(now,1500)/5)*5;
          if(t.fix==null&&rnd()<.3)t.from=Math.max(now+1,Math.round(ri(now,1450)/5)*5);else if(t.fix==null&&rnd()<.1)t.pin=Math.round(ri(now,1400)/5)*5;if(rnd()<.2)t.star=1;T.push(t)}
        const o=T.filter(t=>!lnGone(t,now)),run=o.length&&rnd()<.35?pk(o).id:null,f=lnFlow(now,o,run,END),R=f.rows.filter(r=>r.x),n={};R.forEach(r=>{n[r.x.id]=(n[r.x.id]||0)+1});
        if(new Set([...Object.keys(n),...f.over.map(y=>y.x.id)]).size!==o.length)no('потеряно');if(Object.keys(n).some(k=>n[k]>1&&k!==run)||f.over.some(y=>n[y.x.id]&&y.x.id!==run))no('дважды');
        const fx=o.filter(t=>t.fix!=null),clash=fx.some((a,i)=>fx.some((b,j)=>j!==i&&a.fix<b.fix+b.min&&b.fix<a.fix+a.min));let q=-1;
        f.rows.forEach(r=>{if(r.from<now)no('в прошлом');if(r.from<q&&!r.clash)no('внахлёст');if(!r.clash||!run)q=Math.max(q,r.to)});
        R.forEach(r=>{const x=r.x;if(x.id===run)return;if(x.fix!=null){if(!clash&&x.fix>=now&&r.from!==x.fix)no('ровно сдвинулось');return}if(x.from&&!x.cont&&r.from<x.from)no('раньше плана');if(x.till!=null&&r.to>x.till)no('позже срока');if(r.to>END)no('после вечера')});
        if(o.length){const t=pk(o);['30','after','eve'].forEach(k=>{const a=lnLater(now,o,run,END,t.id,k);if(a&&(a.m<now||k==='30'&&t.till==null&&a.m<now+30||k==='after'&&!o.some(y=>y.id===a.after&&y!==t)))no('позже: '+k)})}
        const l=lnRebuild(now,o,run,END);if(l.length!==o.length||new Set(l).size!==o.length)no('перестроить потеряло')}
      return bad}"""); assert r == {}, r
    assert not errs, errs
    br.close()
print("ERRORS:", errs)
