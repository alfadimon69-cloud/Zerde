# События и метрики (AN-1, AN-3)

Функция `track(name, props)` — `src/shell/analytics.js`. Пока без внешнего сервиса: события копятся в браузере (`localStorage['zerde-events']`, последние 500) и уходят в подключаемые «транспорты» (`addTransport`). `?flags=debug` печатает их в консоль. Выбор инструмента (AN-3, шаг 1) — за AN; подключение = один транспорт, код экранов не меняется.

Каждое событие: `{name, t (мс), s (id сессии), v (версия), p (свойства)}`. В свойствах допускаются только числа, булевы и короткие идентификаторы (`[\w.:+-]{0,40}`): email, имена и свободный текст отбрасываются автоматически (проверено тестом).

## Словарь

| Событие | Когда | Свойства |
|---|---|---|
| `app_open` | запуск | `from` (`new`/`v1`/`v2`/`broken`), `lang`, `standalone` |
| `onboarding_step` | «Далее» в онбординге | `step` (1–2) |
| `onboarding_done` | конец онбординга | `choice` (`train`/`place`/`game`), `step` |
| `game_start` | старт игры | `game_id`, `level`, `stage` (ступень 1–7), `mode` (`free`/`training`/`daily`/`duel`/`lesson`/`placement`), `lang` |
| `round_result` | каждый ответ | `game_id`, `level`, `ok`, `ms` (время раунда) |
| `game_finish` | конец игры | `game_id`, `level`, `level_start`, `stage`, `mode`, `ok`, `n`, `acc`, `score`, `ms` |
| `game_quit` | выход крестиком | `game_id`, `level`, `n`, `mode` |
| `level_change_manual` | старт с уровнем, выбранным вручную | `game_id`, `level_from`, `level`, `stage` |
| `training_start` / `training_done` | тренировка дня | — |
| `week_goal_met` | цель недели выполнена этой игрой | `goal` |
| `puzzle_solved` | задача дня решена впервые за день | `secs` |
| `badge_earned` | новый значок | `badge` |
| `placement_start` / `placement_skip` / `placement_later` / `placement_finish` | стартовый тест | `placement_finish`: ступени по направлениям |
| `lesson_start` | урок курса | `course`, `n` |
| `duel_create` / `duel_accept` / `duel_code_bad` | дуэли | `game_id`, `level` |
| `duel_submit` | результат отправлен в таблицу (флаг) | `ok`, `reason` |
| `reminder_set` | скачан файл календаря | `days`, `time` |
| `lang_change`, `setting_change` | настройки | `lang` / `key`, `value` |
| `data_export`, `data_delete`, `progress_reset` | «Мои данные» | — |
| `account_code`, `account_verify`, `account_sync`, `account_logout`, `account_delete` | прототип аккаунта | `ok`, `error` |

## Воронка релиза (H2)

`app_open → onboarding_done → game_start → game_finish → training_done` — функция `funnel(events, steps)`, время до первой игры — `timeTo(events, 'app_open', 'game_start')`.

## Метрики (формулы для AN-4 и AN-5)

| Метрика | Числитель | Знаменатель | Окно |
|---|---|---|---|
| Активация | сессии с `game_finish` | сессии с `app_open` и `from=new` | первый день |
| Время до первой игры | медиана `timeTo(app_open, game_start)` | — | первая сессия |
| Понятность ступеней (H3) | `level_change_manual` | `game_start` с `mode=free` | неделя |
| Удержание D7 | вернулись на 7-й день (± 1) | новые за день | 7 дней |
| Занятий на человека | дни с 3+ `game_finish` | активные люди | неделя |
| Доля недель с целью | `week_goal_met` | активные люди | неделя |

На выборках меньше 100 человек — только «направление», без статистических выводов.
