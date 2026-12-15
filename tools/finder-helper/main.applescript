-- LifeOS Finder: показывает файлы из LifeOS в Finder. Ссылка: lifeos-finder://show?p=/путь&p=/другой/путь
-- Только показывает (выделяет) — ничего не открывает и не запускает. Пути — только внутри домашней папки.
use AppleScript version "2.5"
use framework "Foundation"
use framework "AppKit"
use scripting additions

on open location theURL
	set ca to current application
	set comps to ca's NSURLComponents's componentsWithString:theURL
	if comps is missing value then return
	set fm to ca's NSFileManager's defaultManager()
	set homeDir to (ca's NSHomeDirectory() as text) & "/"
	set found to ca's NSMutableArray's array()
	set lost to ""
	repeat with q in (comps's queryItems() as list)
		if (q's |name|() as text) is "p" then
			set p to (q's value()'s stringByExpandingTildeInPath()'s stringByStandardizingPath()) as text
			if p starts with homeDir then
				if (fm's fileExistsAtPath:p) as boolean then
					(found's addObject:(ca's NSURL's fileURLWithPath:p))
				else
					set lost to lost & return & p
				end if
			end if
		end if
	end repeat
	if (found's |count|()) as integer > 0 then ca's NSWorkspace's sharedWorkspace()'s activateFileViewerSelectingURLs:found
	if lost is not "" then display notification "Файл перенесён или удалён:" & lost with title "LifeOS"
end open location

on run
end run
