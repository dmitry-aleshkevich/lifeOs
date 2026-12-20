# Mac без скачанного браузера Playwright (~/Library/Caches/ms-playwright): тесты запускают установленный Google Chrome.
# Подключает tests/run_v4.sh через PYTHONPATH, только если папки браузеров нет. Свой channel/executable_path в тесте не трогаем.
try:
    from playwright.sync_api._generated import BrowserType as _BT
    _orig = _BT.launch
    def _launch(self, *a, **kw):
        if self.name == "chromium" and "channel" not in kw and "executable_path" not in kw:
            kw["channel"] = "chrome"
            # 20.12: Chrome 159 через 20 секунд работы запускает своё обновление, и закрытие браузера зависает, пока оно не кончится
            kw["args"] = [*(kw.get("args") or []), "--disable-updater-scheduler"]
        return _orig(self, *a, **kw)
    _BT.launch = _launch
except Exception:
    pass
