# API аккаунтов и онлайна (ID-3, ID-4, ID-5, SO-2)

Демо-реализация — `src/shell/account/mock-server.js` (живёт в `localStorage`, включается флагом `?flags=accounts` / `?flags=board`). Настоящий сервер должен реализовать те же вызовы и коды ошибок — тогда экраны и тесты не меняются. Ответы — `{ok: true, …}` или `{ok: false, error}`.

| Вызов | HTTP | Ответ | Ошибки |
|---|---|---|---|
| `requestCode(email)` | `POST /auth/code` | `{ok}` (демо дополнительно возвращает `demoCode`) | `email` — неверный адрес; `rate` — не чаще 1 раза в 60 с на адрес, `retryIn` |
| `verify(email, code)` | `POST /auth/verify` | `{ok, token, email}` | `code` — неверный; `expired` — старше 10 мин; `attempts` — после 5 ошибок |
| `logout(token)` | `POST /auth/logout` | `{ok}` | |
| `getProgress(token)` | `GET /progress` | `{ok, data, rev}` (`data = null` у нового аккаунта) | `auth` |
| `putProgress(token, data, rev)` | `PUT /progress`, `If-Match: rev` | `{ok, rev}` | `auth`, `conflict` (+ актуальная `rev`), `format` (не схема v2) |
| `deleteAccount(token)` | `DELETE /account` | `{ok}` — удалены пользователь, сессии, прогресс | `auth` |
| `submitDuel(result, player)` | `POST /duels/{code}/results` | `{ok}` — хранится лучший результат игрока | `rejected` + `reason`: `code`, `format`, `acc`, `score`, `rounds`, `speed`, `player` |
| `board(code)` | `GET /duels/{code}/results` | `{ok, rows: [{player, score, acc, at}]}` — 20 лучших | |

Синхронизация (`src/shell/account/sync.js`): получить → слить по правилам `merge` → записать с ревизией; при `conflict` — повтор, не больше трёх раз. Токен в прогресс на сервер не попадает (`publicCopy`).

Проверка результата дуэли (`validateDuelResult` в `src/shell/duel.js`): код существует, числа целые и неотрицательные, точность ≤ 100, очки кратны очкам за ответ на этом уровне и не больше возможного максимума (раунды игры или время ÷ (250 мс + пауза)), верных ответов не больше раундов, не быстрее 250 мс на ответ.

Имена в таблице — автоимена из безопасного набора (`autoName`, например «Зоркий беркут 42»): никакого текста от пользователя, нечего модерировать (SO-1).

Не сделано в прототипе: вход через Google (нужен выбранный сервис и OAuth-клиент — ID-1), отправка кода письмом, хранение на сервере.
