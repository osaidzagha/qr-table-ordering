# QR Table Ordering

A multi-tenant ordering platform for dine-in restaurants. Guests scan the QR code on their table, order from their phone, and the order appears on the staff board right away.

**Try it as a guest:** https://menu-app-osaidzaghas-projects.vercel.app/r/demo/demodemodemodemodemo07

That is table 7 at Maison Olive, a demo restaurant. No sign-in needed.

## What it does

**Guests**
- Browse the menu, choose options and extras, and order without an account
- Follow the order live, call a waiter or ask for the bill

**Restaurants**
- Live orders board with sound alerts, and a pause switch for busy times
- Menu, options, tables and printable QR cards
- AI menu import: upload a photo or PDF of a menu and review the proposed items before they are saved
- Optional pay-first mode, where an order waits until staff mark it paid

**Platform admin**
- Create, suspend and reactivate restaurants

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase (Postgres, Auth, Realtime, Storage), Claude API, Vercel

## Design decisions

- **Tenant isolation in the database.** Every tenant table has a `restaurant_id` and Postgres row-level security, so one restaurant cannot read another's data even if app code has a bug.
- **The server owns the price.** Totals are recalculated from the database when an order is placed. Prices sent by the browser are never trusted.
- **No duplicate orders.** Each order carries an idempotency key, so a retry on bad Wi-Fi returns the first order instead of creating a second one.
- **Spam limits.** Orders and waiter calls are rate limited.
- **AI proposes, people approve.** The model must answer through a fixed schema, and nothing reaches the menu until the owner confirms it. Imports are capped per restaurant per day.

The full product spec is in [SPEC.md](SPEC.md). Database migrations are in [`supabase/migrations`](supabase/migrations).

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your Supabase keys
npm run dev
```

Apply the SQL files in `supabase/migrations` to your Supabase project first. Menu import also needs `ANTHROPIC_API_KEY`.

## How it was built

I wrote the product spec and made the design decisions, and built it with Claude Code.
