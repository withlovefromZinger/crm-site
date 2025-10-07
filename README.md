# Contacts CRM — фикс: добавление контакта

Готовое демо (CRUD + фильтры) с исправлениями для стабильного добавления контактов.

## Что исправлено
- `app.js`: безопасная генерация UUID (`globalThis.crypto?.randomUUID`) + fallback.
- `server.js`: если `id` не пришёл/некорректен — генерируем на сервере (`crypto.randomUUID()`), затем валидируем.
- `server.js`: слушаем `process.env.PORT` и `0.0.0.0` — удобно для Replit/хостингов.

## Запуск
```bash
node server.js
# открыть http://localhost:8080
```

## Эндпоинты
- `GET /api/contacts?status=активный|неактивный&q=...`
- `POST /api/contacts` (body: `{id?,name,email,phone,status}`) — id можно не передавать
- `PUT /api/contacts/:id`
- `DELETE /api/contacts/:id`
- `POST /api/reset`
