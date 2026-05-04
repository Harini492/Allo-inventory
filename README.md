# Allo Inventory — Take-Home Exercise

A Next.js inventory and order-fulfillment platform with race-condition-safe stock reservations for multi-warehouse retail.

## Live Demo

> Deploy to Vercel + Supabase/Neon (Postgres) + Upstash (Redis). Seed your DB and paste the URL here.

---

## Local Setup

### Prerequisites
- Node.js 18+
- A hosted Postgres instance (Supabase / Neon / Railway — all have free tiers)
- A Redis instance (Upstash free tier works great) — optional but recommended

### 1. Clone & install

```bash
git clone <repo-url>
cd allo-inventory
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string (optional) |
| `NEXT_PUBLIC_APP_URL` | Your app's base URL (`http://localhost:3000` locally) |
| `CRON_SECRET` | Optional secret to protect the cron endpoint |

### 3. Run migrations & seed

```bash
# Generate Prisma client
npm run db:generate

# Push schema to your Postgres instance
npm run db:push

# Seed with sample products, warehouses, and stock
npm run db:seed
```

### 4. Run locally

```bash
npm run dev
```

Visit `http://localhost:3000`.

---

## How Expiry Works in Production

Reservations have a 10-minute TTL (`expiresAt` field). Expiry is handled via **two complementary mechanisms**:

### 1. Vercel Cron Job (primary)

`vercel.json` configures a cron that hits `/api/cron/expire-reservations` every minute. This route:
- Finds all `PENDING` reservations where `expiresAt < NOW()`
- Marks them `RELEASED`
- Decrements `Stock.reserved` for each

This runs even when no users are active and keeps inventory accurate.

### 2. Lazy Cleanup on Read (secondary)

`GET /api/products` and `POST /api/reservations/[id]/confirm` both call `releaseExpiredReservations()` before doing their work. This means:
- If the cron is slightly delayed, the next product page load will catch it
- Confirming an expired reservation returns 410 *and* auto-releases it atomically

Together these give **at-most-once** expiry semantics with no risk of double-decrement (the SQL uses `GREATEST(0, reserved - qty)` as a safety floor).

---

## Concurrency Design

The reservation endpoint is the core of the exercise. Two concurrent requests for the last unit must result in exactly one success and one 409. This is achieved with **two layers**:

### Layer 1: Distributed Lock (Redis)
Before entering the DB transaction, we attempt to set a Redis key `lock:stock:{productId}:{warehouseId}` with `SET NX EX 10`. Only one request acquires this lock; the other gets a 429 immediately. This eliminates most contention at the edges.

### Layer 2: Pessimistic Row Lock (PostgreSQL)
Inside a `prisma.$transaction`, we issue:
```sql
SELECT id, total, reserved FROM "Stock"
WHERE "productId" = $1 AND "warehouseId" = $2
FOR UPDATE
```
This acquires a row-level exclusive lock. Any concurrent transaction trying to lock the same row will block until the first one commits or rolls back. After acquiring the lock, we re-check `available = total - reserved` and only proceed if there's enough stock.

**Why both?** Redis lock = fast fail for most concurrent requests, no DB round-trip. `FOR UPDATE` = correctness guarantee even if Redis is unavailable or the lock TTL is misconfigured. The DB transaction is the authoritative source of truth.

---

## Idempotency (Bonus)

The `POST /api/reservations` and `POST /api/reservations/:id/confirm` endpoints support the `Idempotency-Key` header.

**Implementation:**
- On each request, check the `IdempotencyRecord` table for a row matching `key = "{endpoint}:{idempotency-key}"`
- If found and not expired (24h TTL), return the stored `statusCode + body` directly — no side effects
- If not found, proceed normally and store the result before returning

This is persisted in Postgres (not Redis) so it survives restarts and doesn't require a Redis connection.

**Limitation noted:** We don't lock on the idempotency key itself, so two simultaneous first-time requests with the same key could both execute. A production system would use a Redis `SETNX` on the idempotency key as a write-once mutex.

---

## API Reference

| Method | Path | Behaviour |
|---|---|---|
| `GET` | `/api/products` | Products with per-warehouse available stock |
| `GET` | `/api/warehouses` | All warehouses |
| `POST` | `/api/reservations` | Reserve units; 409 if insufficient stock |
| `GET` | `/api/reservations/:id` | Get reservation details |
| `POST` | `/api/reservations/:id/confirm` | Confirm (payment succeeded); 410 if expired |
| `POST` | `/api/reservations/:id/release` | Release early (payment failed / cancelled) |
| `GET` | `/api/cron/expire-reservations` | Called by Vercel Cron every minute |

---

## Trade-offs & What I'd Do Differently

### Trade-offs Made

- **Single-process Redis lock vs. Redlock**: A single Redis `SETNX` is not formally safe in a Redis cluster with failover. For a production system I'd use [Redlock](https://redis.io/docs/latest/develop/use/patterns/distributed-locks/) across 3+ Redis nodes. Given the double-lock architecture (Redis + Postgres `FOR UPDATE`), the Postgres layer provides correctness even if Redis fails.

- **Lazy cleanup on product list**: Running `releaseExpiredReservations()` on every `GET /api/products` adds latency. In production I'd push this to a dedicated background worker (BullMQ / pg-boss) rather than the request path.

- **No auth**: The API has no authentication. In production, reservations would be tied to a user session and only that user could confirm/release their own reservation.

- **Idempotency stored in Postgres**: Using the same DB for idempotency means the idempotency check adds a round-trip. Redis would be faster. Chose Postgres to avoid hard-coupling to Redis availability.

- **No optimistic locking**: I chose pessimistic locking (`FOR UPDATE`) over optimistic locking (version/ETag columns + retry). Pessimistic is simpler to reason about for inventory — contention is expected to be low-frequency and the lock window is tiny (microseconds for a simple update).

### What I'd Do With More Time

- **WebSocket / SSE for real-time stock updates**: Currently the product page requires a manual refresh to show stock changes. A server-sent events stream would push updates when reservations are created/released.
- **Order history page**: After confirming, show a list of past orders tied to session/user.
- **Webhook simulation**: Simulate a real payment provider calling back asynchronously rather than a button click.
- **Admin dashboard**: Show live reservation counts, expiry times, and stock levels across warehouses.
- **Tests**: Integration tests for the concurrency guarantees (spinning up concurrent `POST /api/reservations` and asserting exactly one 201).
