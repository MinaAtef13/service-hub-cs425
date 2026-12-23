# API of the marketplace

All addresses start with `/api` at the gateway, for example `http://localhost:3000/api/shop/public/catalogue`.

- **Token:** send `Authorization: Bearer <token>` from `POST /auth/login`. Routes with `public` in the path need no token.
- **Roles:** `member` (customer), `content_manager`, `admin`. The role is read from the account, not from the request.
- **Money:** whole cents. `CURRENCY` sets the currency.
- **Lists with pages:** `?page=1&limit=20` returns `{ items, total, page, pages }`.
- **Errors:** `{ statusCode, message, error }`. `400` invalid data, `401` no valid token, `402` payment refused, `403` not allowed, `404` not found, `409` conflict with the current state, `429` too many requests, `504` payment provider did not answer.

## Accounts (`auth`)

| Method and path | Role | What it does |
|---|---|---|
| `POST /auth/signup` | public | `{ name, email, password, captchaId, captchaAnswer }`. Returns a token |
| `POST /auth/login` | public | `{ email, password }`, after 3 failures also a CAPTCHA. `403` when the account is suspended |
| `GET /auth/profile`, `PATCH /auth/profile` | user | `{ name, phone, bio, avatar, theme }`. Also shows `role`, `status`, `createdAt` |
| `GET /auth/admin/users?q=&role=&status=&page=` | admin | Users, without password data |
| `PATCH /auth/admin/users/:id` | admin | `{ role?, status? }`, status is `active` or `suspended`. Ends the sessions of that user. The own account is refused |
| `GET /auth/admin/stats` | admin | Numbers of users |

## Catalogue (`shop`)

| Method and path | Role | What it does |
|---|---|---|
| `GET /shop/public/catalogue` | public | Filters: `q`, `category`, `type` (`service`, `product`), `minPrice`, `maxPrice`, `minRating` (1 to 5), `inStock=true`, `onSale=true`, `featured=true`. `sort`: `name`, `price_asc`, `price_desc`, `rating`, `newest`, `bestselling`. Pages of up to 100 |
| `GET /shop/public/products` | public | Older list without pages. Sort orders: `name`, `price_asc`, `price_desc`, `rating` |
| `GET /shop/public/products/:id` | public | One listing with `related` listings |
| `GET /shop/public/products/:id/image` | public | The picture |
| `GET /shop/public/categories` | public | Categories with the number of published listings |
| `GET /shop/public/highlights` | public | Groups of the home page |
| `GET /shop/admin/products?q=&status=&category=&type=&page=` | admin | All listings, also drafts and archived ones |
| `POST /shop/admin/products` | admin | `{ name, description, category, type, price, originalPrice?, stock, available?, featured?, status?, image? }`. Without `status` it is a draft. A product needs `stock`; for a service `null` means no limit |
| `PATCH /shop/admin/products/:id` | admin | Same fields, all optional. `status`: `published`, `draft`, `archived` |
| `DELETE /shop/admin/products/:id` | admin | `409` when it was ordered before: archive it instead |
| `POST /shop/admin/categories`, `PATCH`, `DELETE /shop/admin/categories/:id` | admin | `{ name, description? }`. A used category cannot be deleted |

## Cart and orders (`shop`)

| Method and path | Role | What it does |
|---|---|---|
| `GET /shop/cart` | user | `lines`, `unavailable`, `subtotal`, `discount`, `tax`, `deliveryFee`, `total`, `needsDelivery` |
| `POST /shop/cart/items`, `PATCH`, `DELETE /shop/cart/items/:id` | user | `{ productId, quantity }`, quantity 1 to 20 |
| `POST /shop/cart/coupon`, `DELETE /shop/cart/coupon` | user | `{ code }` |
| `POST /shop/orders` | user | `{ method, card? or paypalEmail?, customer? }`. `customer` is `{ name, phone, address, notes? }` and is needed for products. The header `Idempotency-Key` makes sure that sending it twice creates one order |
| `GET /shop/orders`, `GET /shop/orders/:id` | user | Own orders. `status` is the payment, `orderStatus` is the order |
| `POST /shop/orders/:id/cancel` | user | Only `pending` and `confirmed` orders. A paid order is refunded |
| `POST /shop/orders/:id/refund` | user | `{ reason }` |
| `POST /shop/orders/:id/verify-payment` | user | Asks the payment provider about a pending payment |
| `GET /shop/payments` | user | Own payments |
| `GET /shop/admin/orders?q=&orderStatus=&page=` | admin | All orders |
| `PATCH /shop/admin/orders/:id` | admin | `{ orderStatus }`: `confirmed` to `processing` to `completed`, or `cancelled` |
| `GET /shop/admin/payments?status=&page=` | admin | All payments |
| `GET /shop/admin/stats` | admin | Numbers of the dashboard |

### Test payments

No real money moves. Any future date and any CVC work.

| Card | PayPal address starts with | Result |
|---|---|---|
| 4242 4242 4242 4242, 5555 5555 5555 4444 | anything else | paid |
| 4000 0000 0000 0002 | `declined` | declined, `402` |
| 4000 0000 0000 9995 | | not enough money, `402` |
| 4000 0000 0000 3220 | `pending` | pending until it is checked |
| 4000 0000 0000 5126 | `cancelled` | cancelled, `402` |
| 4000 0000 0000 0119 | `timeout` | no answer, `504` |

## Reviews, comments and likes (`shop`)

| Method and path | Role | What it does |
|---|---|---|
| `GET /shop/public/products/:id/reviews`, `/comments` | public | Visible texts. Authors are shortened |
| `POST /shop/products/:id/reviews` | buyer | `{ rating, title?, body }`, once for each listing |
| `PATCH`, `DELETE /shop/reviews/:id` | author | Changes or deletes the own review |
| `POST /shop/products/:id/comments`; `PATCH`, `DELETE /shop/comments/:id` | user; author | `{ body }` |
| `POST /shop/products/:id/like` | user | Likes, or takes the like back |
| `GET /shop/products/:id/mine`, `GET /shop/activity` | user | Own like, review and comments |
| `POST /shop/reports` | user | `{ kind: "review" or "comment", targetId, reason }` |
| `GET /shop/admin/reviews`, `/comments?reported=true` | staff | Texts with their reports |
| `PATCH /shop/admin/reviews/:id`, `/comments/:id` | staff | `{ status: "visible" or "hidden" }` |

## Content and community (`social`)

| Method and path | Role | What it does |
|---|---|---|
| `GET /social/public/content?kind=&featured=&q=&page=` | public | Published pages. `kind`: `announcement`, `article`, `promotion` |
| `GET /social/public/content/:slug` | public | One published page |
| `GET /social/admin/content`, `/:id` | staff | All pages with their history |
| `POST /social/admin/content`; `PATCH`, `DELETE /:id` | staff | `{ kind, title, summary, body, category?, featured?, image? }` |
| `POST /social/admin/content/:id/publish` | staff | `{ notify? }`: `true` also notifies every user |
| `POST /social/admin/content/:id/unpublish` | staff | Back to a draft |
| `POST /social/posts/:id/report` | user | `{ reason }` |
| `GET /social/admin/posts`, `PATCH /social/admin/posts/:id` | staff | Reported posts; `{ hidden }` |

## Notifications

| Method and path | Role | What it does |
|---|---|---|
| `GET /notifications?unread=true` | user | Own notifications and announcements |
| `GET /notifications/unread-count` | user | `{ unread }` |
| `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | user | Marks as read, only for this user |
| `POST /notifications/broadcast` | staff | `{ message, link? }` for every user |

## Requests per minute

The gateway allows 600 requests per minute and address, and 30 for login, sign-up, CAPTCHA and password routes (`RATE_LIMIT_ALL`, `RATE_LIMIT_AUTH`).
