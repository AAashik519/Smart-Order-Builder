# Smart Order Builder

Breakfast builder for the Smart Canteen assessment. The menu, stock holds, price, and checkout all run in the browser. [MSW](https://mswjs.io/) is the API. Prices are integer poisha (1 BDT = 100 poisha). Percentages and the final payable use half-up integer rounding.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Put a Gemini key in `.env.local` as `VITE_GEMINI_API_KEY` if you want the sales assistant to call the model. The app still builds and the order tools still run without a key; the assistant then says the key is missing. Do not commit `.env` or `.env.local`.

```bash
npm test
npm run answers
```

`npm test` runs Vitest through `scripts/run-vitest.mjs`. On Windows that script forces an uppercase drive letter, because Vitest 5 otherwise loads its runner twice and every suite crashes.

## What you can do

- Build a plate on `/`. Group rules, shared ingredient stock, and a line quantity of 1–3 are checked before a hold is created.
- The price shown while you configure, and the cart total, both come from `POST /api/price` (debounced). Checkout prices the cart again. The server writes the order id and the timestamp.
- Type a coupon. `FIXED100` (100 BDT) applies by itself once the subtotal is at least 1200 BDT. `MORNING15` applies only when that code is typed and the server clock in Asia/Dhaka is strictly before 11:00, and it is capped at 150 BDT. One cart discount is kept: the larger one, or the fixed discount if they tie. A typed code that does not apply is stored on the order.
- Holds last 5 minutes on the server clock. The countdown and expiry use that clock, not the raw laptop clock. The mock clock is 90 seconds ahead.
- Paid orders stay in `localStorage`. Open `/orders` to download `orders.json`.
- The assistant answers from those orders only. It will not invent a customer name.

## Part G

Unfinished plates are restored from `localStorage` (`smart-order-builder:draft`). Active holds are restored from `smart-order-builder:reservations:v1` until the server clock expires them. A mutation from a tab that lost the race gets HTTP 409 and must reload.

## Time

Work from before 26 Nov 2026 was not time-tracked. The completion pass that brought the engines, seed orders, tests, and these notes in line with the brief was one session on 26 Nov 2026.
