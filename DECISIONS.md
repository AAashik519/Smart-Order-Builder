# Decisions

## D1. Two tabs share one stock pool

Reservations live in the MSW worker and are also written to `localStorage` (`smart-order-builder:reservations:v1`). Two tabs of the same browser therefore see the same held stock. Each successful reserve, edit, remove, or checkout bumps a cart version. The client sends that version on the next mutation as `x-cart-version`. If the stored version is different, the server returns 409 with `Cart changed in another tab. Reload and try again.` and does not change stock. The typed configuration stays on screen; the cart reloads from the server. A request that omits the header is accepted, so older tests and the first paint still work. Replaying a checkout idempotency key still returns the original order even when the header is stale.

## D2. Price lock

Nothing is locked when it is added to the cart. The preview calls `POST /api/price` with the current coupon and the mock server clock. Checkout prices the active reservations again on the server, using that same clock and the coupon sent with the request. That is why TC-06 at 10:59:59 and TC-07 at 11:00:00 can disagree for the same cart. The client does not send a total.

## D3. Edit after the hold expires

The countdown uses the server clock (local time plus the measured offset, including the +90s mock offset). When `expiresAt` is reached, the cart reloads and the server marks the line expired. Saving an expired line is rejected. The item becomes read-only except for remove. The draft configuration stays on screen, with an orange notice that the unsaved change was not saved.

## D4. Who creates the order id and timestamp

The server allocates the id with `allocateOrderId()`: one higher than the largest `ORD-n` already stored, and at least `ORD-1001`. After the six seed orders the next id is `ORD-1007`. `createdAt` is the mock server time at checkout. The client only sends an idempotency key. The same key returns the same order, including after a refresh, because paid orders are stored under that key in `localStorage` (`smart-canteen:orders:v2`).

## D5. Questions the orders cannot answer

Orders have no customer field. A question about a customer, including “best customer”, never calls Gemini. The reply is the fixed sentence in `CANNOT_ANSWER_MESSAGE`. The model is also given `cannotAnswerFromOrders`. If the first Gemini turn returns prose and no tool call, that prose is discarded and the same fixed sentence is shown, so a name cannot be invented on the first turn. After a real tool result, the model may phrase only that JSON. A tool result with `supported: false` is shown as-is and is not sent back for a second phrase.

## D6. Shape of orders.json

Download writes the public file: `schemaVersion`, `currency: "BDT"`, `moneyUnit: "poisha"`, and each order’s `coupon` (`codeEntered`, `applied`, `rejectReason`), `lines` (`qty`, `options`), and totals in poisha. The in-memory `Order` also keeps the cart items and the full price breakdown so the app can render them. Those internal fields are not part of the downloaded file.

## C1. VAT rounding

Money is integer poisha. A percentage is `round(amount * percent / 100)` with half-up, implemented as integer division: add half the divisor before dividing. For the TC-06 discounted subtotal, `150950 * 5 / 100 = 7547.5`, which rounds to 7548 poisha. Payable is then half-up to a whole BDT (the next 100 poisha). Floats are not used for VAT or the payable step.

## C2. Assistant tools

The model is `gemini-3.5-flash-lite` on Interactions API `v1beta` through `@google/genai`. `@google/genai` 3 defaults to `/v1/interactions`. `gemini-2.5-flash` returns 404 for new keys. `gemini-3.8-flash` is the suggested replacement, but it was returning 503 under demand, so the assistant uses the lite model that answers on this key. Every number comes from a local tool over the orders already loaded in the browser: `getOrderCount`, `getTotalRevenue`, `getBestSellingOption`, `getPaymentMethodStats`, `getAverageOrderValue`, `getCouponRedemptionCount`, `getOrdersOnDate`, and `cannotAnswerFromOrders`. Quota and auth failures are not retried. A missing key, HTTP 429, an invalid key, and a network failure each have their own message. The key is read from `VITE_GEMINI_API_KEY` in `.env.local`.
