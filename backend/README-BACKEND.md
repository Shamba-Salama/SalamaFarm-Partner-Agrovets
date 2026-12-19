# Backend — SalamaFarm Partner Agrovets API

Django REST API for the agrovet vendor portal (multi-tenant, JWT).

## Live Hostinger VPS operations

The Django API is served from the Hostinger VPS at `https://api-next.salamafarm.com`. See [`HOSTINGER_VPS_OPERATIONS.md`](../HOSTINGER_VPS_OPERATIONS.md) for topology, health checks, backups, and recovery.

## Live Hostinger VPS operations

The Django API is currently served from the Hostinger VPS at `https://api-next.salamafarm.com`. See the repository's [`HOSTINGER_VPS_OPERATIONS.md`](../HOSTINGER_VPS_OPERATIONS.md) for the live topology, operational checks, encrypted backups, schedule, and recovery caveats. The Render configuration below is retained as deployment configuration/reference and does not describe the current VPS runtime.

## Requirements

- **Python 3.12.13** at `/usr/local/bin/python3.12` (do **not** use the macOS system `python3`, which is older)
- Virtualenv

> This project targets **Django 5.2 LTS** (`Django>=5.2,<5.3`). The venv must be created with `/usr/local/bin/python3.12`.

## Setup

```bash
cd backend

/usr/local/bin/python3.12 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env
# Edit .env — at minimum set a SECRET_KEY. Set SMTP vars to send password-reset email.

python manage.py migrate
python manage.py runserver
```

### Windows troubleshooting

- Use **Python 3.12+** in a project venv (see Requirements). If `py -3.12` reports no runtime, install 3.12 from [python.org](https://www.python.org/downloads/) or point `python` at that install when creating `.venv`.
- If `manage.py` raises **`Error loading psycopg2 or psycopg module`** and `.env` sets **`DATABASE_URL`** to PostgreSQL, either install a matching PostgreSQL/libpq stack so **`psycopg2-binary`** can load its DLLs, or set **`DATABASE_URL=sqlite:///db.sqlite3`** for local dev/tests.

### Cloudflare R2

Fill **`R2_*`** in `.env` when you use vendor portal image uploads (`POST /api/upload-url/`). **`migrate` and `runserver` do not require R2**; without it, that endpoint returns **503** with a clear message.

**Browser uploads need bucket CORS.** The portal PUTs files directly to `*.r2.cloudflarestorage.com`. If CORS is missing, the console shows *No Access-Control-Allow-Origin*.

1. Set optional **`R2_CORS_ORIGINS`** in `.env` (comma-separated portal URLs), **or** rely on the dev defaults.
2. Apply CORS on the bucket:

   ```bash
   python manage.py configure_r2_cors
   # or: python manage.py configure_r2_cors --origins "http://localhost:8080,https://your-portal.example.com"
   ```

   Or in **Cloudflare Dashboard** → R2 → your bucket → **Settings** → **CORS policy**, allow **PUT/GET/HEAD** from your portal origin(s), headers `*`.

   Example JSON is in [`core/r2-cors-policy.example.json`](core/r2-cors-policy.example.json).

API runs at [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Admin: `/admin/` (create a superuser with `createsuperuser` when ready).

## Settings

| Module | Use |
|--------|-----|
| `config.settings.dev` | Local (`manage.py` default) |
| `config.settings.prod` | Production (WSGI/ASGI default) |

Override with:

```bash
export DJANGO_SETTINGS_MODULE=config.settings.prod
```

Environment variables are loaded from `.env` via **django-environ** (see `.env.example`).

## CORS (dev)

`config.settings.dev` allows:

- `http://localhost:5173` / `http://127.0.0.1:5173` (Vite default)
- `http://localhost:3000` / `http://127.0.0.1:3000` (common alternate local ports)
- `http://localhost:8080` / `http://127.0.0.1:8080` (Vite when another port is preferred)

## Apps

| App | Role |
|-----|------|
| `core` | Shared abstracts (`BaseStoreOwnedModel`, store-scoped queryset) |
| `accounts` | `VendorUser` (email login) |
| `stores` | `AgrovetStore` profiles |
| `catalog` | `Product` inventory |
| `crm` | `Customer`, `CustomerOrder`, `OrderItem` |
| `messaging` | `Thread`, `ChatMessage` |
| `payments` | Historical `MpesaTransaction` ledger |

## Auth & store API (`/api/v1/`)

| Method | Path | Auth |
|--------|------|------|
| POST | `/api/v1/auth/register/` | public |
| POST | `/api/v1/auth/token/` | public (email + password → JWT) |
| POST | `/api/v1/auth/token/refresh/` | public |
| GET | `/api/v1/auth/me/` | JWT — includes `is_staff` |
| GET/PATCH | `/api/v1/store/` | JWT (always `request.user.store`); includes payment details (see Payments) |
| POST | `/api/v1/auth/forgot-password/` | public — emails a reset link |
| POST | `/api/v1/auth/recover-session/` | public — `{uid, token}` checks the link |
| POST | `/api/v1/auth/reset-password/` | public — `{uid, token, password}` sets the password |

## Catalog API (`/api/v1/`)

| Method | Path | Auth |
|--------|------|------|
| GET | `/api/v1/products/` | JWT — filters: `category`, `active`, `status`, `search`; includes `status`, `click_count`, `manufacturer`, `sku`, and `images[]` |
| POST | `/api/v1/products/` | JWT — creates a `published` product (live in the app immediately); optional `manufacturer`, `sku`, `images[]`; `store` set from user, never body |
| GET/PATCH/DELETE | `/api/v1/products/{id}/` | JWT — cross-store ids → 404 |
| POST | `/api/v1/products/{id}/toggle/` | JWT — flip `active` |
| POST | `/api/v1/products/{id}/publish/` | JWT — show a hidden (`draft`) product in the app again |
| POST | `/api/v1/products/{id}/unpublish/` | JWT — hide a published product from the app (`draft`) |
| POST | `/api/v1/products/{id}/archive/` | JWT — remove from publication workflow (`archived`) |
| POST | `/api/v1/products/import/` | JWT — multipart `file` CSV (rows are created `published`) |
| GET | `/api/v1/analytics/product-clicks/` | JWT — click totals + top 10 products for the vendor's store |
| GET | `/api/v1/marketplace/products/` | public — customer app browse; optional customer JWT |
| POST | `/api/v1/marketplace/products/{id}/click/` | public — record a tap; optional customer JWT; 204 |

There is **no review step**. Statuses are `published` (visible in the app), `draft`
(hidden by the vendor) and `archived`. Uploads and CSV imports are published straight
away. Each product can have ordered `images[]`; the first image is also the cover
`image`. Migration `catalog.0004` moves existing `draft`/`pending` products to
`published` and seeds image galleries from existing cover images. `GET
/api/v1/marketplace/products/` returns published products that are also active and
belong to open stores. Each product's nested `store` carries `payment_details` for
checkout.

### Click tracking (mobile app)

Call this when a farmer opens a product. It is fire-and-forget: don't block the UI on it
and ignore errors. It is throttled to `PRODUCT_CLICK_THROTTLE` (default `120/hour` per
customer, or per IP when anonymous). Hidden, archived or inactive products return 404
and are not counted.

```js
export function trackProductClick(productId, { source = "", token } = {}) {
  fetch(`${API_BASE}/api/v1/marketplace/products/${productId}/click/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ source }), // optional: "home", "search", "category"…
  }).catch(() => {});
}
```

## Admin dashboard API (`/api/v1/admin/`)

Read-only, platform-wide data for the SalamaFarm team's admin dashboard (frontend at
`/admin-portal`). Every endpoint needs a vendor JWT whose user has `is_staff=True`:
no token → 401, a vendor (non-staff) token → 403. Nothing is scoped to one store and
nothing writes; changes still go through Django admin (`/admin/`).

| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/v1/admin/overview/` | Totals (stores, vendors, customers, products, clicks, in-app orders, paid revenue) + 30-day `daily` series |
| GET | `/api/v1/admin/stores/` | Paginated. `search` (name/town/county/owner email), `open`, `county`, `ordering` = `newest`/`name`/`clicks`/`orders`/`revenue`/`products` |
| GET | `/api/v1/admin/stores/{id}/` | One store + `top_products` (by clicks) + `recent_orders` (in-app) |
| GET | `/api/v1/admin/products/` | Paginated. `search` (product/store name), `store`, `status`, `category`, `ordering` = `clicks`/`newest`/`name`/`price` |
| GET | `/api/v1/admin/orders/` | Mobile-app orders only. `paid`, `store`, `date_from`/`date_to` (YYYY-MM-DD), `search` (customer, phone, M-Pesa code); adds `summary` totals for the filtered set |

"Purchases" are orders with `channel=in-app`. Revenue counts only orders with `paid_at`
set (an M-Pesa confirmation). Product counts on the overview and store rows exclude
archived products. Pages are 25 rows (`page_size` up to 100).

To give someone access, create a staff account: `python manage.py createsuperuser`, or
tick **Staff status** on their user in Django admin. Staff users without a store are
sent to `/admin-portal` when they log in.

## CRM API (`/api/v1/`)

| Method | Path | Auth |
|--------|------|------|
| GET/POST | `/api/v1/customers/` | JWT — POST upserts by `(store, phone)` |
| GET/PATCH | `/api/v1/customers/{id}/` | JWT — detail includes last 5 orders |
| GET/POST | `/api/v1/orders/` | JWT — filters: `status`, `pickup`, `channel`, `created_after/before`, `paid_after/before` |
| GET/PATCH | `/api/v1/orders/{id}/` | JWT — PATCH status/pickup/order_type/channel only |
| GET | `/api/v1/analytics/weekly-sales/` | JWT — ISO week × category totals |

## Messaging API (`/api/v1/`)

| Method | Path | Auth |
|--------|------|------|
| GET/POST | `/api/v1/threads/` | JWT — list includes `unread` + `last_message` preview |
| GET | `/api/v1/threads/{id}/` | JWT — nested `messages` oldest-first; cross-store → 404 |
| POST | `/api/v1/threads/{id}/messages/` | JWT — store-sent only (`sender=store`, does not bump unread) |
| POST | `/api/v1/threads/{id}/mark-read/` | JWT — set `unread=0` |

## Payments

Each vendor sets their payment details manually in the dashboard (Settings → Payment
details), stored on `AgrovetStore`: `payment_method` (`till` | `paybill` | `send_money`),
`till`, `paybill_number`, `paybill_account`, `mpesa_phone`, `payment_account_name`.
Saving checks that the chosen method has its required fields.

The customer app receives a ready-made `payment_details` object in two places: on each
marketplace product (`store.payment_details`) and on marketplace order responses
(`POST/GET /api/v1/marketplace/orders/`):

```json
{
  "method": "paybill",
  "method_label": "M-Pesa Paybill",
  "account_name": "Pay Agrovet Ltd",
  "till_number": "",
  "paybill_number": "522522",
  "account_number": "PAYAGRO",
  "phone_number": "",
  "configured": true
}
```

Only the fields for the active method are filled in. When `configured` is `false`, the
store hasn't set payment details yet, so the app should not offer checkout for it.

M-Pesa confirmation codes are stored on `CustomerOrder.mpesa_code`. Sending a code on
create, or `PATCH /api/v1/orders/{id}/` with `mpesa_code`, sets `paid_at` and moves an
`Unmatched` pickup to `Awaiting Pickup`. There is no payment-gateway charge endpoint.

Vendor login (`POST /api/v1/auth/token/`) is limited to 20 attempts per email per hour.
Forgot-password and reset are limited to 10 per hour.

Activate the venv first (`source .venv/bin/activate`) or call `.venv/bin/python` /
`.venv/bin/python manage.py …`.

## Notes

- `AUTH_USER_MODEL = accounts.VendorUser` — email login (`USERNAME_FIELD = email`).
- Keep `.env` out of git (listed in `backend/.gitignore`).

## Production deploy

Use `backend/Dockerfile` and [`HOSTINGER_VPS_OPERATIONS.md`](../HOSTINGER_VPS_OPERATIONS.md). Set `DJANGO_SETTINGS_MODULE=config.settings.prod`, `DATABASE_URL`, `SECRET_KEY`, CORS/CSRF origins, SMTP (`EMAIL_*`, `PORTAL_ORIGIN`), and R2 vars (`backend/.env.example`).
