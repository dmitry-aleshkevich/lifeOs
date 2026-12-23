/* Страница «Разрешить» для подключения LifeOS к Claude (23.12, OPEN п. 163). Сюда отправляет вход Supabase OAuth: ?authorization_id=…
   Зарегистрировать «приложение» в базе может кто угодно, поэтому разрешаем только возврат в Claude, остальных не подключаем */
const $ = (id) => document.getElementById(id), id = new URLSearchParams(location.search).get('authorization_id');
const BACK = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'];
const claude = (u) => { try { const x = new URL(u); return BACK.includes(x.origin + x.pathname) && !x.username; } catch { return false; } };
const sb = window.supabase?.createClient('https://grdmuoeqxdcovgmxahmv.supabase.co', 'sb_publishable_tf9GYeFiGu3cw6hbDzs1Pg_i5EujOM4');
const show = (title, info, part) => { $('title').textContent = title; $('info').textContent = info; $('login').hidden = part !== 'login'; $('ask').hidden = part !== 'ask'; };
const stop = (info) => show('Не получилось', info);
const go = (u) => { if (claude(u)) location.assign(u); else stop('Возврат ведёт не в Claude. Подключение остановлено.'); };
async function start() {
  if (!sb) return stop('Нет связи. Проверь интернет и начни подключение заново.');
  if (!id) return stop('Эта страница открывается сама, когда добавляешь LifeOS в Claude.');
  try {
    const { data: a } = await sb.auth.getSession();
    if (!a.session) return show('Подключение LifeOS', 'Войди так же, как в LifeOS.', 'login');
    const { data, error } = await sb.auth.oauth.getAuthorizationDetails(id);
    if (error || !data) return stop('Запрос устарел. Вернись в Claude и нажми «Подключить» ещё раз.');
    if (!data.authorization_id) return go(data.redirect_url);   // уже разрешали раньше
    if (!claude(data.redirect_uri)) return stop('Запрос пришёл не из Claude. Подключение остановлено.');
    show('Подключить к Claude?', 'Это проба: Claude получит одно выдуманное дело. Настоящие дела ему не видны.', 'ask');
  } catch { stop('Нет связи. Проверь интернет и начни подключение заново.'); }
}
async function answer(kind) {
  $('yes').disabled = $('no').disabled = true; $('err').textContent = '';
  try {
    const { data, error } = await sb.auth.oauth[kind](id, { skipBrowserRedirect: true });
    if (error || !data?.redirect_url) throw error || new Error('empty');
    go(data.redirect_url);
  } catch { $('err').textContent = 'Не получилось. Вернись в Claude и начни подключение заново.'; }
  $('yes').disabled = $('no').disabled = false;
}
$('yes').onclick = () => answer('approveAuthorization');
$('no').onclick = () => answer('denyAuthorization');
$('login').onsubmit = async (e) => {
  e.preventDefault();
  const b = $('login').querySelector('button'); b.disabled = true; $('err').textContent = '';
  try {
    const { error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) $('err').textContent = error.status === 400 ? 'Неверная почта или пароль.' : 'Не удалось войти. Проверь интернет.';
    else { $('password').value = ''; await start(); }
  } catch { $('err').textContent = 'Не удалось войти. Проверь интернет.'; }
  b.disabled = false;
};
start();
