// «LifeOS Фокус»: окошко фокуса поверх всех программ и строка рядом с часами (OPEN п. 143).
// Вид и обмен с LifeOS — страница mini/ на сайте. Здесь только окно, строка меню и автозапуск.
import AppKit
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
  var draggable = true
  private var down: NSPoint?
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func mouseDown(with event: NSEvent) { down = event.locationInWindow; super.mouseDown(with: event) }
  override func mouseDragged(with event: NSEvent) {
    guard draggable, let d = down, hypot(event.locationInWindow.x - d.x, event.locationInWindow.y - d.y) > 4 else { if !draggable { super.mouseDragged(with: event) }; return }
    down = nil
    window?.performDrag(with: event)
  }
}

struct Run { var name = "", started = 0.0, ends = 0.0, paused = 0.0 }

final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate, NSMenuDelegate {
  let panel = Panel(contentRect: NSRect(x: 0, y: 0, width: 300, height: 120), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
  var web: Web!
  var run: Run?, next: [String] = [], timed: [(name: String, at: String)] = []
  var left = 0, gate = false, tucked = false, shown = false, loaded = false, size = NSSize(width: 300, height: 120)
  var ticks = 0, activity: NSObjectProtocol?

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
    panel.contentView!.addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self))
    panel.isOpaque = false; panel.backgroundColor = .clear; panel.hasShadow = true
    panel.level = .floating; panel.hidesOnDeactivate = false; panel.delegate = self
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
    panel.title = "LifeOS Фокус"
    editMenu()
    let m = NSMenu(); m.delegate = self; item.menu = m
    item.button?.font = .monospacedDigitSystemFont(ofSize: 13, weight: .regular)
    title(); reload()
    Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.tick() }.tolerance = 0.1
    NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in self?.js("mini.poke()") }
    if !testing, !UserDefaults.standard.bool(forKey: "loginAsked") {
      do { try SMAppService.mainApp.register(); UserDefaults.standard.set(true, forKey: "loginAsked") } catch { NSLog("автозапуск: \(error)") }
    }
  }

  // MARK: страница
  func reload() { web.load(URLRequest(url: page, cachePolicy: .reloadRevalidatingCacheData)) }
  func js(_ s: String) { web.evaluateJavaScript("window.mini&&(\(s))") { _, _ in } }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { loaded = true }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { loaded = false }
  func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { loaded = false }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { loaded = false }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    let u = a.request.url
    decisionHandler(u?.scheme == page.scheme && u?.host == page.host && u?.path.hasPrefix(page.deletingLastPathComponent().path) == true || u?.path == page.path ? .allow : .cancel)
  }
  func userContentController(_ c: WKUserContentController, didReceive msg: WKScriptMessage) {
    guard msg.frameInfo.isMainFrame, let d = msg.body as? [String: Any] else { return }
    func num(_ o: Any?) -> Double { (o as? NSNumber)?.doubleValue ?? 0 }
    if let r = d["cur"] as? [String: Any] { run = Run(name: r["name"] as? String ?? "", started: num(r["startedAt"]), ends: num(r["endsAt"]), paused: num(r["pausedAt"])) } else { run = nil }
    next = d["next"] as? [String] ?? []
    timed = (d["timed"] as? [[String: Any]] ?? []).map { ($0["name"] as? String ?? "", $0["at"] as? String ?? "") }
    left = Int(num(d["left"])); gate = d["gate"] as? Bool ?? false; tucked = d["hidden"] as? Bool ?? false
    web.draggable = !gate
    let show = d["show"] as? Bool ?? false
    if show { size = NSSize(width: max(60, min(400, num(d["w"]))), height: max(30, min(500, num(d["h"])))); place() }
    if show != shown { shown = show; if show { panel.orderFrontRegardless() } else { panel.orderOut(nil) } }
    title()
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
  func windowDidMove(_ n: Notification) {
    if !placing, panel.isVisible { UserDefaults.standard.set([Double(panel.frame.maxX), Double(panel.frame.maxY)], forKey: "corner") }
  }
  @objc func mouseEntered(with e: NSEvent) { js("mini.hover(true)") }
  @objc func mouseExited(with e: NSEvent) { js("mini.hover(false)") }

  // MARK: строка рядом с часами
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
  func title() { let t = titleText; if item.button?.title != t { item.button?.title = t } }
  func tick() {
    ticks += 1; title()
    if !loaded, ticks % 15 == 0 { reload() } else if !shown, ticks % 5 == 0 { js("mini.poke()") }
    if ticks % 21600 == 0, run == nil { reload() }   // раз в 6 часов — свежая страница с сайта
  }

  func menuNeedsUpdate(_ m: NSMenu) {
    m.removeAllItems(); m.autoenablesItems = false
    func add(_ t: String, _ s: Selector? = nil) { let i = NSMenuItem(title: t, action: s, keyEquivalent: ""); i.target = self; i.isEnabled = s != nil; m.addItem(i) }
    if let r = run {
      add(r.name + "  " + clock(r)); add(r.paused > 0 ? "Продолжить" : "Пауза", #selector(pause)); add("Готово", #selector(done))
      if tucked { add("Показать окошко", #selector(reveal)) }
      if !next.isEmpty { m.addItem(.separator()); add("Следующие"); next.forEach { add("   " + $0) } }
      m.addItem(.separator())
    }
    let u = upcoming
    if !u.isEmpty { add("Сегодня по времени"); u.prefix(6).forEach { add("   \($0.at)   \($0.name)") } }
    add(left > 0 ? "Осталось дел на сегодня: \(left)" : gate ? "Войди в окошке, чтобы видеть дела" : "На сегодня дел нет")
    m.addItem(.separator())
    add("Открыть LifeOS", #selector(open))
    add("Запускать вместе с Mac", #selector(login)); m.items.last!.state = SMAppService.mainApp.status == .enabled ? .on : .off
    add("Выйти", #selector(quit))
  }
  @objc func pause() { js("mini.toggle()") }
  @objc func done() { js("mini.act('done')") }
  @objc func reveal() { js("mini.reveal()") }
  @objc func open() {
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
    print("строка: \(d.titleText) | окно: \(d.shown) \(d.panel.frame) уровень \(d.panel.level.rawValue) | страница: \(d.loaded) | вход: \(d.gate) | активна: \(app.isActive)")
    let m = NSMenu(); d.menuNeedsUpdate(m); print(m.items.map { $0.isSeparatorItem ? "---" : $0.title }.joined(separator: "\n"))
    guard let f = option("--shot") else { exit(0) }
    d.web.takeSnapshot(with: nil) { i, _ in
      if let t = i?.tiffRepresentation, let p = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: f)) }
      exit(0)
    }
  }
}
app.run()
