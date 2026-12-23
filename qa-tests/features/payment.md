# Payment

Pays an order with a sandbox card and refunds it.

- Pages: /cart (payment form), /orders (receipt and refund)
- API: POST /shop/orders, GET /shop/orders, GET /shop/orders/:id, POST /shop/orders/:id/refund
- Tested: Card data rules, sandbox cards, receipt, refund
- Not tested: The payment provider is a sandbox: no real money moves

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Payment method | card or paypal | - |
| Card number | 13 to 19 digits, spaces allowed; only sandbox cards are paid | 12, 13, 14, 19, 20 |
| Expiry month | Whole number from 1 to 12 | 0, 1, 2, 12, 13 |
| Expiry year | Whole number from 2000 to 2100, not in the past | 1999, 2000, 2100, 2101 |
| CVC | 3 or 4 digits | 2, 3, 4, 5 |
| Refund reason | 1 to 300 characters | 0, 1, 300, 301 |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-EPB-11 | BVA: Expiry year - at the maximum: 2100 | 201, order paid | PASS |
| S1-EPB-12 | BVA: Expiry year - just above the maximum: 2101 | 400, not greater than 2100 | PASS |
| S1-EPB-13 | BVA: CVC length - at the maximum: 4 | 201, order paid | PASS |
| S1-EPB-14 | BVA: Expiry month - just above the minimum: 2 | 201, order paid | PASS |
| S1-EPB-15 | BVA: Refund reason length - at the minimum: 1 | 200, order refunded | PASS |
| S1-EPB-16 | BVA: Refund reason length - just above the maximum: 301 | 400, at most 300 characters | PASS |
| S1-EPB-17 | EP: Payment method - invalid: not offered | 400, method not accepted | PASS |
| S1-EPB-18 | EP: Expiry month type - invalid: decimal number | 400, must be an integer | PASS |
| S1-EPB-19 | BVA: Card number length - just above the minimum: 14 | 402, format accepted but no sandbox card | PASS |
| S1-EPB-20 | BVA: Expiry year - at the minimum: 2000 | 402, format accepted but card expired | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-KAT-11 | Visa sandbox card pays the order | Order status "paid", receipt total $33.06 | PASS |
| S1-KAT-12 | Mastercard sandbox card pays the order | Receipt shows "card ending 4444" | PASS |
| S1-KAT-13 | Card without enough money is refused | "Payment failed: Your card has insufficient funds" | PASS |
| S1-KAT-14 | Declined card is refused | "Payment failed: Your card was declined" | PASS |
| S1-KAT-15 | Card that is not a sandbox card is refused | "Payment failed: Only sandbox test cards are accepted" | PASS |
| S1-KAT-16 | Payment without a card number is blocked | Browser blocks the form at the Card number field | PASS |
| S1-KAT-17 | Expiry month 13 is refused | "expMonth must not be greater than 12" | PASS |
| S1-KAT-18 | CVC of 2 digits is refused | "CVC must be 3 or 4 digits" | PASS |
| S1-KAT-19 | Card number with letters is refused | "card number must be 13 to 19 digits" | PASS |
| S1-KAT-20 | Second card works after a declined card | "Payment failed:" for the first card, then order status "paid" | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-SEL-11 | Expiry month 0 is refused (just below the minimum) | "expMonth must not be less than 1" | PASS |
| S1-SEL-12 | Expiry month 1 is accepted (at the minimum) | Order status "paid" | PASS |
| S1-SEL-13 | Card that expired last month is refused | "Payment failed: Your card has expired" | PASS |
| S1-SEL-14 | Card that expires this month is accepted | Order status "paid" | PASS |
| S1-SEL-15 | Card number of 20 digits is refused (just above the maximum) | "card number must be 13 to 19 digits" | PASS |
| S1-SEL-16 | Card number written with spaces is accepted | Receipt shows "card ending 4242" | PASS |
| S1-SEL-17 | CVC of 5 digits is refused (just above the maximum) | "CVC must be 3 or 4 digits" | PASS |
| S1-SEL-18 | Paid order can be refunded from the receipt | "Your order was refunded." and status "refunded" | PASS |
| S1-SEL-19 | Refund reason stops at 300 characters | The field keeps 300 characters and the refund works | PASS |
| S1-SEL-20 | Refund without a reason is blocked | Browser blocks the form; status stays "paid" | PASS |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-API-11 | Valid sandbox card pays the order | 201, status "paid", total 3306 cents, receipt number SH-... | PASS |
| S1-API-12 | Paid order appears in the order list of the user | 200 and only the order of this user | PASS |
| S1-API-13 | Order shows only the last 4 digits of the card | 200, "card ending 4242", full card number nowhere in the answer | PASS |
| S1-API-14 | Card number of 12 digits is refused (just below the minimum of 13) | 400 "card number must be 13 to 19 digits" | PASS |
| S1-API-15 | Card number of 13 digits has a valid format but is no sandbox card (at the minimum) | 402 "Only sandbox test cards are accepted" (the format is valid) | PASS |
| S1-API-16 | Card number of 19 digits has a valid format but is no sandbox card (at the maximum) | 402 "Only sandbox test cards are accepted" (the format is valid) | PASS |
| S1-API-17 | Expiry year 1999 is refused (just below the minimum of 2000) | 400 "expYear must not be less than 2000" | PASS |
| S1-API-18 | Paid order can be refunded | 200, status "refunded" and the reason | PASS |
| S1-API-19 | Second refund of the same order is refused | 409 "status: refunded" | PASS |
| S1-API-20 | Payment without a token is unauthorized | 401 "Bearer token required" | PASS |
