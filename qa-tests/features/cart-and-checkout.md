# Cart and Checkout

Holds products, coupons and totals, and checks out with PayPal.

- Pages: /shop (Add to cart), /cart
- API: GET /shop/cart, POST /shop/cart/items, PATCH and DELETE /shop/cart/items/:productId, POST and DELETE /shop/cart/coupon, DELETE /shop/cart, POST /shop/orders
- Tested: Quantity, stock, totals, coupons, PayPal
- Not tested: Card payment belongs to the Payment module

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Quantity | Whole number from 1 to 20 | 0, 1, 2, 19, 20, 21 |
| Quantity against stock | Not more than the stock | 1, 2 |
| Coupon code | 1 to 30 characters, must exist, not expired | 0, 30, 31 |
| Order value for WELCOME5 | At least $20.00 | $18.50, $24.99 |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-EPB-11 | BVA: Quantity - just above the minimum: 2 | 201, quantity 2 | PASS |
| S3-EPB-12 | BVA: Quantity - just below the maximum: 19 | 201, quantity 19 | PASS |
| S3-EPB-13 | EP: Quantity type - invalid: decimal number | 400, must be an integer | PASS |
| S3-EPB-14 | EP: Quantity type - invalid: missing | 400, must be an integer | PASS |
| S3-EPB-15 | BVA: Quantity against stock - at the stock: 1 of 1 | 201, in the cart | PASS |
| S3-EPB-16 | BVA: Quantity against stock - just above the stock: 2 of 1 | 409, only 1 left | PASS |
| S3-EPB-17 | BVA: Coupon code length - at the maximum: 30 | 400, format accepted but code unknown | PASS |
| S3-EPB-18 | BVA: Coupon code length - just above the maximum: 31 | 400, at most 30 characters | PASS |
| S3-EPB-19 | BVA: Order value for WELCOME5 - cheapest product above the $20.00 minimum: $24.99 | 200, $5.00 discount | PASS |
| S3-EPB-20 | BVA: Coupon code length - empty: 0 | 400, code refused | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-KAT-11 | Empty cart removes every product | "Your cart is empty." | PASS |
| S3-KAT-12 | Subtotal adds up two products | 2 lines, subtotal $78.00, total $88.92 | PASS |
| S3-KAT-13 | Same product added twice becomes one line | One line, subtotal $98.00 | PASS |
| S3-KAT-14 | Unknown coupon is refused | "This coupon code does not exist" | PASS |
| S3-KAT-15 | Removed coupon brings the full price back | Total $50.27, then $55.86 | PASS |
| S3-KAT-16 | Coupon in small letters is accepted | Discount -$5.00 | PASS |
| S3-KAT-17 | Cart is kept after logging out and in again | The cart still holds Pro Plan | PASS |
| S3-KAT-18 | Visitor must log in to use the cart | "Log in first to use the cart." | PASS |
| S3-KAT-19 | Choosing PayPal replaces the card fields | PayPal email field appears, card fields disappear | PASS |
| S3-KAT-20 | PayPal email without a domain is blocked | Browser blocks the form at the PayPal email | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-SEL-11 | Product is added from the shop page | Message that Pro Plan was added; the cart holds 1 | PASS |
| S3-SEL-12 | Plus button raises the quantity and the total | Subtotal $98.00, total $111.72 | PASS |
| S3-SEL-13 | Minus button at quantity 1 removes the product | "Your cart is empty." | PASS |
| S3-SEL-14 | Remove takes out only the chosen product | Only Team Plan is left | PASS |
| S3-SEL-15 | SAVE10 takes 10 percent off before tax | Discount -$4.90, tax $6.17, total $50.27 | PASS |
| S3-SEL-16 | Expired coupon is refused | "This coupon has expired"; total stays $55.86 | PASS |
| S3-SEL-17 | WELCOME5 below its minimum order of $20.00 is refused | "This coupon needs an order of at least $20.00" | PASS |
| S3-SEL-18 | Plus button at quantity 20 is refused | "quantity must not be greater than 20"; subtotal stays $980.00 | PASS |
| S3-SEL-19 | PayPal checkout shows the receipt and empties the cart | Receipt total $55.86, then an empty cart | PASS |
| S3-SEL-20 | Refused PayPal payment keeps the cart | "Payment failed:"; subtotal is still $98.00 after a reload | PASS |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-API-11 | Add a product to the cart | 201, one line, quantity 2, line total 9800 | PASS |
| S3-API-12 | Cart totals add 14 percent tax | 200, subtotal 4900, tax 686, total 5586 | PASS |
| S3-API-13 | Quantity of 1 is accepted (at the minimum) | 200 and quantity 1 | PASS |
| S3-API-14 | Quantity of 20 is accepted (at the maximum) | 200 and quantity 20 | PASS |
| S3-API-15 | Quantity of 21 is refused (just above the maximum) | 400 "quantity must not be greater than 20" | PASS |
| S3-API-16 | Quantity of 0 is refused (just below the minimum) | 400 "quantity must not be less than 1" | PASS |
| S3-API-17 | Remove a product with DELETE | 200, no lines, total 0 | PASS |
| S3-API-18 | Unknown product returns 404 | 404 "Product not found" | PASS |
| S3-API-19 | Checkout with an empty cart is refused | 400 "Your cart is empty" | PASS |
| S3-API-20 | Adding 6 to 15 of the same product passes the limit of 20 and is refused | 400 "At most 20 of one product"; quantity stays 15 | PASS |
