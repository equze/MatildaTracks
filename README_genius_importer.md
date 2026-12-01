# MatildaTracks — Genius importer

## Что делает

`genius_importer.py` читает `data/tracks.txt` в формате:

```text
ID | Artist - Name | pfp | text | plays
```

Для каждой строки с пустым четвёртым полем или отсутствующим TXT-файлом программа ищет совпадение через `lyricsgenius.Genius.search_songs()`, создаёт `texts/<ID>.txt` с метаданными и ссылкой Genius и записывает имя файла в четвёртое поле. Существующие текстовые файлы не перезаписываются. Перед изменением `data/tracks.txt` создаётся `data/tracks.txt.bak`.

## Важно о текстах песен

Импортёр получает метаданные и ссылку на страницу Genius. Он не скачивает и не копирует полные тексты песен. Метод `Genius.search_song()` в LyricsGenius получает тексты со страниц, поэтому этот проект использует `search_songs()` для поиска метаданных. Добавляй в TXT собственные тексты или материалы, на использование которых у тебя есть разрешение.

## Запуск

1. Вставь свой Genius access token в `genius_config.json` в поле `access_token`.
2. Запусти `run_genius_importer.bat` двойным нажатием.
3. Если библиотека не установлена, BAT-файл установит её из `requirements-genius.txt`.
4. Посмотри отчёт в консоли.

Для ручной установки:

```powershell
py -3 -m pip install -r requirements-genius.txt
py -3 genius_importer.py
```

Токен хранится только локально в `genius_config.json`; не публикуй этот файл в открытом репозитории.
