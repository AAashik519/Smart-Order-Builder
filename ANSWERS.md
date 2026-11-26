# Answers

Figures below are what `npm run answers` locks in `src/answers/answers.test.ts`. Money is poisha unless a line says BDT. 1 BDT = 100 poisha.

## Q1

Item C can be reserved **2** times. Cheese is the limiter: the line uses 2 cheese and the kitchen has 4, so `floor(4 / 2) = 2`. The cart line cap of 3 does not bind.

## Q2

Cheapest valid single plate at 12:00, no coupon, extras left off (an extra never lowers the price): **Toast, Fried Egg ×2, Tofu**. No sauce.

That plate’s priced subtotal is **36000** poisha (base 25000 + fried 3000×2 + tofu 5000). P1 and P2 do not apply. No cart promo applies at noon. VAT is 1800. Payable is **37800** poisha (378 BDT).

The search compares that priced subtotal and, on a tie, keeps the plate with fewer option units.

## Q3

Item A is Toast, Scrambled ×2, Sausage, Ketchup. One unit is 38000 poisha, so three units have subtotal **114000**.

Assumption: the customer typed `MORNING15`. Without a typed coupon, 10:30 and 11:30 are the same cart, because 114000 is under the 120000 C1 threshold, so the fixed 100 BDT discount never starts.

**10:30** (`2026-11-25T10:30:00+06:00`), coupon applies (strictly before 11:00 Asia/Dhaka):

1. 15% of 114000 is 17100, capped at 15000.
2. Discounted subtotal = 114000 − 15000 = 99000.
3. VAT = half-up 5% of 99000 = 4950.
4. 99000 + 4950 = 103950 poisha = 1039.50 BDT, which half-up rounds to 1040 BDT.
5. Payable = **104000** poisha.

**11:30**, the same code is entered and rejected:

1. C2 does not apply. C1 does not apply either.
2. Discount = 0. VAT = half-up 5% of 114000 = 5700.
3. Payable = **119700** poisha.

## Q4

After TC-10 (item B edited to Omelette ×1 and Fried ×3, item C still ×2), priced at 11:30 with `MORNING15` typed. The coupon is rejected. C1 wins. Payable = **160000** poisha.

## Q5

Seed orders priced at each `createdAt`:

| Order | Payable (poisha) | Coupon entered | Applied |
| --- | ---: | --- | --- |
| ORD-1001 | 33900 | MORNING15 | yes |
| ORD-1002 | 71300 | none | no |
| ORD-1003 | 127100 | MORNING15 | yes |
| ORD-1004 | 57800 | none | no |
| ORD-1005 | 86600 | MORNING15 | yes |
| ORD-1006 | 122800 | MORNING15 | no |

ORD-1006 is 13:10, so MORNING15 is rejected. Its subtotal is also under 1200 BDT, so C1 does not apply either.

Revenue = 33900 + 71300 + 127100 + 57800 + 86600 + 122800 = **499500** poisha = **4995 BDT**.

## Q6

Best seller by units (line quantity × option quantity) is **fried**, **10** units.

## Q7

Payment revenue in poisha: card **214500**, bKash **157900**, cash **127100**. The largest is **card**.

## Q8

`couponApplied === true` on **3** orders: ORD-1001, ORD-1003, and ORD-1005. ORD-1006 stored the code but did not apply it, so it is not counted.

Re-check with:

```bash
npm run answers
```
