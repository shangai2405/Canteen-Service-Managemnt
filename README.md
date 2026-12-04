# SmartCanteen

Pre-order canteen food, pick a pickup slot, and collect it with a QR code.
React 19 + Vite frontend, PHP 8 + MySQL backend, optional Gemini "Nutri-Bot", Razorpay payments and Twilio SMS.

## Features

- **Students**: menu with search and dietary filters (veg, high protein, under 300 kcal), allergen info,
  "Suggested for you" recommendations, "Goes well with your basket" suggestions, favourites, ratings,
  pickup slots with live capacity, pay online (Razorpay), from a prepaid wallet or at the counter,
  live order tracking with an "order ready" notification, QR pickup, cancel and "order again".
- **Counter / kitchen**: live board (auto refresh), approve with prep timer, cook, ready, scan QR to hand over,
  cash-due reminders, cancel with automatic stock restore and wallet refund, SMS to students on every step.
- **Admin**: sales reports (daily revenue, top items, busiest slots, ratings, low stock) with CSV export,
  student approvals, wallet top-ups, menu editor (add, edit, hide, stock, today's special), pickup slot editor.
- Installable as an app on phones (PWA).

## Run locally

Requirements: Node 20+, PHP 8.1+ with `pdo_mysql` and `curl`, MySQL 8 or MariaDB.

```bash
npm install
mysql -u root -p -e "CREATE DATABASE smart_canteen"
mysql -u root -p smart_canteen < database/schema.sql
cp api/config.example.php api/config.local.php   # then edit DB settings and keys
npm run api      # PHP API on http://localhost:8000
npm run dev      # app on http://localhost:3000 (proxies /api to PHP)
```

Then open http://localhost:3000/api/setup.php once to create your admin and counter accounts
(or use `php scripts/create_user.php admin <username> <password>`).
Students register in the app and an admin approves them.

## Deploy

See [DEPLOYMENT.md](DEPLOYMENT.md).

## Project layout

| Path | What it is |
|---|---|
| `index.tsx`, `components/`, `api.ts`, `types.ts` | React frontend |
| `api/` | PHP JSON API. Files starting with `_` are shared libraries. |
| `api/config.example.php` | Copy to `api/config.local.php` for DB and API keys (git-ignored) |
| `database/schema.sql` | Tables and starter menu |
| `scripts/` | `create_user.php` (CLI accounts), `package.mjs` (builds the upload folder) |
| `public/` | PWA manifest, service worker, icons |
