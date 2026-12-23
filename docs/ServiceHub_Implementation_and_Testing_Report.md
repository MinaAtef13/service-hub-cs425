# ServiceHub: implementation and testing report

Date: 2026-12-24. Branch: `main`.

## Result

ServiceHub is now a marketplace for services and products together with its team tools. Every feature below works through the website, the API and the database on a local computer. **384 of 384 automatic checks passed.**

**The live website works too:** https://service-hub-cs425-one.vercel.app. On 2026-12-24 a customer journey ran there through the API: login, search, details, cart, a declined card, a paid order, the notification, cancelling the order with the stock returned, news and community. Administrator pages were not tested live, because no demo accounts exist there yet.

## What was already there

Sign-up, login, CAPTCHA, profile, documents, chat, tasks, projects, meetings, polls, time tracking, community and basic notifications. The shop had 8 products, search, cart, coupons, card and PayPal test payments, refunds and reviews.

## What was added

- **Roles:** customer, content manager and administrator. Accounts can be suspended.
- **Catalogue:** services and products, categories, drafts, archive, discounts, pictures, details page, related listings.
- **Search:** more filters, two more sort orders, pages and suggestions.
- **Cart and checkout:** quantity by hand, price changes, unavailable items, delivery details, protection against double orders.
- **Orders:** pending, confirmed, processing, completed, cancelled, failed. Customers can cancel; administrators move orders forward.
- **Payments:** a record for every payment, and test cards for every result. No real money moves.
- **Content:** announcements, guides and offers with preview, pictures and history.
- **Reviews, comments, likes, sharing, reports and moderation.**
- **Notifications:** for accounts, orders, payments and announcements, with one button to read all.
- **Administration:** dashboard and pages for users, listings, categories, orders, payments, content and moderation.
- **Request limits** at the gateway.

## Defects that were fixed

| Defect | Problem | Solution |
|---|---|---|
| DEF-001 | Documents page showed the raw server answer | Shows only the message |
| DEF-002, DEF-003, DEF-004 | A title or name of only spaces gave error 500 | Spaces are removed before the check, so the answer is 400 |
| DEF-005 | A phone number with only 4 digits was accepted | Only digits are counted |
| DEF-006 | The Back button showed the private cart after logging out | The page is loaded again when the user changed |
| Found in this work | A plain `npm run build` made a local website that looked for the API at the wrong address | The start script builds with the right address and refuses a wrong build |
| Found in this work | A new listing without a status was public at once | It is saved as a draft |
| Found on the live website | Several instances added the first data at the same moment, so listings appeared twice | A lock lets one instance do the setup |
| Found on the live website | Vercel lost the type of a database field, so the community and news could not start | The type is written down |

## Database changes

MongoDB has no schema files, so the changes are made by the services.

- **New collections:** `categories`, `payments`, `listing_comments`, `reports` (shop), `content` (social).
- **New fields:** `products` (type, status, available, featured, originalPrice, image, rating, reviewCount, sold, likes), `orders` (orderStatus, customer, deliveryFee, currency, idempotencyKey), `users` (role, status, theme, lastLoginAt), `reviews` (title, status), `posts` (reports, hidden), `notifications` (readBy).
- **Migration:** runs when a service starts, changes only records that miss the new fields, and removes nothing (`apps/shop/src/migrations.ts`, `apps/auth/src/auth.service.ts`). It was tested with a copy of 179 old orders: every order got a state and a payment record, the sums stayed the same, and a second start changed nothing.
- **Going back:** start the older version again. It ignores the new fields.
- **Several steps in one operation:** the local database has no transactions. Orders use conditions inside single updates and put stock and cart back when a step fails.

## Tests

| Test set | Passed | Failed | Total |
|---|---|---|---|
| Marketplace, API (PLT-API) | 100 | 0 | 100 |
| Marketplace, browser (PLT-SEL) | 12 | 0 | 12 |
| CS442 cases, API and EP/BVA | 160 | 0 | 160 |
| CS442 cases, Selenium | 80 | 0 | 80 |
| Security, API | 28 | 0 | 28 |
| Security, browser | 4 | 0 | 4 |

No check failed.

The CS442 cases ran unchanged against the new version, so they also show that the old features still work.

**Load:** 20 users for 40 seconds with JMeter on a local computer: 682 requests, no errors, 14 ms on average, slowest answer 124 ms.

**Not tested again:** the 80 Katalon cases, other browsers than Chrome, emails, and tasks, projects, meetings, polls and time tracking beyond a health check.

## Security

- Passwords are saved as scrypt hashes. The role comes from the account in the database, and every service checks it again.
- Prices, totals, stock and payment states always come from the server.
- Card numbers and CVCs are never saved.
- Search text is used as plain text. Page text is shown as text and never runs as code.
- Pictures are checked by their first bytes and may have up to 1 MB.
- CSRF: the API accepts only a token in the `Authorization` header, which other websites cannot send.
- There are no payment webhooks, because no real provider is connected.

## Known limits

- Changing the email address of an account is not possible, because orders and carts belong to the address.
- The demo login of the course project still accepts any unknown email with the demo password. Such a user is always a customer. `DEMO_LOGIN=false` switches it off.
- A service that is called directly, without the gateway, accepts an old token until it expires (1 hour).
- Request limits are counted for each server instance.
- The token is kept in the storage of the browser.

## Run it on a computer

Needs Node.js 20.11 or later and MongoDB on 127.0.0.1:27017.

```
npm ci
node qa-tests/start-servicehub.mjs --build --demo
```

Open http://localhost:3004. Later starts do not need `--build`. `Ctrl+C` stops everything.

| Task | Command |
|---|---|
| Settings | Copy `.env.example` to `.env`. The start script above does not need it |
| Migrations | Nothing to do: they run at every start |
| Add the sample data to the databases in `.env` | `npm run build`, then `npm run seed`. Safe to run again |
| Tests | See `qa-tests/README.md` |

### Demo accounts (local only)

Password of all accounts: `ServiceHub2026`, or the value of `SEED_PASSWORD`.

| Email | Role |
|---|---|
| admin.demo@example.com | Administrator |
| editor.demo@example.com | Content manager |
| sara.hassan@example.com, omar.adel@example.com, lina.farouk@example.com, karim.nabil@example.com, nour.samir@example.com | Customers |

## Live website

- Every push to `main` updates it.
- `shop` and `social` run inside the function of `webhooks` (`apps/webhooks-and-shop`), because the free Vercel plan allows 12 functions and all are used. They start with their first request, which takes a few seconds after a quiet time.
- Their databases `servicehub_shop` and `servicehub_social` are on the team's cluster. The databases `shop` and, if it exists, `social` come from the first attempt on 2026-12-24 and are not used.
- **Demo accounts:** set `SEED_DEMO=true` and a private `SEED_PASSWORD` in the Vercel project and redeploy. Never use the local password there: it is public. Without this there is no administrator on the live website.

## Screenshots

In [screenshots/platform](screenshots/platform).

| Page | File |
|---|---|
| Home | [01-home.png](screenshots/platform/01-home.png) |
| Shop | [02-shop.png](screenshots/platform/02-shop.png) |
| Details | [03-details.png](screenshots/platform/03-details.png) |
| Cart and checkout | [04-cart.png](screenshots/platform/04-cart.png) |
| Order | [05-orders.png](screenshots/platform/05-orders.png) |
| Dashboard | [09-admin-dashboard.png](screenshots/platform/09-admin-dashboard.png) |
| Content | [14-admin-content.png](screenshots/platform/14-admin-content.png) |

More: the API is described in [PLATFORM_API.md](PLATFORM_API.md), and every feature with its state in [ServiceHub_Feature_Inventory.xlsx](ServiceHub_Feature_Inventory.xlsx).
