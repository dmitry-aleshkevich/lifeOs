# 25.12 (OPEN п. 175) · день из блоков: включение, блок строкой ленты, «Начать блок» и дела по одному, закрытие, «Хватит», «Разбить», «Не сегодня», Cmd+Z, выключение
import datetime
from playwright.sync_api import sync_playwright
from paths import URL
BASE = """S.morningOnly=false;S.day.phase='day';CORE.show=false;S.planGen=dayISO();S.tasks=[];S.habits=[];S.projects=[{id:'p1',name:'Ролик',color:'blue',type:'работа'}];delete S.blocks;delete S.blocksOff;S.day.line=null;
 S.dayTpl=[{id:'v1',name:'День с залом',days:[1,3,5],blocks:[{name:'Зал',at:'12:00',min:60}]}];
 const T=(id,n,at,mn,x)=>{const t=Object.assign(task({name:n,min:mn,at:at||''}),{id,type:'дела',where:'today'},x||{});S.tasks.push(t);return t},W={type:'работа',where:'',status:'todo',project:'p1'};
 T('cut','Смонтировать ролик','',120,W);T('thumb','Обложка','',40,W);T('mailw','Ответить заказчику','',15,W);T('call','Созвон с Ильёй','16:30',30,W);T('eat','Поесть','',40);T('mail','Письма','',20);T('later','Сценарий','',60,Object.assign({},W,{due:'2026-12-28',status:''}));
 ['bkRest','bkFin','bkSp','bkExp','bkSh','open'].forEach(k=>{UI[k]=null});UI.view='home';"""
SEED = "()=>{" + BASE + "save();render()}"
ON = "()=>{" + BASE + """S.blocks=[{id:'work',name:'Работа',col:'work',days:[1,2,3,4,5],at:'',take:'работа',items:[]},{id:'clean',name:'Уборка',col:'home',days:[1],at:'',take:'',items:[{id:'k',name:'Кухня',min:5},{id:'r',name:'Комната',min:10},{id:'o',name:'Одежда',min:5}]},
 {id:'gym',name:'Зал',col:'body',days:[1],at:'18:00',take:'',min:60,items:[]}];save();render()}"""
WB, CB, GB = 'bk-work-2026-12-21', 'bk-clean-2026-12-21', 'bk-gym-2026-12-21'
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_context(viewport=dict(width=1440, height=1000)).new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('lifeos.v1',JSON.stringify({tasks:[],routines:{morning:[],evening:[]}}))}")
    pg.clock.install(time=datetime.datetime(2026, 12, 21, 13, 10)); pg.goto(URL + "/v4/build.html"); pg.wait_for_selector('#viewSeg button'); pg.clock.run_for(400)
    pg.set_default_timeout(6000); ev = pg.evaluate; w = lambda ms=300: pg.clock.run_for(ms); item = lambda s: pg.locator('.pop button', has_text=s)
    T = lambda i, *k: ev("([i,k])=>{const t=byId(i);return t?k.map(x=>t[x]??null):null}", [i, list(k)])
    lane = lambda: ev("()=>[...document.querySelectorAll('.ln-lane .ln-r')].map(r=>r.querySelector('.ln-t').textContent+' '+r.querySelector('.ln-n b').textContent+((r.querySelector('.ln-n small')||{}).textContent?' ('+r.querySelector('.ln-n small').textContent+')':''))")
    now = lambda: [x for x in pg.locator('.ln-now').inner_text().split('\n') if x.strip()]; acts = lambda: pg.locator('.ln-now .bk-go, .ln-now .lv-acts .lv-b').all_inner_texts()
    strip = lambda: pg.locator('.bk-strip p').inner_text().replace('\n', ' · '); undo = lambda: (ev("()=>undoNow()"), w()); sheet = lambda: pg.locator('.bk-sh')
    row = lambda i: pg.locator('.ln-r[data-ln="%s"]' % i)

    # блоки выключены: лента прежняя, сверху шкала «запас», в шапке ленты — приглашение «Блоки», в данных блоков нет
    ev(SEED); w(); plain = ['13:10 Смонтировать ролик (Ролик)', '15:20 Обложка (Ролик)', '16:10 Ответить заказчику (Ролик)', '16:30 Созвон с Ильёй (ровно · Ролик)', '17:10 Поесть', '18:00 Письма']
    assert lane() == plain, lane()
    assert pg.locator('.bk-strip').count() == 0 and 'запас' in pg.locator('.ln-cap').inner_text() and pg.locator('.bk-hb.new').inner_text() == 'Блоки' and not ev("()=>S.tasks.some(t=>t.bk||t.blk)")
    # «Блоки» → лист со стартовым набором: «Работа» берёт дела из «Работы», «Зал» — дни и время из прежнего LifeCore, «Уборка» — по субботам
    pg.click('.bk-hb'); w(); assert 'День из блоков' in sheet().inner_text() and pg.locator('.bk-sh .bk-tr').all_inner_texts() == ['Работа\nпо будням · берёт дела на сегодня из «Работы»', 'Зал\nпн, ср, пт · не раньше 12:00 · 1 ч', 'Уборка\nсб · 3 дела · 20 мин'], pg.locator('.bk-sh .bk-tr').all_inner_texts()
    pg.keyboard.press('Escape'); w(); assert sheet().count() == 0 and ev("()=>!S.blocks"); pg.click('.bk-hb'); w(); pg.click('.bk-sh .bk-go'); w()
    assert ev("()=>S.blocks.map(b=>[b.id,b.days.join(''),b.at,b.take,b.items.length])") == [['work', '12345', '', 'работа', 0], ['gym', '135', '12:00', '', 1], ['clean', '6', '', '', 3]]
    assert sheet().count() == 0 and pg.locator('.bk-hb.new').count() == 0 and pg.locator('.ln-top .ln-cap').count() == 0 and pg.locator('.toast').inner_text() == 'День собран из блоков'
    # рабочие дела без своего времени собрались в блок; созвон остался отдельной строкой; длинный блок встал частью до созвона, остаток — после
    assert lane() == ['13:10 Зал', '14:20 Работа (1 дело)', '16:30 Созвон с Ильёй (ровно · Ролик)', '17:10 Работа: остаток (2 дела)', '18:15 Поесть', '19:05 Письма'], lane()
    assert T('cut', 'blk') == [WB] and T('call', 'blk') == [None] and T('later', 'blk') == [None] and T(WB, 'tpl', 'bk', 'ko', 'where', 'due') == ['bk:work', 'work', ['cut', 'thumb', 'mailw'], 'today', '2026-12-21']
    undo(); assert ev("()=>!S.blocks") and lane() == plain, lane()   # Cmd+Z возвращает и набор блоков

    # свой набор: Работа, Уборка (три постоянных дела), Зал не раньше 18:00
    ev(ON); w(); first = ['13:10 Работа (3 дела)', '16:30 Созвон с Ильёй (ровно · Ролик)', '17:10 Уборка (3 дела)', '17:35 Поесть', '18:25 Зал (не раньше 18:00)', '19:35 Письма']
    assert lane() == first, lane()
    assert ev("()=>S.tasks.filter(t=>t.blk).map(t=>[t.id,t.blk,t.tpl||''])") == [['cut', WB, ''], ['thumb', WB, ''], ['mailw', WB, ''], ['bki-k-2026-12-21', CB, 'bki:k'], ['bki-r-2026-12-21', CB, 'bki:r'], ['bki-o-2026-12-21', CB, 'bki:o'], ['bki-self-gym-2026-12-21', GB, 'bki:self-gym']]
    # полоска дня — кирпичик на блок и на отдельное дело; строка блока: точки по делам и общая длина
    assert strip() == 'Закрыто 0 из 6 · осталось 5 ч 45' and pg.locator('.bk-strip i').count() == 6 and pg.locator('.bk-strip i.c').count() == 1 and pg.locator('.bk-strip i.d').count() == 0, strip()
    assert row(WB).locator('.bk-dots u').count() == 3 and row(WB).locator('.bk-min').inner_text() == '2 ч 55' and row(GB).locator('.bk-dots').count() == 0 and 'cur' in row(WB).get_attribute('class')
    # нажал на строку — раскрылись дела блока, поле «ещё дело» и кнопки; ещё раз — свернулась
    row(CB).click(); w(); assert pg.locator('.bk-in .bk-m').all_inner_texts() == ['Кухня\n5 мин', 'Комната\n10 мин', 'Одежда\n5 мин'] and pg.locator('.bk-in .bk-ia .lv-b').all_inner_texts() == ['Начать блок', 'Разбить', 'Не сегодня'] and pg.locator('.bk-in .bk-add').count() == 1
    row(CB).click(); w(); assert pg.locator('.bk-in').count() == 0
    # «Сейчас» — блок целиком: сколько дел, сколько времени, когда закончишь, одна большая кнопка
    assert now() == ['Пора начинать', 'Работа', '3 дела · 2 ч 55 · закончишь в 16:05', 'Смонтировать ролик · Обложка · Ответить заказчику', 'Начать блок', 'Позже', 'Разбить', 'Не сегодня'], now()

    # «Начать блок»: на экране одно дело, таймер идёт, дальше — список блока
    pg.click('.ln-now .bk-go'); w(); assert now()[:4] == ['Работа', '1 из 3', 'Идёт', 'Смонтировать ролик'] and acts() == ['Сделано', 'Пропустить', 'Хватит'] and pg.locator('.bk-nx .bk-nb b').all_inner_texts() == ['Обложка', 'Ответить заказчику'], now()
    assert ev("()=>{const t=byId('cut');return [t.tm.run,t.status]}") == [True, 'doing'] and pg.locator('.bk-seg i').count() == 3 and pg.locator('.bk-seg u[data-bkp=cut]').count() == 1 and 'блок закончится в 16:05' in now()
    # «Сделано» сразу запускает следующее
    pg.clock.fast_forward(60000 * 20); w(); pg.click('.ln-now .lv-b.ok'); w(); assert T('cut', 'done') == [True] and now()[:4] == ['Работа', '2 из 3', 'Идёт', 'Обложка'] and ev("()=>byId('thumb').tm.run") and pg.locator('.bk-seg i.d').count() == 1 and lane()[0] == '13:30 Работа (2 дела)', now()
    assert pg.locator('.ln-dn').inner_text() == 'сделано 1' and strip() == 'Закрыто 0 из 6 · осталось 3 ч 45', strip()
    # «Пропустить» — дело в конец блока; нажал на дело в списке — оно сейчас; Cmd+Z возвращает
    pg.click('.ln-now .lv-b.skip'); w(); assert now()[3] == 'Ответить заказчику' and T(WB, 'ko') == [['cut', 'mailw', 'thumb']] and ev("()=>{const t=byId('thumb');return [t.tm.run,!!t.tm.off,t.status]}") == [False, True, 'doing'], now()
    pg.locator('.bk-nb', has_text='Обложка').click(); w(); assert now()[3] == 'Обложка' and T(WB, 'ko') == [['cut', 'thumb', 'mailw']]; undo(); assert now()[3] == 'Ответить заказчику'; undo(); assert now()[3] == 'Обложка' and ev("()=>byId('thumb').tm.run")

    # «Хватит»: пауза и вопрос, куда остаток
    pg.click('.ln-now .lv-b.stop'); w(); assert now() == ['Сделано 1 из 3', 'Осталось 55 мин', 'Обложка · Ответить заказчику', 'Доделать сегодня в 13:55', 'Завтра', 'Без даты', 'Продолжить'] and ev("()=>!byId('thumb').tm.run&&byId('thumb').status==='doing'"), now()
    # сегодня позже: блок встаёт остатком после следующего дела ленты
    pg.click('.ln-now .bk-go'); w(); assert lane()[:2] == ['13:30 Уборка (3 дела)', '13:55 Работа: остаток (2 дела)'] and T(WB, 'part') == [1] and now()[:2] == ['Пора начинать', 'Уборка'], lane()
    undo(); assert lane()[0] == '13:30 Работа (2 дела)', lane()
    # завтра: дела уезжают и завтра сами лягут в завтрашний блок; сегодняшний закрыт тем, что успел
    pg.click('.ln-now .lv-b.stop'); w(); pg.locator('.ln-now .lv-b', has_text='Завтра').click(); w()
    assert T('thumb', 'due', 'blk') == ['2026-12-22', 'bk-work-2026-12-22'] and T('mailw', 'due', 'blk') == ['2026-12-22', 'bk-work-2026-12-22'] and T(WB, 'done', 'skip') == [True, None] and T('bk-work-2026-12-22', 'where', 'ko', 'part') == ['tomorrow', ['thumb', 'mailw'], None]
    assert not any('Работа' in x for x in lane()) and 'завтра' in pg.locator('.toast').inner_text() and strip().startswith('Закрыто 1 из 6'), lane()
    undo(); assert lane()[0] == '13:30 Работа (2 дела)' and T('bk-work-2026-12-22', 'id') is None
    # довёл до конца: блок закрыт, кирпичик залит, карточка говорит, что дальше
    pg.click('.ln-now .bk-go, .ln-now .hero-play'); w(); assert now()[2] == 'Идёт', now()
    pg.click('.ln-now .lv-b.ok'); w(); pg.click('.ln-now .lv-b.ok'); w(); assert T(WB, 'done') == [True] and T('mailw', 'done') == [True]
    assert now() == ['Работа: закрыто', '3 дела · 20 мин · на 2 ч 35 быстрее плана', 'Дальше', 'Уборка · можно начинать', 'Хорошо'] and pg.locator('.bk-ring').count() == 1, now()
    assert strip() == 'Закрыто 1 из 6 · осталось 2 ч 50' and pg.locator('.bk-strip i.d.pop').count() == 1 and not any('Работа' in x for x in lane()), strip()
    pg.click('.ln-now .bk-go'); w(); assert now()[:2] == ['Пора начинать', 'Уборка'] and pg.locator('.ln-dn').inner_text() == 'сделано 3'
    # новое рабочее дело на сегодня — блок «Работа» открывается снова; дело со своим временем в блоке не лежит
    ev("()=>{makeTask({name:'Счёт',min:10},{type:'работа',status:'todo'});render()}"); w(); assert T(WB, 'done') == [False] and ev("()=>S.tasks.find(t=>t.name==='Счёт').blk") == WB and any(x.endswith('Работа (Счёт)') for x in lane()), lane()
    ev("()=>{S.tasks.find(t=>t.name==='Счёт').at='15:00';save();render()}"); w(); assert ev("()=>S.tasks.find(t=>t.name==='Счёт').blk") is None and T(WB, 'done') == [True] and any('Счёт' in x and 'Работа' not in x for x in lane()), lane()

    # «Разбить»: отметил, что сейчас; остальное — сегодня позже отдельным блоком
    ev(ON); w(); pg.click('.ln-now .lv-b.later'); w(); item('После «Уборка»').click(); w(); assert lane()[:2] == ['13:30 Уборка (3 дела)', '13:55 Работа (1 дело)'], lane()   # два часа монтажа — до созвона, остальное после
    pg.click('.ln-now .lv-b.split'); w(); assert sheet().locator('h3').inner_text() == 'Разбить: Уборка' and sheet().locator('.bk-opt').all_inner_texts() == ['Кухня\n5 мин', 'Комната\n10 мин', 'Одежда\n5 мин'] and sheet().locator('.bk-go').is_disabled() and sheet().locator('.bk-chips').count() == 0
    sheet().locator('.bk-opt').nth(0).click(); w(); sheet().locator('.bk-opt').nth(2).click(); w()
    assert sheet().locator('.bk-two').inner_text().split('\n') == ['Сейчас', '2 дела · 10 мин', 'Потом', '1 дело · 10 мин'] and sheet().locator('.bk-chip').all_inner_texts() == ['Сегодня в 17:30', 'Завтра', 'Не нужно'] and sheet().locator('.bk-chip.on').inner_text() == 'Сегодня в 17:30' and sheet().locator('.bk-go').inner_text() == 'Начать 2 дела · 10 мин', sheet().inner_text()
    sheet().locator('.bk-go').click(); w(); assert sheet().count() == 0 and now()[:4] == ['Уборка', '1 из 2', 'Идёт', 'Кухня'] and T('bki-r-2026-12-21', 'blk') != [CB], now()
    rb = T('bki-r-2026-12-21', 'blk')[0]; assert T(rb, 'bk', 'part', 'ko', 'tplDay') == ['clean', 1, ['bki-r-2026-12-21'], '2026-12-21'] and any(x.endswith('Уборка: остаток (Комната)') for x in lane()), lane()
    undo(); assert T(rb, 'id') is None and T('bki-r-2026-12-21', 'blk') == [CB] and now()[:2] == ['Пора начинать', 'Уборка'], now()
    # остаток — на завтра: постоянные дела едут вместе с блоком
    pg.click('.ln-now .lv-b.split'); w(); sheet().locator('.bk-opt').nth(0).click(); w(); sheet().locator('.bk-chip', has_text='Завтра').click(); w(); sheet().locator('.bk-go').click(); w()
    assert now()[:4] == ['Уборка', 'Идёт', 'Кухня', '5:00'] and T('bki-r-2026-12-21', 'due', 'tplDay', 'where') == ['2026-12-22', '2026-12-22', 'tomorrow'] and ev("()=>S.tasks.filter(t=>t.bk==='clean'&&t.tplDay==='2026-12-22').map(t=>[t.part,t.ko.length])") == [[1, 2]], now()
    undo()

    # «Не сегодня» у блока: постоянный блок можно пропустить — завтра по расписанию вернётся; блок с обычными делами уезжает вместе с ними
    row(GB).click(button='right'); w(); assert pg.locator('.pop').inner_text().split('\n') == ['Начать', 'Позже ›', 'Не сегодня ›', 'Сделано', 'Настроить блок'], pg.locator('.pop').inner_text()
    item('Не сегодня').click(); w(); assert pg.locator('.pop').last.inner_text().split('\n') == ['Завтра', 'вторник', 'Пропустить сегодня', 'вернётся в понедельник']; item('Пропустить сегодня').click(); w()
    assert T(GB, 'done', 'skip') == [True, 1] and T('bki-self-gym-2026-12-21', 'id') is None and not any('Зал' in x for x in lane()) and strip().startswith('Закрыто 0 из 5'), strip()
    undo(); assert T(GB, 'done') == [False] and any('Зал' in x for x in lane())
    row(WB).first.click(button='right'); w(); item('Не сегодня').click(); w(); assert pg.locator('.pop').last.inner_text().split('\n') == ['Завтра', 'вторник', 'Без даты', 'дела — в запас']; item('Без даты').click(); w()
    assert T('cut', 'status', 'blk', 'due') == ['', None, ''] and T(WB, 'done', 'skip') == [True, 1] and not any('Работа' in x for x in lane()), T('cut', 'status', 'blk', 'due')
    undo(); assert T('cut', 'status', 'blk') == ['todo', WB]

    # дело прямо в блок; дело из ленты — в блок и обратно
    row(CB).click(); w(); pg.fill('.bk-add', 'протереть зеркало 5 мин'); pg.keyboard.press('Enter'); w()
    assert ev("()=>S.tasks.filter(t=>t.name==='протереть зеркало').map(t=>[t.type,t.where,t.min,t.blk])") == [['дела', 'today', 5, CB]] and ev("()=>document.activeElement.classList.contains('bk-add')") and pg.locator('.bk-in .bk-m').count() == 4
    row('eat').click(button='right'); w(); item('В блок').click(); w(); assert pg.locator('.pop').last.inner_text().split('\n') == ['Работа', 'Уборка', 'Зал']; pg.locator('.pop button', has_text='Уборка').last.click(); w()
    assert T('eat', 'blk') == [CB] and row('eat').count() == 0 and pg.locator('.bk-in .bk-m').count() == 5 and 'в блоке «Уборка»' in pg.locator('.toast').inner_text()
    pg.locator('.bk-in .bk-mn', has_text='Поесть').click(button='right'); w(); item('Убрать из блока').click(); w(); assert T('eat', 'blk', 'noblk') == [None, '2026-12-21'] and row('eat').count() == 1
    # отметка в раскрытом блоке: всё отмечено — блок закрыт; снял отметку — открыт снова
    for i in range(4): pg.locator('.bk-in .bk-o:not(.on)').first.click(); w()
    assert T(CB, 'done') == [True] and row(CB).count() == 0 and now()[0] == 'Уборка: закрыто', now()
    undo(); assert T(CB, 'done') == [False] and row(CB).count() == 1

    # «Мои блоки» → «Выключить блоки»: лента снова списком дел, набор блоков помнится, Cmd+Z возвращает
    ev(ON); w(); pg.click('.bk-hb'); w(); assert sheet().locator('.bk-tr').all_inner_texts() == ['Работа\nпо будням · берёт дела на сегодня из «Работы»', 'Уборка\nпн · 3 дела · 20 мин', 'Зал\nпн · не раньше 18:00 · 1 ч'], sheet().locator('.bk-tr').all_inner_texts()
    pg.click('.bk-foot .bk-off'); w(); item('Выключить блоки').click(); w()
    assert ev("()=>[!S.blocks,S.blocksOff.length,S.tasks.filter(t=>t.bk||t.blk||/^bki:/.test(t.tpl||'')).length]") == [True, 3, 0] and sheet().count() == 0 and pg.locator('.bk-strip').count() == 0 and pg.locator('.ln-top .ln-cap').count() == 1
    assert lane() == ['13:30 Смонтировать ролик (Ролик)', '15:40 Обложка (Ролик)', '16:30 Созвон с Ильёй (ровно · Ролик)', '17:10 Ответить заказчику (Ролик)', '17:30 Поесть', '18:20 Письма'], lane()
    undo(); assert ev("()=>S.blocks.length") == 3 and lane()[0].endswith('Работа (3 дела)'), lane()

    # расчёт ленты: блок, который не помещается до жёсткого времени, встаёт частью; короткий блок не дробится
    flow = lambda l: ev("([l])=>lnFlow(780,l,null,1500).rows.filter(r=>r.x).map(r=>lnTm(r.from)+'-'+lnTm(r.to)+' '+r.x.id+(r.part?' part'+r.part:'')+(r.cont?' ост':''))", [l])
    mk = lambda i, m, **k: dict(dict(id=i, min=m, fix=None, till=None, pin=None, **{'from': None}), **k)
    r = flow([mk('call', 30, fix=930), mk('work', 190, parts=[120, 40, 15, 15]), mk('clean', 20, parts=[5, 10, 5])]); assert r == ['13:00-15:00 work part1', '15:10-15:30 clean', '15:30-16:00 call', '16:10-17:20 work ост'], r
    r = flow([mk('call', 30, fix=795), mk('clean', 20, parts=[5, 10, 5])]); assert r == ['13:15-13:45 call', '13:55-14:15 clean'], r
    r = flow([mk('work', 190, parts=[120, 40, 15, 15])]); assert r == ['13:00-16:10 work'], r
    # 26.12: до вечера блок помещается, но раньше в очереди стоит дело со временем («Зал не раньше 15:00»): блок начинается сразу, остаток — после зала; раньше здесь было «свободно»
    r = flow([mk('gym', 60, **{'from': 900}), mk('work', 175, parts=[120, 40, 15])]); assert r == ['13:00-15:00 work part1', '15:10-16:10 gym', '16:20-17:15 work ост'], r
    # кусок короче получаса перед делом со временем не ставим, блок короче часа так не дробим; очередь твоя: кусок блока идёт раньше мелкого дела, стоящего после него
    r = flow([mk('gym', 60, **{'from': 830}), mk('work', 175, parts=[20, 140, 15])]); assert r == ['13:50-14:50 gym', '15:00-17:55 work'], r
    r = flow([mk('gym', 60, **{'from': 815}), mk('clean', 55, parts=[30, 25])]); assert r == ['13:35-14:35 gym', '14:45-15:40 clean'], r
    r = flow([mk('gym', 60, **{'from': 900}), mk('work', 175, parts=[120, 40, 15]), mk('mail', 20)]); assert r == ['13:00-15:00 work part1', '15:10-16:10 gym', '16:20-17:15 work ост', '17:25-17:45 mail'], r
    # случайные дни с блоками: расчёт не падает, ничего не теряет, строки не наезжают, минуты блока сходятся, кусок не короче 15 минут
    bad = ev("""()=>{let seed=12345;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff},ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=(a)=>a[ri(0,a.length-1)],out=[];let splits=0;
      for(let n=0;n<4000&&out.length<3;n++){const now=ri(480,1320),end=Math.max(now+30,ri(1080,1500)),list=[],k=ri(1,8);
        for(let i=0;i<k;i++){const kind=pick(['plain','plain','block','block','fix','till','from','pin']),o={id:'t'+i,min:pick([5,10,15,20,30,45,60,90,120]),fix:null,till:null,pin:null,from:null};
          if(kind==='block'){const ps=[];for(let j=ri(2,5);j>0;j--)ps.push(pick([5,10,15,20,30,40,60,120]));o.parts=ps;o.min=ps.reduce((a,b)=>a+b,0);if(rnd()<.3)o.from=now+ri(-60,240)}
          if(kind==='fix')o.fix=Math.ceil((now+ri(-20,480))/5)*5;if(kind==='till')o.till=now+ri(30,600);if(kind==='from')o.from=now+ri(-60,400);if(kind==='pin')o.pin=now+ri(10,200);list.push(o)}
        const run=rnd()<.3&&list[0].fix==null?list[0].id:null;let r,err='';try{r=lnFlow(now,list,run,end)}catch(e){out.push('throw '+e.message);continue}
        const rows=r.rows.filter((x)=>x.x),tot={};rows.forEach((x)=>{tot[x.x.id]=(tot[x.x.id]||0)+x.to-x.from});r.over.forEach((o)=>{tot[o.x.id]=(tot[o.x.id]||0)+o.x.min});
        list.filter((x)=>x.parts).forEach((b)=>{const br=rows.filter((x)=>x.x.id===b.id),ps=br.filter((x)=>x.part);if(ps.length)splits++;
          if(b.id!==run&&tot[b.id]!==b.min)err='sum '+b.id;ps.forEach((x)=>{if(x.to-x.from<15)err='tiny part'});if(ps.reduce((a,x)=>a+x.part,0)>b.parts.length-1)err='parts overflow'});
        const srt=rows.filter((x)=>!x.clash).sort((a,b)=>a.from-b.from);for(let i=1;i<srt.length;i++)if(srt[i].from<srt[i-1].to&&srt[i-1].x.fix==null&&srt[i].x.fix==null)err='overlap';
        list.forEach((x)=>{if(!(x.id in tot)&&x.fix==null)err='lost '+x.id});if(err)out.push(err+' '+JSON.stringify({now,end,run,list}))}
      return [out,splits]}"""); assert bad[0] == [] and bad[1] > 300, bad
    print("ERRORS:", errs)
    br.close()
