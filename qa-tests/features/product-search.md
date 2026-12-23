# Product Search

Finds products by keyword, category and price, and sorts them.

- Pages: /shop
- API: GET /shop/public/products
- Tested: Keyword, category, price, sorting, empty result
- Not tested: Sorting by rating is not tested, because ratings change with reviews

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Keyword | At most 100 characters; searches name and description | 1, 100, 101 |
| Category | At most 50 characters | 50, 51 |
| Minimum price | Whole cents, 0 or more | -1, 0, 7550, 7551 |
| Maximum price | Whole cents, 0 or more | 998, 999 |
| Price range | Both limits belong to the range | 1500, 1850 |
| Sort order | name, price_asc, price_desc or rating | - |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-EPB-01 | BVA: Keyword length - at the minimum: 1 | 200, the 3 products with a k in name or description | PASS |
| S3-EPB-02 | BVA: Category length - at the maximum: 50 | 200, no products | PASS |
| S3-EPB-03 | BVA: Category length - just above the maximum: 51 | 400, at most 50 characters | PASS |
| S3-EPB-04 | BVA: Maximum price - at the cheapest price: 999 cents | 200, only the mug | PASS |
| S3-EPB-05 | BVA: Maximum price - just below the cheapest price: 998 cents | 200, no products | PASS |
| S3-EPB-06 | BVA: Minimum price - at the highest price: 7550 cents | 200, only the keyboard | PASS |
| S3-EPB-07 | BVA: Minimum price - just above the highest price: 7551 cents | 200, no products | PASS |
| S3-EPB-08 | EP: Maximum price type - invalid: part of a cent | 400, must be an integer | PASS |
| S3-EPB-09 | EP: Maximum price type - invalid: text | 400, must be an integer | PASS |
| S3-EPB-10 | EP: Price range - minimum above maximum | 200, no products | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-KAT-01 | Sort by price from high to low | 8 products from Mechanical Keyboard to Limited Edition Mug | PASS |
| S3-KAT-02 | Negative maximum price is blocked | Browser blocks the form at Max price | PASS |
| S3-KAT-03 | Maximum price with 3 decimals is blocked | Browser blocks the form at Max price | PASS |
| S3-KAT-04 | Category merch shows only the mug | Only Limited Edition Mug | PASS |
| S3-KAT-05 | Search pattern characters are searched as plain text | "No products match your search." | PASS |
| S3-KAT-06 | Spaces around the keyword are ignored | Only Meeting Webcam | PASS |
| S3-KAT-07 | Keyword is also found in the description | Only Meeting Webcam | PASS |
| S3-KAT-08 | Maximum price 0 shows no products | "No products match your search." | PASS |
| S3-KAT-09 | Enter key starts the search | Only Scrum Handbook | PASS |
| S3-KAT-10 | Product card shows category, price and description | Shows hardware, $24.99 and the description | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-SEL-01 | Visitor sees the whole catalogue without logging in | All 8 products are shown | PASS |
| S3-SEL-02 | Keyword in capital letters finds the product | Only Mechanical Keyboard | PASS |
| S3-SEL-03 | Part of a word finds every matching product | Scrum Handbook and Software Testing Handbook | PASS |
| S3-SEL-04 | Keyword and category are combined | Only Software Testing Handbook | PASS |
| S3-SEL-05 | Maximum price equal to a price includes the product | Wireless Mouse is found | PASS |
| S3-SEL-06 | Maximum price one cent below a price leaves the product out | No product is found | PASS |
| S3-SEL-07 | Sort by price from low to high | 8 products from Limited Edition Mug to Mechanical Keyboard | PASS |
| S3-SEL-08 | Search without a match shows a message | "No products match your search." | PASS |
| S3-SEL-09 | Search field stops at 100 characters | The field keeps 100 characters | PASS |
| S3-SEL-10 | Clearing the keyword brings the catalogue back | Only Meeting Webcam, then all 8 products | PASS |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S3-API-01 | Search without filters returns the whole catalogue by name | 200 and 8 products in order of name | PASS |
| S3-API-02 | Keyword returns only matching products | 200 and only Meeting Webcam | PASS |
| S3-API-03 | Category filter returns only that category | 200 and the 2 books | PASS |
| S3-API-04 | Price range includes both of its limits | 200 and the prices 1500 and 1850 | PASS |
| S3-API-05 | Range one cent inside both prices returns nothing | 200 and an empty list | PASS |
| S3-API-06 | Keyword of 100 characters is accepted (at the maximum) | 200 and an empty list | PASS |
| S3-API-07 | Keyword of 101 characters is refused (just above the maximum) | 400 "q must be shorter than or equal to 100 characters" | PASS |
| S3-API-08 | Minimum price of -1 is refused (just below 0) | 400 "minPrice must not be less than 0" | PASS |
| S3-API-09 | Minimum price of 0 is accepted (at the minimum) | 200, 8 products, Mechanical Keyboard first | PASS |
| S3-API-10 | Unknown sort order is refused | 400 "sort must be one of the following values" | PASS |
