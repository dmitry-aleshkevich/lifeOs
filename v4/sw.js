/* LifeOS: уведомления на телефоне (OPEN п. 177, INTEGRATION.md п. 0.19).
   Ничего не кеширует и не перехватывает запросы: показывает пришедшее уведомление и по нажатию открывает LifeOS на «Дне».
   Каждое пришедшее сообщение обязано показать уведомление: за «тихие» iPhone отзывает подписку. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { try { d = { body: e.data.text() }; } catch (y) { d = {}; } }
  if (!d || typeof d !== "object") d = {};
  const title = String(d.title || "LifeOS").slice(0, 80);
  e.waitUntil(self.registration.showNotification(title, { body: String(d.body || "").slice(0, 240), tag: String(d.tag || "lifeos"), icon: "../icon-512.png", data: { url: String(d.url || "./#now") } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const scope = self.registration.scope; let url = scope + "#now";
  try { const u = new URL((e.notification.data && e.notification.data.url) || "./#now", scope); if (u.href.startsWith(scope)) url = u.href; } catch (x) { /* адрес не разобрался — открываем «День» */ }
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const c = list.find((w) => w.url.startsWith(scope));
    if (!c) return self.clients.openWindow(url);
    try { c.postMessage({ lifeos: "now" }); } catch (x) { /* страница сама покажет «День» при следующем открытии */ }
    return c.focus().catch(() => self.clients.openWindow(url));
  }));
});
