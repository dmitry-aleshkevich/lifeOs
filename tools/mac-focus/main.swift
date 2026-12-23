// «LifeOS Фокус»: окошко фокуса поверх всех программ (OPEN п. 143) и виджет на рабочем столе под окнами (п. 163). Строки рядом с часами нет с 23.12 (п. 162).
// Вид и обмен с LifeOS — страница mini/ на сайте. Здесь только окно, меню по правой кнопке, «Скрыть на время» и автозапуск.
import AppKit
import Carbon.HIToolbox
import ServiceManagement
import WebKit

let args = CommandLine.arguments
func option(_ name: String) -> String? { args.firstIndex(of: name).flatMap { args.indices.contains($0 + 1) ? args[$0 + 1] : nil } }
let site = "https://dmitry-aleshkevich.github.io/lifeOs/mini/"
let page = URL(string: option("--url") ?? site)!
let testing = option("--url") != nil

final class Panel: NSPanel { override var canBecomeKey: Bool { true } }
/// Тянуть окошко можно за любое место; кнопки срабатывают с первого щелчка, не забирая фокус у программы, где работаешь.
final class Web: WKWebView {
  var draggable = true, popup: ((NSEvent) -> Void)?
  /// правая кнопка — меню программы; в полях ввода остаётся обычное («Вставить»)
  override func rightMouseDown(with event: NSEvent) { if draggable, let p = popup { p(event) } else { super.rightMouseDown(with: event) } }
  private var down: NSPoint?
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func mouseDown(with event: NSEvent) { down = event.locationInWindow; super.mouseDown(with: event) }
  override func mouseDragged(with event: NSEvent) {
    guard draggable, let d = down, hypot(event.locationInWindow.x - d.x, event.locationInWindow.y - d.y) > 4 else { if !draggable { super.mouseDragged(with: event) }; return }
    down = nil
    window?.performDrag(with: event)
  }
}

/// Клавиши, которые работают в любой программе. Ctrl+Option + буква: в After Effects (сверено с его файлом клавиш) и в macOS эти сочетания свободны.
struct Key { let id: UInt32, code: Int, sign: String, js: String }
let keys = [Key(id: 1, code: kVK_ANSI_P, sign: "p", js: "mini.toggle()"), Key(id: 2, code: kVK_Return, sign: "\r", js: "mini.act('done')"), Key(id: 3, code: kVK_ANSI_N, sign: "n", js: "mini.note()"), Key(id: 4, code: kVK_ANSI_H, sign: "h", js: "")]

struct Run { var name = "", started = 0.0, ends = 0.0, paused = 0.0 }

final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate {
  let panel = Panel(contentRect: NSRect(x: 0, y: 0, width: 300, height: 120), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  var web: Web!
  /// виджет: своя страница desk.html, но данные и нажатия идут через основную (web) — пишет в облако она одна
  let deskPanel = Panel(contentRect: NSRect(x: 0, y: 0, width: 330, height: 200), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  var deskWeb: Web!, deskModel: Any?, deskSize = NSSize.zero, deskReady = false, deskShown = false
  var run: Run?, next: [String] = [], timed: [(name: String, at: String)] = []
  var left = 0, gate = false, tucked = false, wanted = false, shown = false, loaded = false, size = NSSize(width: 300, height: 120)
  var typing = false, cardHeight = 0.0, hovering = false, ticks = 0, activity: NSObjectProtocol?

  func applicationDidFinishLaunching(_ n: Notification) {
    activity = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "таймер фокуса")
    let c = WKWebViewConfiguration()
    c.userContentController.add(self, name: "life")
    c.preferences.inactiveSchedulingPolicy = .none
    web = Web(frame: panel.contentView!.bounds, configuration: c)
    web.autoresizingMask = [.width, .height]
    web.setValue(false, forKey: "drawsBackground")
    web.navigationDelegate = self
    panel.contentView!.addSubview(web)
    panel.contentView!.addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .mouseMoved, .activeAlways, .inVisibleRect], owner: self))
    panel.isOpaque = false; panel.backgroundColor = .clear; panel.hasShadow = true
    panel.level = .floating; panel.hidesOnDeactivate = false; panel.delegate = self
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
    panel.title = "LifeOS Фокус"
    editMenu()
    web.popup = { [weak self] e in guard let self else { return }; NSMenu.popUpContextMenu(self.menu(), with: e, for: self.web) }
    let dc = WKWebViewConfiguration()
    dc.userContentController.add(self, name: "life")
    deskWeb = Web(frame: deskPanel.contentView!.bounds, configuration: dc)
    deskWeb.autoresizingMask = [.width, .height]; deskWeb.setValue(false, forKey: "drawsBackground"); deskWeb.navigationDelegate = self
    deskPanel.contentView!.addSubview(deskWeb)
    deskPanel.isOpaque = false; deskPanel.backgroundColor = .clear; deskPanel.hasShadow = true; deskPanel.hidesOnDeactivate = false; deskPanel.delegate = self
    deskPanel.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)   // над обоями и значками, под окнами всех программ
    deskPanel.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
    deskPanel.title = "LifeOS: виджет"
    deskWeb.popup = { [weak self] e in guard let self else { return }; NSMenu.popUpContextMenu(self.menu(desk: true), with: e, for: self.deskWeb) }
    reload(); hotkeys()
    Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.tick() }.tolerance = 0.1
    NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in self?.js("mini.poke()") }
    if !testing, !UserDefaults.standard.bool(forKey: "loginAsked") {
      do { try SMAppService.mainApp.register(); UserDefaults.standard.set(true, forKey: "loginAsked") } catch { NSLog("автозапуск: \(error)") }
    }
  }

  var keyRefs: [EventHotKeyRef?] = [], keysBusy: [UInt32] = []
  func hotkeys() {
    var kind = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    InstallEventHandler(GetApplicationEventTarget(), { _, event, _ in
      var id = EventHotKeyID()
      GetEventParameter(event, EventParamName(kEventParamDirectObject), EventParamType(typeEventHotKeyID), nil, MemoryLayout<EventHotKeyID>.size, nil, &id)
      let n = id.id
      DispatchQueue.main.async { if let k = keys.first(where: { $0.id == n }) { if n == 4 { delegate.toggleAll() } else { delegate.js(k.js) } } }
      return noErr
    }, 1, &kind, nil, nil)
    if testing { return }   // проверочная копия не перехватывает клавиши у рабочей
    for k in keys {
      var ref: EventHotKeyRef?
      let e = RegisterEventHotKey(UInt32(k.code), UInt32(controlKey | optionKey), EventHotKeyID(signature: 0x4C4F5346, id: k.id), GetApplicationEventTarget(), 0, &ref)
      if e != noErr { keysBusy.append(k.id); NSLog("клавиша \(k.sign) занята: \(e)") }
      keyRefs.append(ref)
    }
  }

  // MARK: страница
  func reload() { web.load(URLRequest(url: page, cachePolicy: .reloadRevalidatingCacheData)); reloadDesk() }
  func reloadDesk() { deskReady = false; deskWeb.load(URLRequest(url: page.deletingLastPathComponent().appendingPathComponent("desk.html"), cachePolicy: .reloadRevalidatingCacheData)) }
  func json(_ o: Any) -> String { (try? JSONSerialization.data(withJSONObject: o, options: .fragmentsAllowed)).flatMap { String(data: $0, encoding: .utf8) } ?? "null" }
  func feedDesk() { if deskReady, let m = deskModel { deskWeb.evaluateJavaScript("window.desk&&desk.set(\(json(m)))") { _, _ in } } }
  func js(_ s: String) { web.evaluateJavaScript("window.mini&&(\(s))") { _, _ in } }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { if w === web { loaded = true } }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { if w === web { loaded = false } }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { if w === web { loaded = false } }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { if w === web { loaded = false } else { deskReady = false } }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    let u = a.request.url
    decisionHandler(u?.scheme == page.scheme && u?.host == page.host && u?.path.hasPrefix(page.deletingLastPathComponent().path) == true || u?.path == page.path ? .allow : .cancel)
  }
  func userContentController(_ c: WKUserContentController, didReceive msg: WKScriptMessage) {
    guard msg.frameInfo.isMainFrame, let d = msg.body as? [String: Any] else { return }
    if let a = d["app"] as? String { if a == "open" { open() } else { wake() }; return }
    func num(_ o: Any?) -> Double { (o as? NSNumber)?.doubleValue ?? 0 }
    if msg.webView === deskWeb {
      if d["ready"] != nil { deskReady = true; feedDesk() }
      else if let a = d["act"] as? String { js("mini.desk(\(json(a)),\(json(d["id"] as? String ?? "")))") }
      else { deskSize = NSSize(width: min(400, num(d["w"])), height: min(700, num(d["h"]))); if deskSize.height > 0 { placeDesk() }; apply() }
      return
    }
    if let r = d["cur"] as? [String: Any] { run = Run(name: r["name"] as? String ?? "", started: num(r["startedAt"]), ends: num(r["endsAt"]), paused: num(r["pausedAt"])) } else { run = nil }
    next = d["next"] as? [String] ?? []
    timed = (d["timed"] as? [[String: Any]] ?? []).map { ($0["name"] as? String ?? "", $0["at"] as? String ?? "") }
    left = Int(num(d["left"])); gate = d["gate"] as? Bool ?? false; tucked = d["hidden"] as? Bool ?? false
    web.draggable = !gate && !(d["typing"] as? Bool ?? false)
    let show = d["show"] as? Bool ?? false; wanted = show
    if show { size = NSSize(width: max(60, min(400, num(d["w"]))), height: max(30, min(900, num(d["h"])))); place() }
    cardHeight = num(d["top"])
    deskModel = d["desk"] is [String: Any] ? d["desk"] : nil; feedDesk()
    let t = d["typing"] as? Bool ?? false, was = typing; typing = t
    apply()
    // запись открыли клавишей — ввод сразу в окошке; закрыли — клавиатура возвращается программе, где работаешь
    if !gate, t != was, shown || !t { if t { panel.makeKey(); panel.makeFirstResponder(web) } else if shown, panel.isKeyWindow { panel.orderOut(nil); panel.orderFrontRegardless() } }
  }

  // MARK: скрыть на время. Страница работает и дальше: таймер, клавиши и «Записать дело» живы, молчит только окно
  var hush: Double { get { UserDefaults.standard.double(forKey: "hush") } set { UserDefaults.standard.set(newValue, forKey: "hush"); apply() } }
  var hushed: Bool { hush > Date().timeIntervalSince1970 }
  func apply() {
    let on = wanted && (!hushed || typing && !gate)
    if on != shown { shown = on; if on { panel.orderFrontRegardless() } else { panel.orderOut(nil) } }
    let desk = deskModel != nil && !gate && deskReady && deskSize.height > 0 && !deskOff && !deskHushed
    if desk != deskShown { deskShown = desk; if desk { placeDesk(); deskPanel.orderFrontRegardless() } else { deskPanel.orderOut(nil) } }
  }
  /// виджет скрывается отдельно от окошка; deskOff — убран совсем, пока не включат в меню
  var deskHush: Double { get { UserDefaults.standard.double(forKey: "deskHush") } set { UserDefaults.standard.set(newValue, forKey: "deskHush"); apply() } }
  var deskHushed: Bool { !deskOff && deskHush > Date().timeIntervalSince1970 }
  var deskOff: Bool { get { UserDefaults.standard.bool(forKey: "deskOff") } set { UserDefaults.standard.set(newValue, forKey: "deskOff"); apply() } }
  /// Ctrl+Option+H — убрать с экрана всё сразу на час или всё вернуть
  func toggleAll() { if hushed || deskHushed { unhide() } else { let t = Date().timeIntervalSince1970 + 3600; hush = t; deskHush = t } }
  /// до утра — до 04:00, когда начинается новый день, как у значка «Курение»
  var morning: Double { Calendar.current.nextDate(after: Date(), matching: DateComponents(hour: 4, minute: 0), matchingPolicy: .nextTime)!.timeIntervalSince1970 }
  func until(_ h: Int) -> Double { h == 0 ? morning : Date().timeIntervalSince1970 + Double(h) * 3600 }
  @objc func hideFor(_ i: NSMenuItem) { hush = until(i.tag) }
  @objc func hideDesk(_ i: NSMenuItem) { deskHush = until(i.tag) }
  @objc func hideAll(_ i: NSMenuItem) { hush = until(i.tag); deskHush = hush }
  @objc func unhide() { hush = 0; deskHush = 0; js("mini.reveal()") }
  @objc func unhideWindow() { hush = 0; js("mini.reveal()") }
  @objc func unhideDesk() { deskHush = 0 }
  @objc func switchDesk() { deskOff.toggle(); deskHush = 0 }
  /// программу открыли ещё раз (Spotlight, Launchpad) — окошко возвращается; показывать нечего — меню у курсора
  func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows f: Bool) -> Bool {
    unhide()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { [weak self] in guard let self, !self.shown, !self.deskShown else { return }; self.menu().popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil) }
    return false
  }

  // MARK: место окошка — помним правый верхний угол, чтобы от кнопок и сворачивания оно не прыгало
  var placing = false
  func place() {
    var p = NSPoint.zero
    if let s = UserDefaults.standard.array(forKey: "corner") as? [Double], s.count == 2 { p = NSPoint(x: s[0], y: s[1]) }
    let probe = NSPoint(x: p.x - 20, y: p.y - 10)
    let screen = NSScreen.screens.first { $0.frame.contains(probe) }
    let v = (screen ?? NSScreen.screens.first)?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    if screen == nil { p = NSPoint(x: v.maxX - 20, y: v.maxY - 20) }
    let x = max(v.minX, min(p.x - size.width, v.maxX - size.width)), y = max(v.minY, min(p.y - size.height, v.maxY - size.height))
    placing = true
    panel.setFrame(NSRect(x: x, y: y, width: size.width, height: size.height), display: true)
    placing = false
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in self?.panel.invalidateShadow() }
  }
  /// виджет держит левый верхний угол: список под таймером растёт вниз. Первый раз — слева сверху, где macOS ставит свои виджеты
  func placeDesk() {
    var p = NSPoint.zero
    if let s = UserDefaults.standard.array(forKey: "deskCorner") as? [Double], s.count == 2 { p = NSPoint(x: s[0], y: s[1]) }
    let probe = NSPoint(x: p.x + 20, y: p.y - 10), saved = UserDefaults.standard.array(forKey: "deskCorner") != nil
    let screen = saved ? NSScreen.screens.first { $0.frame.contains(probe) } : nil
    let v = (screen ?? NSScreen.screens.first)?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    if screen == nil { p = NSPoint(x: v.minX + 24, y: v.maxY - 24) }
    let x = max(v.minX, min(p.x, v.maxX - deskSize.width)), y = max(v.minY, min(p.y - deskSize.height, v.maxY - deskSize.height))
    placing = true
    deskPanel.setFrame(NSRect(x: x, y: y, width: deskSize.width, height: deskSize.height), display: true)
    placing = false
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in self?.deskPanel.invalidateShadow() }
  }
  func windowDidMove(_ n: Notification) {
    if n.object as? NSWindow === deskPanel {
      if !placing, deskPanel.isVisible { UserDefaults.standard.set([Double(deskPanel.frame.minX), Double(deskPanel.frame.maxY)], forKey: "deskCorner") }
      return
    }
    if !placing, panel.isVisible { UserDefaults.standard.set([Double(panel.frame.maxX), Double(panel.frame.maxY)], forKey: "corner") }
  }
  @objc func mouseEntered(with e: NSEvent) { js("mini.inside(true)"); mouseMoved(with: e) }
  /// кнопки таймера раскрываются, только когда указатель на нём, а не на карточке напоминания под ним
  @objc func mouseMoved(with e: NSEvent) { if !hovering, panel.frame.height - e.locationInWindow.y < cardHeight { hovering = true; js("mini.hover(true)") } }
  @objc func mouseExited(with e: NSEvent) { hovering = false; js("mini.inside(false),mini.hover(false)") }

  // MARK: меню
  func clock(_ r: Run) -> String {
    let t = r.paused > 0 ? r.paused : Date().timeIntervalSince1970 * 1000
    func f(_ ms: Double) -> String { let s = Int((max(0, ms) / 1000).rounded(.up)); return "\(s / 60):" + String(format: "%02d", s % 60) }
    if r.ends == 0 { return f(t - r.started) }
    return r.ends - t < 0 ? "+" + f(t - r.ends) : f(r.ends - t)
  }
  func short(_ s: String) -> String { s.count > 20 ? s.prefix(19).trimmingCharacters(in: .whitespaces) + "…" : s }
  /// день LifeOS идёт до 04:00: 00:30 — это ещё конец сегодняшнего вечера
  func minutes(_ s: String) -> Int { let p = s.split(separator: ":").compactMap { Int($0) }; return p.count == 2 ? (p[0] < 4 ? p[0] + 24 : p[0]) * 60 + p[1] : 0 }
  var upcoming: [(name: String, at: String)] {
    let c = Calendar.current.dateComponents([.hour, .minute], from: Date()), h = c.hour!, n = (h < 4 ? h + 24 : h) * 60 + c.minute!
    return timed.filter { minutes($0.at) >= n }.sorted { minutes($0.at) < minutes($1.at) }
  }
  var titleText: String {
    if let r = run { return (r.paused > 0 ? "❚❚ " : "") + short(r.name) + "  " + clock(r) }
    if gate { return "LifeOS: войти" }
    if let t = upcoming.first { return short(t.name) + "  " + t.at }
    return left > 0 ? "Дел: \(left)" : "LifeOS"
  }
  func tick() {
    ticks += 1; apply()
    if loaded, !deskReady, ticks % 15 == 0 { reloadDesk() }
    if !loaded, ticks % 15 == 0 { reload() } else if !shown, ticks % 5 == 0 { js("mini.poke()") }
    if ticks % 21600 == 0, run == nil { reload() }   // раз в 6 часов — свежая страница с сайта
  }

  func menu(desk: Bool = false) -> NSMenu {
    let m = NSMenu(); m.autoenablesItems = false
    func add(_ t: String, _ s: Selector? = nil, key: UInt32 = 0) {
      let k = keys.first { $0.id == key && !keysBusy.contains(key) }
      let i = NSMenuItem(title: t, action: s, keyEquivalent: k?.sign ?? ""); i.keyEquivalentModifierMask = [.control, .option]
      i.target = self; i.isEnabled = s != nil; m.addItem(i)
    }
    if let r = run {
      add(r.name + "  " + clock(r)); add(r.paused > 0 ? "Продолжить" : "Пауза", #selector(pause), key: 1); add("Готово", #selector(done), key: 2)
      if r.ends > 0 { add("Ещё 5 минут", #selector(add5)); add("Ещё 15 минут", #selector(add15)) }
      if tucked { add("Показать окошко", #selector(reveal)) }
      if !next.isEmpty { m.addItem(.separator()); add("Следующие"); next.forEach { add("   " + $0) } }
      m.addItem(.separator())
    }
    let u = upcoming
    if !u.isEmpty { add("Сегодня по времени"); u.prefix(6).forEach { add("   \($0.at)   \($0.name)") } }
    add(left > 0 ? "Осталось дел на сегодня: \(left)" : gate ? "Войди в окошке, чтобы видеть дела" : "На сегодня дел нет")
    m.addItem(.separator())
    if !gate { add("Записать дело", #selector(note), key: 3) }
    add("Открыть LifeOS", #selector(open))
    m.addItem(.separator())
    let f = DateFormatter(); f.dateFormat = "HH:mm"
    func back(_ t: Double) -> String { "скрыто до " + f.string(from: Date(timeIntervalSince1970: t)) }
    func hours(_ what: String, _ s: Selector, key: UInt32 = 0) { for (t, h) in [("на 1 час", 1), ("на 3 часа", 3), ("до утра", 0)] { add("Скрыть \(what) \(t)", s, key: h == 1 ? key : 0); m.items.last!.tag = h } }
    if hushed, deskHushed { add("Показать всё (\(back(min(hush, deskHush))))", #selector(unhide), key: 4) }
    if hushed { add("Показать окошко (\(back(hush)))", #selector(unhideWindow), key: deskHushed ? 0 : 4) }
    if deskHushed { add("Показать виджет (\(back(deskHush)))", #selector(unhideDesk), key: hushed ? 0 : 4) }
    if desk, !deskHushed { hours("виджет", #selector(hideDesk)) } else if !desk, !hushed { hours("окошко", #selector(hideFor)) }
    if !hushed, !deskHushed, !deskOff { hours("всё", #selector(hideAll), key: 4) }
    add("Виджет на рабочем столе", #selector(switchDesk)); m.items.last!.state = deskOff ? .off : .on
    m.addItem(.separator())
    add("Запускать вместе с Mac", #selector(login)); m.items.last!.state = SMAppService.mainApp.status == .enabled ? .on : .off
    add("Выйти", #selector(quit))
    return m
  }
  @objc func pause() { js("mini.toggle()") }
  @objc func done() { js("mini.act('done')") }
  @objc func add5() { js("mini.act('add',{min:5})") }
  @objc func add15() { js("mini.act('add',{min:15})") }
  @objc func note() { js("mini.note()") }
  @objc func reveal() { js("mini.reveal()") }
  /// LifeOS закрыт — открыть, не забирая экран у программы, где работаешь
  func wake() {
    let a = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Applications/LifeOS.app")
    guard !testing, let id = Bundle(url: a)?.bundleIdentifier, NSRunningApplication.runningApplications(withBundleIdentifier: id).isEmpty else { return }
    let c = NSWorkspace.OpenConfiguration(); c.activates = false
    NSWorkspace.shared.openApplication(at: a, configuration: c)
  }
  @objc func open() {
    if testing { return }
    let a = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Applications/LifeOS.app")
    if FileManager.default.fileExists(atPath: a.path) { NSWorkspace.shared.open(a) } else { NSWorkspace.shared.open(URL(string: "https://dmitry-aleshkevich.github.io/lifeOs/v4/")!) }
  }
  @objc func login() { do { if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() } } catch { NSLog("автозапуск: \(error)") } }
  @objc func quit() { NSApp.terminate(nil) }
  /// без меню «Правка» в полях входа не работали бы Cmd+V и Cmd+A
  func editMenu() {
    let main = NSMenu(), top = NSMenuItem(), e = NSMenu(title: "Правка")
    e.addItem(withTitle: "Вырезать", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
    e.addItem(withTitle: "Скопировать", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
    e.addItem(withTitle: "Вставить", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
    e.addItem(withTitle: "Выбрать всё", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
    main.addItem(NSMenuItem()); top.submenu = e; main.addItem(top); NSApp.mainMenu = main
  }
}
let app = NSApplication.shared, delegate = App()
app.delegate = delegate
app.setActivationPolicy(.accessory)
// проверка сборки: --url <страница> --report <секунд> печатает, что видит программа, и выходит
if let s = option("--report").flatMap(Double.init) {
  DispatchQueue.main.asyncAfter(deadline: .now() + s) {
    let d = delegate
    if let h = option("--hush").flatMap(Double.init) { d.hush = h == 0 ? 0 : Date().timeIntervalSince1970 + h; print("скрыто \(d.hushed): окно \(d.shown), нужно \(d.wanted)"); print("виджет при скрытом окошке: \(d.deskShown)"); d.unhide()
      d.toggleAll(); print("клавиша: окно \(d.shown), виджет \(d.deskShown)"); d.toggleAll(); print("клавиша ещё раз: окно \(d.shown), виджет \(d.deskShown)") }
    print("дело: \(d.titleText) | окно: \(d.shown) \(d.panel.frame) уровень \(d.panel.level.rawValue) | страница: \(d.loaded) | вход: \(d.gate) | активна: \(app.isActive)")
    print(d.menu().items.map { $0.isSeparatorItem ? "---" : $0.title }.joined(separator: "\n"))
    print("виджет: \(d.deskShown) \(d.deskPanel.frame) уровень \(d.deskPanel.level.rawValue)\n" + d.menu(desk: true).items.map { $0.isSeparatorItem ? "---" : $0.title }.joined(separator: "\n"))
    guard let f = option("--shot") else { exit(0) }
    (option("--of") == "desk" ? d.deskWeb! : d.web!).takeSnapshot(with: nil) { i, _ in
      if let t = i?.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: f)) }
      exit(0)
    }
  }
}
app.run()
