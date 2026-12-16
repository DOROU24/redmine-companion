# Redmine Companion

Независимая модификация userscript для Redmine на базе [Oggetto Redmine Improvements](https://github.com/obukhow/oggetto_redmine_improvements), автор Денис Обухов. Лицензия Apache 2.0.

## Сборка и установка

Запусти `node tools/build.mjs` и импортируй `dist/redmine-companion.user.js` в Tampermonkey. Не запускай оригинал и модификацию одновременно. Автообновление отключено: обновляй из проверенной локальной сборки. Не устанавливай в рабочий профиль до проверки корпоративных правил. Локальная сборка `node tools/build.mjs --fixture` запускается только на 127.0.0.1:8765. Исходная структура: css/, fonts/, html/, js/. Новая логика выделяется в src/.
