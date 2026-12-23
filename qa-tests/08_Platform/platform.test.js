// API tests of the marketplace features. Start the application with sample data first:
//   node qa-tests/start-servicehub.mjs --build --demo
// Then, in 06_API_Testing/Jest:  npm run test:platform
const { getJson, sendJson, login, demoUser, registeredUser, messageOf, uniqueEmail } = require("../06_API_Testing/Jest/helpers");

const PASSWORD = process.env.SEED_PASSWORD || "ServiceHub2026";
const LIMITED_GATEWAY = process.env.LIMITED_GATEWAY_URL || "http://localhost:3100/api"; // a second gateway with 5 logins per minute
const CARD = (number) => ({ method: "card", card: { number, expMonth: 12, expYear: 2030, cvc: "123" } });
const CUSTOMER = { name: "Test Customer", phone: "+20 100 000 0000", address: "12 Example Street, Cairo" };
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const unique = (text) => `${text} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const names = (items) => items.map((item) => item.name);

let admin, editor;
const signIn = async (email) => (await login(email, PASSWORD)).data.accessToken;
beforeAll(async () => {
  [admin, editor] = await Promise.all([signIn("admin.demo@example.com"), signIn("editor.demo@example.com")]);
  if (!admin || !editor) throw new Error("The demo accounts are missing. Start the application with --demo.");
});

const catalogue = async (query) => (await getJson(`/shop/public/catalogue?${query}`)).data;
const listingByName = async (name) => (await catalogue(`limit=100&q=${encodeURIComponent(name)}`)).items.find((item) => item.name === name);
async function newListing(changes = {}) {
  const { response, data } = await sendJson("/shop/admin/products", "POST", {
    name: unique("Listing"), description: "Made by a test", category: "Electronics", type: "product", price: 1000, stock: 5, status: "published", ...changes,
  }, admin);
  if (response.status !== 201) throw new Error(`${response.status} ${JSON.stringify(data)}`);
  return data;
}
const add = (token, productId, quantity = 1) => sendJson("/shop/cart/items", "POST", { productId, quantity }, token);
const setListing = (id, changes) => sendJson(`/shop/admin/products/${id}`, "PATCH", changes, admin);
const stockOf = async (id) => (await getJson(`/shop/public/products/${id}`)).data.stock;
/** A new user who bought this listing. */
async function buyer(listing, card = "4242424242424242") {
  const user = await demoUser("buyer");
  await add(user.token, listing._id);
  const { response, data: order } = await sendJson("/shop/orders", "POST", { ...CARD(card), customer: CUSTOMER }, user.token);
  return { ...user, response, order };
}

describe("Accounts and roles", () => {
  test("PLT-API-01 - Customer cannot open any administration route", async () => {
    const { token } = await demoUser("customer");
    const routes = ["/auth/admin/users", "/auth/admin/stats", "/shop/admin/stats", "/shop/admin/products", "/shop/admin/orders", "/shop/admin/payments", "/shop/admin/reviews", "/social/admin/content", "/social/admin/posts", "/social/admin/stats"];
    const answers = await Promise.all(routes.map(async (route) => [route, (await getJson(route, token)).response.status]));
    expect(answers).toEqual(routes.map((route) => [route, 403]));
  });
  test("PLT-API-02 - Visitor without a token cannot open administration routes", async () => {
    for (const route of ["/auth/admin/users", "/shop/admin/stats", "/social/admin/content"]) expect((await getJson(route)).response.status).toBe(401);
  });
  test("PLT-API-03 - Content manager manages content but not orders or users", async () => {
    expect((await getJson("/social/admin/content", editor)).response.status).toBe(200);
    expect((await getJson("/shop/admin/orders", editor)).response.status).toBe(403);
    expect((await getJson("/auth/admin/users", editor)).response.status).toBe(403);
  });
  test("PLT-API-04 - New role works after the next login and ends old sessions", async () => {
    const user = await registeredUser("role");
    const { data: found } = await getJson(`/auth/admin/users?q=${encodeURIComponent(user.email)}`, admin);
    const { response, data } = await sendJson(`/auth/admin/users/${found.items[0]._id}`, "PATCH", { role: "content_manager" }, admin);
    expect([response.status, data.role]).toEqual([200, "content_manager"]);
    expect((await getJson("/auth/profile", user.token)).response.status).toBe(401);
    const { data: session } = await login(user.email, user.password);
    expect((await getJson("/social/admin/content", session.accessToken)).response.status).toBe(200);
  });
  test("PLT-API-05 - Suspended account is logged out and cannot log in", async () => {
    const user = await registeredUser("suspend");
    const { data: found } = await getJson(`/auth/admin/users?q=${encodeURIComponent(user.email)}`, admin);
    await sendJson(`/auth/admin/users/${found.items[0]._id}`, "PATCH", { status: "suspended" }, admin);
    expect((await getJson("/shop/cart", user.token)).response.status).toBe(401);
    expect((await login(user.email, user.password)).response.status).toBe(403);
  });
  test("PLT-API-06 - Administrator cannot change the own role", async () => {
    const { data } = await getJson("/auth/admin/users?q=admin.demo", admin);
    expect((await sendJson(`/auth/admin/users/${data.items[0]._id}`, "PATCH", { role: "member" }, admin)).response.status).toBe(400);
  });
  test("PLT-API-07 - User list never contains password hashes", async () => {
    const { data } = await getJson("/auth/admin/users?limit=100", admin);
    expect(data.total).toBeGreaterThanOrEqual(7);
    expect(JSON.stringify(data)).not.toMatch(/passwordHash|resetToken|sessionVersion/);
  });
  test("PLT-API-08 - User cannot give the own account a role through the profile", async () => {
    const user = await registeredUser("selfadmin");
    const { data } = await sendJson("/auth/profile", "PATCH", { name: "New", role: "admin", status: "active" }, user.token);
    expect([data.name, data.role]).toEqual(["New", "member"]);
  });
  test("PLT-API-09 - Email that is already registered is refused in any letter case", async () => {
    const { data: captcha } = await getJson("/auth/captcha");
    const { response } = await sendJson("/auth/signup", "POST", { email: "SARA.HASSAN@example.com", name: "Copy", password: "Passw0rd1", captchaId: captcha.captchaId, captchaAnswer: process.env.CAPTCHA_TEST_ANSWER || "cs442-captcha-test" });
    expect(response.status).toBe(409);
  });
  test("PLT-API-10 - Sixth login within one minute is refused by the gateway", async () => {
    const statuses = [];
    for (let i = 0; i < 7; i += 1) statuses.push((await fetch(`${LIMITED_GATEWAY}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: uniqueEmail("limit"), password: "wrong-password" }) })).status);
    expect(statuses).toContain(401);
    expect(statuses.at(-1)).toBe(429);
  });
  test("PLT-API-11 - Welcome notification is waiting after the registration", async () => {
    const user = await registeredUser("welcome");
    const { data } = await getJson("/notifications", user.token);
    expect(data.map((n) => n.message)).toContain("Welcome to ServiceHub. Your account is ready.");
  });
});

describe("Catalogue and search", () => {
  test.each([
    ["Website Development", "Website Development"], ["Computer Repair", "Computer Repair"], ["Wireless Router", "Wireless Router"], ["Cloud Hosting", "Cloud Hosting Package"], ["Design", "Logo Design"], ["  webSITE  ", "Website Development"],
  ])('PLT-API-12 - Search for "%s" finds "%s"', async (q, name) => {
    expect(names((await catalogue(`limit=50&q=${encodeURIComponent(q)}`)).items)).toContain(name);
  });
  test.each(["IT Services", "Electronics"])('PLT-API-13 - Category filter "%s" returns only that category', async (category) => {
    const { items } = await catalogue(`limit=100&category=${encodeURIComponent(category)}`);
    expect(items.length).toBeGreaterThan(2);
    expect(new Set(items.map((item) => item.category))).toEqual(new Set([category]));
  });
  test.each([["price_asc", (a, b) => a.price - b.price], ["price_desc", (a, b) => b.price - a.price], ["bestselling", (a, b) => b.sold - a.sold], ["rating", (a, b) => (b.rating ?? 0) - (a.rating ?? 0)], ["newest", (a, b) => new Date(b.createdAt) - new Date(a.createdAt)]])("PLT-API-14 - Sort order %s is right", async (sort, compare) => {
    const { items } = await catalogue(`limit=100&sort=${sort}`);
    for (let i = 1; i < items.length; i += 1) expect(compare(items[i - 1], items[i])).toBeLessThanOrEqual(0);
  });
  test("PLT-API-15 - Pages do not overlap and cover every listing", async () => {
    const first = await catalogue("limit=7&page=1");
    const pages = await Promise.all(Array.from({ length: first.pages }, (_, i) => catalogue(`limit=7&page=${i + 1}`)));
    const ids = pages.flatMap((page) => page.items.map((item) => item._id));
    expect(ids).toHaveLength(first.total);
    expect(new Set(ids).size).toBe(first.total);
  });
  test("PLT-API-16 - Rating, availability and sale filters hold for every result", async () => {
    expect((await catalogue("limit=100&minRating=4")).items.every((item) => item.rating >= 4)).toBe(true);
    expect((await catalogue("limit=100&inStock=true")).items.every((item) => item.available && item.stock !== 0)).toBe(true);
    const sale = (await catalogue("limit=100&onSale=true")).items;
    expect(sale.length).toBeGreaterThan(0);
    expect(sale.every((item) => item.originalPrice > item.price)).toBe(true);
  });
  test.each(["page=0", "limit=101", "minRating=6", "sort=sold", "type=thing", "minPrice=-1"])("PLT-API-17 - Invalid filter %s is refused", async (query) => {
    expect((await getJson(`/shop/public/catalogue?${query}`)).response.status).toBe(400);
  });
  test("PLT-API-18 - Drafts are invisible for customers", async () => {
    expect((await catalogue("limit=100&q=Standing")).total).toBe(0);
    const { data } = await getJson("/shop/admin/products?q=Standing", admin);
    expect(data.items[0].status).toBe("draft");
    for (const path of ["", "/reviews", "/comments"]) expect((await getJson(`/shop/public/products/${data.items[0]._id}${path}`)).response.status).toBe(404);
  });
  test("PLT-API-19 - Details show related listings of the same category", async () => {
    const listing = await listingByName("Website Development");
    const { data } = await getJson(`/shop/public/products/${listing._id}`);
    expect(data.related.length).toBeGreaterThan(0);
    expect(data.related.every((item) => item.category === "IT Services" && item._id !== listing._id)).toBe(true);
  });
  test("PLT-API-20 - Public listings do not show who likes them", async () => {
    expect(JSON.stringify(await catalogue("limit=100"))).not.toContain("@example.com");
  });
  test("PLT-API-21 - Home page groups contain real listings", async () => {
    const { data } = await getJson("/shop/public/highlights");
    expect(data.featured.every((item) => item.featured)).toBe(true);
    for (const group of ["featured", "newest", "popular", "discounted"]) expect(data[group].length).toBeGreaterThan(0);
  });
});

describe("Listing and category management", () => {
  test("PLT-API-22 - Listing is created as a draft, published, changed and archived", async () => {
    const listing = await newListing({ status: undefined });
    expect(listing.status).toBe("draft");
    expect((await getJson(`/shop/public/products/${listing._id}`)).response.status).toBe(404);
    await setListing(listing._id, { status: "published", price: 1234 });
    expect((await getJson(`/shop/public/products/${listing._id}`)).data.price).toBe(1234);
    await setListing(listing._id, { status: "archived" });
    expect((await getJson(`/shop/public/products/${listing._id}`)).response.status).toBe(404);
  });
  test.each([
    ["empty name", { name: "  " }], ["negative price", { price: -1 }], ["price with half a cent", { price: 10.5 }], ["unknown category", { category: "Nothing" }], ["unknown type", { type: "thing" }], ["product without stock", { stock: null }],
    ["negative stock", { stock: -1 }], ["old price below the price", { originalPrice: 900 }], ["text instead of a picture", { image: "data:image/png;base64,aGVsbG8=" }], ["name of 121 characters", { name: "x".repeat(121) }],
  ])("PLT-API-23 - Listing with %s is refused", async (_text, changes) => {
    const body = { name: "Invalid", description: "x", category: "Electronics", type: "product", price: 1000, stock: 1, ...changes };
    expect((await sendJson("/shop/admin/products", "POST", body, admin)).response.status).toBe(400);
  });
  test("PLT-API-24 - Picture has its own address and is not part of lists", async () => {
    const listing = await newListing({ image: PNG });
    expect(listing.image).toBeUndefined();
    const picture = await fetch(`${process.env.API_URL || "http://localhost:3000/api"}${listing.imageUrl}`);
    expect([picture.status, picture.headers.get("content-type")]).toEqual([200, "image/png"]);
  });
  test("PLT-API-25 - Ordered listing cannot be deleted, an unused one can", async () => {
    const listing = await newListing();
    await buyer(listing);
    expect((await sendJson(`/shop/admin/products/${listing._id}`, "DELETE", undefined, admin)).response.status).toBe(409);
    const unused = await newListing();
    expect((await sendJson(`/shop/admin/products/${unused._id}`, "DELETE", undefined, admin)).response.status).toBe(200);
    expect((await getJson(`/shop/public/products/${unused._id}`)).response.status).toBe(404);
  });
  test("PLT-API-26 - Renamed category keeps its listings; a used category cannot be deleted", async () => {
    const [before, after] = [unique("Category"), unique("Renamed")];
    const { data: category } = await sendJson("/shop/admin/categories", "POST", { name: before }, admin);
    const listing = await newListing({ category: before });
    expect((await sendJson(`/shop/admin/categories/${category._id}`, "DELETE", undefined, admin)).response.status).toBe(409);
    await sendJson(`/shop/admin/categories/${category._id}`, "PATCH", { name: after }, admin);
    expect((await getJson(`/shop/public/products/${listing._id}`)).data.category).toBe(after);
    await sendJson(`/shop/admin/products/${listing._id}`, "DELETE", undefined, admin);
    expect((await sendJson(`/shop/admin/categories/${category._id}`, "DELETE", undefined, admin)).response.status).toBe(200);
  });
  test("PLT-API-27 - Category with the same name in other letters is refused", async () => {
    expect((await sendJson("/shop/admin/categories", "POST", { name: "electronics" }, admin)).response.status).toBe(409);
  });
  test("PLT-API-28 - Customer cannot create, change or delete a listing", async () => {
    const { token } = await demoUser("customer");
    const listing = await listingByName("Webcam");
    expect((await sendJson("/shop/admin/products", "POST", {}, token)).response.status).toBe(403);
    expect((await sendJson(`/shop/admin/products/${listing._id}`, "PATCH", { price: 1 }, token)).response.status).toBe(403);
    expect((await sendJson(`/shop/admin/products/${listing._id}`, "DELETE", undefined, token)).response.status).toBe(403);
  });
});

describe("Cart", () => {
  test("PLT-API-29 - Service without a limit ignores stock but not the limit of 20", async () => {
    const { token } = await demoUser("cart");
    const service = await listingByName("Logo Design");
    expect(service.stock).toBeNull();
    expect((await add(token, service._id, 20)).response.status).toBe(201);
    expect((await add(token, service._id, 1)).response.status).toBe(400);
  });
  test.each(["Desk Lamp", "Social Media Management", "VPN Setup"])("PLT-API-30 - %s cannot be put in the cart", async (name) => {
    const { token } = await demoUser("cart");
    expect((await add(token, (await listingByName(name))._id)).response.status).toBe(409);
  });
  test("PLT-API-31 - Changed price is used and shown next to the old one", async () => {
    const { token } = await demoUser("cart");
    const listing = await newListing({ price: 1000 });
    await add(token, listing._id, 2);
    await setListing(listing._id, { price: 1500 });
    const { data } = await getJson("/shop/cart", token);
    expect([data.lines[0].unitPrice, data.lines[0].oldPrice, data.subtotal]).toEqual([1500, 1000, 3000]);
  });
  test("PLT-API-32 - Item that became unavailable costs nothing and blocks the payment", async () => {
    const { token } = await demoUser("cart");
    const listing = await newListing();
    await add(token, listing._id);
    await setListing(listing._id, { available: false });
    const { data } = await getJson("/shop/cart", token);
    expect([data.lines.length, data.unavailable.length, data.total]).toEqual([0, 1, 0]);
    expect((await sendJson("/shop/orders", "POST", { ...CARD("4242424242424242"), customer: CUSTOMER }, token)).response.status).toBe(409);
  });
  test("PLT-API-33 - Price and total sent by the browser are ignored", async () => {
    const { token } = await demoUser("cart");
    const listing = await newListing({ price: 1000 });
    await sendJson("/shop/cart/items", "POST", { productId: listing._id, quantity: 1, price: 1, unitPrice: 1 }, token);
    const { data } = await sendJson("/shop/orders", "POST", { ...CARD("4242424242424242"), customer: CUSTOMER, total: 1, status: "paid" }, token);
    expect([data.subtotal, data.tax, data.total]).toEqual([1000, 140, 1140]);
  });
  test.each([0, -1, 21, 1.5, "2"])("PLT-API-34 - Quantity %p is refused", async (quantity) => {
    const { token } = await demoUser("cart");
    expect((await add(token, (await listingByName("USB-C Hub"))._id, quantity)).response.status).toBe(400);
  });
});

describe("Orders and payments", () => {
  test("PLT-API-35 - Paid order lowers the stock and has a payment record", async () => {
    const listing = await newListing({ stock: 5 });
    const { token, response, order } = await buyer(listing);
    expect([response.status, order.status, order.orderStatus]).toEqual([201, "paid", "confirmed"]);
    expect(order.customer.address).toBe(CUSTOMER.address);
    expect(await stockOf(listing._id)).toBe(4);
    const { data: payments } = await getJson("/shop/payments", token);
    expect([payments.length, payments[0].status, payments[0].amount, payments[0].orderId]).toEqual([1, "succeeded", order.total, order._id]);
  });
  test("PLT-API-36 - Product needs a delivery address, a service does not", async () => {
    const { token } = await demoUser("order");
    await add(token, (await newListing())._id);
    const { response, data } = await sendJson("/shop/orders", "POST", CARD("4242424242424242"), token);
    expect([response.status, messageOf(data)]).toEqual([400, "Name, phone and delivery address are needed for products"]);
    expect((await getJson("/shop/cart", token)).data.lines).toHaveLength(1);
    const other = await demoUser("order");
    await add(other.token, (await listingByName("Cloud Hosting Package"))._id);
    expect((await sendJson("/shop/orders", "POST", CARD("4242424242424242"), other.token)).response.status).toBe(201);
  });
  test.each([
    ["4000000000000002", 402, "payment_failed", "failed", "failed"], ["4000000000009995", 402, "payment_failed", "failed", "failed"],
    ["4000000000005126", 402, "payment_cancelled", "cancelled", "cancelled"], ["4000000000000119", 504, "payment_failed", "failed", "failed"],
  ])("PLT-API-37 - Card %s answers %i and keeps cart and stock", async (card, status, orderPayment, orderStatus, paymentStatus) => {
    const listing = await newListing({ stock: 5 });
    const { token, response } = await buyer(listing, card);
    expect(response.status).toBe(status);
    expect(await stockOf(listing._id)).toBe(5);
    expect((await getJson("/shop/cart", token)).data.lines).toHaveLength(1);
    const [order] = (await getJson("/shop/orders", token)).data;
    expect([order.status, order.orderStatus]).toEqual([orderPayment, orderStatus]);
    expect((await getJson("/shop/payments", token)).data[0].status).toBe(paymentStatus);
  });
  test("PLT-API-38 - Pending payment becomes paid after it is checked", async () => {
    const { token, response, order } = await buyer(await newListing(), "4000000000003220");
    expect([response.status, order.status, order.orderStatus]).toEqual([201, "payment_pending", "pending"]);
    const { data } = await sendJson(`/shop/orders/${order._id}/verify-payment`, "POST", undefined, token);
    expect([data.status, data.orderStatus]).toEqual(["paid", "confirmed"]);
  });
  test("PLT-API-39 - Same checkout sent twice at once creates one order", async () => {
    const { token } = await demoUser("double");
    const listing = await newListing({ stock: 5 });
    await add(token, listing._id);
    const send = () => fetch(`${process.env.API_URL || "http://localhost:3000/api"}/shop/orders`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "Idempotency-Key": "one-checkout" }, body: JSON.stringify({ ...CARD("4242424242424242"), customer: CUSTOMER }),
    });
    await Promise.all([send(), send(), send()]);
    const again = await (await send()).json();
    const { data: orders } = await getJson("/shop/orders", token);
    expect(orders).toHaveLength(1);
    expect(again._id).toBe(orders[0]._id);
    expect(await stockOf(listing._id)).toBe(4);
  });
  test("PLT-API-40 - Two customers cannot buy the last piece", async () => {
    const listing = await newListing({ stock: 1 });
    const users = await Promise.all([demoUser("last"), demoUser("last")]);
    for (const user of users) await add(user.token, listing._id);
    const answers = await Promise.all(users.map((user) => sendJson("/shop/orders", "POST", { ...CARD("4242424242424242"), customer: CUSTOMER }, user.token)));
    expect(answers.map((a) => a.response.status).sort()).toEqual([201, 409]);
    expect(await stockOf(listing._id)).toBe(0);
  });
  test("PLT-API-41 - Cancelled order is refunded and returns the stock once", async () => {
    const listing = await newListing({ stock: 5 });
    const { token, order } = await buyer(listing);
    const cancel = () => sendJson(`/shop/orders/${order._id}/cancel`, "POST", undefined, token);
    const answers = await Promise.all([cancel(), cancel()]);
    expect(answers.map((a) => a.response.status).sort()).toEqual([200, 409]);
    expect(await stockOf(listing._id)).toBe(5);
    expect((await getJson("/shop/payments", token)).data[0].status).toBe("refunded");
  });
  test("PLT-API-42 - Administrator moves an order step by step and the customer is told", async () => {
    const { token, order } = await buyer(await newListing());
    const set = (orderStatus) => sendJson(`/shop/admin/orders/${order._id}`, "PATCH", { orderStatus }, admin);
    expect((await set("completed")).response.status).toBe(409);
    expect((await set("processing")).data.orderStatus).toBe("processing");
    expect((await sendJson(`/shop/orders/${order._id}/cancel`, "POST", undefined, token)).response.status).toBe(409);
    expect((await set("completed")).data.orderStatus).toBe("completed");
    expect((await set("cancelled")).response.status).toBe(409);
    expect((await getJson("/notifications", token)).data[0].message).toBe(`Order ${order.receiptNumber} is now completed`);
  });
  test("PLT-API-43 - Another customer cannot read, cancel or check an order", async () => {
    const { order } = await buyer(await newListing());
    const { token } = await demoUser("stranger");
    expect((await getJson(`/shop/orders/${order._id}`, token)).response.status).toBe(404);
    for (const action of ["cancel", "verify-payment"]) expect((await sendJson(`/shop/orders/${order._id}/${action}`, "POST", undefined, token)).response.status).toBe(404);
  });
  test("PLT-API-44 - Payment records contain no card number and no CVC", async () => {
    const { token } = await buyer(await newListing());
    const text = JSON.stringify([(await getJson("/shop/payments", token)).data, (await getJson("/shop/orders", token)).data, (await getJson("/shop/admin/payments?limit=100", admin)).data]);
    expect(text).not.toMatch(/4242424242424242|"cvc"|"card":/);
    expect(text).toContain("card ending 4242");
  });
  test("PLT-API-45 - Empty cart cannot be paid", async () => {
    const { token } = await demoUser("empty");
    expect((await sendJson("/shop/orders", "POST", CARD("4242424242424242"), token)).response.status).toBe(400);
  });
});

describe("Reviews, comments and likes", () => {
  test("PLT-API-46 - Only a buyer can review, once, and the rating is updated", async () => {
    const listing = await newListing();
    const path = `/shop/products/${listing._id}/reviews`;
    const stranger = await demoUser("reviewer");
    expect((await sendJson(path, "POST", { rating: 5, body: "Great" }, stranger.token)).response.status).toBe(403);
    const { token } = await buyer(listing);
    expect((await sendJson(path, "POST", { rating: 4, title: "Good", body: "Works well" }, token)).response.status).toBe(201);
    expect((await sendJson(path, "POST", { rating: 1, body: "Again" }, token)).response.status).toBe(409);
    const { data } = await getJson(`/shop/public/products/${listing._id}`);
    expect([data.rating, data.reviewCount]).toEqual([4, 1]);
  });
  test.each([[0, "text"], [6, "text"], [4.5, "text"], [5, "   "], [5, "x".repeat(501)]])("PLT-API-47 - Review with rating %p and text %p is refused", async (rating, body) => {
    const { token } = await demoUser("reviewer");
    expect((await sendJson(`/shop/products/${(await listingByName("Webcam"))._id}/reviews`, "POST", { rating, body }, token)).response.status).toBe(400);
  });
  test("PLT-API-48 - Author changes and deletes a review, others cannot", async () => {
    const listing = await newListing();
    const { token } = await buyer(listing);
    const { data: [review] } = await sendJson(`/shop/products/${listing._id}/reviews`, "POST", { rating: 2, body: "So so" }, token);
    const other = await demoUser("other");
    expect((await sendJson(`/shop/reviews/${review.id}`, "PATCH", { rating: 1, body: "Bad" }, other.token)).response.status).toBe(403);
    expect((await sendJson(`/shop/reviews/${review.id}`, "DELETE", undefined, other.token)).response.status).toBe(403);
    await sendJson(`/shop/reviews/${review.id}`, "PATCH", { rating: 5, body: "Much better now" }, token);
    expect((await getJson(`/shop/public/products/${listing._id}`)).data.rating).toBe(5);
    await sendJson(`/shop/reviews/${review.id}`, "DELETE", undefined, token);
    expect((await getJson(`/shop/public/products/${listing._id}`)).data).toMatchObject({ rating: null, reviewCount: 0 });
  });
  test("PLT-API-49 - Comment is written, changed and deleted by its author only", async () => {
    const listing = await newListing();
    const [author, other] = await Promise.all([demoUser("author"), demoUser("other")]);
    const { data: [comment] } = await sendJson(`/shop/products/${listing._id}/comments`, "POST", { body: "First" }, author.token);
    expect((await sendJson(`/shop/comments/${comment.id}`, "PATCH", { body: "Taken over" }, other.token)).response.status).toBe(403);
    const { data } = await sendJson(`/shop/comments/${comment.id}`, "PATCH", { body: "Second" }, author.token);
    expect(data[0]).toMatchObject({ body: "Second", author: "a***" });
    expect((await sendJson(`/shop/comments/${comment.id}`, "DELETE", undefined, author.token)).response.status).toBe(200);
  });
  test("PLT-API-50 - Second like takes the like back", async () => {
    const listing = await newListing();
    const { token } = await demoUser("like");
    const like = async () => (await sendJson(`/shop/products/${listing._id}/like`, "POST", undefined, token)).data;
    expect(await like()).toEqual({ liked: true, likeCount: 1 });
    expect(await like()).toEqual({ liked: false, likeCount: 0 });
  });
  test("PLT-API-51 - Reported comment is hidden by a content manager", async () => {
    const listing = await newListing();
    const [author, reporter] = await Promise.all([demoUser("author"), demoUser("reporter")]);
    const { data: [comment] } = await sendJson(`/shop/products/${listing._id}/comments`, "POST", { body: "Bad words" }, author.token);
    const report = () => sendJson("/shop/reports", "POST", { kind: "comment", targetId: comment.id, reason: "Rude" }, reporter.token);
    expect([(await report()).response.status, (await report()).response.status]).toEqual([201, 409]);
    const { data: reported } = await getJson("/shop/admin/comments?reported=true&limit=100", editor);
    expect(reported.items.find((item) => item._id === comment.id).reports).toEqual(["Rude"]);
    await sendJson(`/shop/admin/comments/${comment.id}`, "PATCH", { status: "hidden" }, editor);
    expect((await getJson(`/shop/public/products/${listing._id}/comments`)).data).toEqual([]);
  });
  test("PLT-API-52 - Reported post is hidden from the community and reporters stay private", async () => {
    const [author, reporter] = await Promise.all([demoUser("author"), demoUser("reporter")]);
    const { data: post } = await sendJson("/social/posts", "POST", { body: unique("Post") }, author.token);
    expect((await sendJson(`/social/posts/${post._id}/report`, "POST", { reason: "Spam" }, reporter.token)).response.status).toBe(200);
    expect(JSON.stringify((await getJson("/social/posts", author.token)).data)).not.toContain('"reports"');
    expect(JSON.stringify((await sendJson(`/social/posts/${post._id}/like`, "POST", undefined, author.token)).data)).not.toContain(reporter.email);
    expect((await getJson("/social/admin/posts", editor)).data.find((p) => p._id === post._id).reports[0].reason).toBe("Spam");
    await sendJson(`/social/admin/posts/${post._id}`, "PATCH", { hidden: true }, editor);
    expect((await getJson("/social/posts", author.token)).data.some((p) => p._id === post._id)).toBe(false);
  });
});

describe("Content and notifications", () => {
  const page = (changes = {}) => ({ kind: "announcement", title: unique("News"), summary: "Short", body: "Long text", ...changes });
  test("PLT-API-53 - Page is a draft, then public, then a draft again", async () => {
    const { data: item } = await sendJson("/social/admin/content", "POST", page(), editor);
    const open = async () => (await getJson(`/social/public/content/${item.slug}`)).response.status;
    expect([item.status, await open()]).toEqual(["draft", 404]);
    await sendJson(`/social/admin/content/${item._id}/publish`, "POST", {}, editor);
    expect(await open()).toBe(200);
    expect((await sendJson(`/social/admin/content/${item._id}/publish`, "POST", {}, editor)).response.status).toBe(409);
    const { data } = await sendJson(`/social/admin/content/${item._id}/unpublish`, "POST", undefined, editor);
    expect(await open()).toBe(404);
    expect(data.history.map((h) => h.action)).toEqual(["created", "published", "unpublished"]);
  });
  test("PLT-API-54 - Public content contains no drafts, authors or history", async () => {
    const { data } = await getJson("/social/public/content?limit=50");
    expect(data.total).toBeGreaterThanOrEqual(12);
    expect(JSON.stringify(data)).not.toMatch(/authorId|history|@example.com|"draft"/);
  });
  test.each([["empty title", { title: "  " }], ["unknown kind", { kind: "advert" }], ["title of 151 characters", { title: "x".repeat(151) }], ["wrong picture", { image: "data:image/png;base64,aGVsbG8=" }]])("PLT-API-55 - Page with %s is refused", async (_text, changes) => {
    expect((await sendJson("/social/admin/content", "POST", page(changes), editor)).response.status).toBe(400);
  });
  test("PLT-API-56 - Customer cannot create, publish or delete content", async () => {
    const { token } = await demoUser("customer");
    const { data: item } = await sendJson("/social/admin/content", "POST", page(), editor);
    expect((await sendJson("/social/admin/content", "POST", page(), token)).response.status).toBe(403);
    expect((await sendJson(`/social/admin/content/${item._id}/publish`, "POST", {}, token)).response.status).toBe(403);
    expect((await sendJson(`/social/admin/content/${item._id}`, "DELETE", undefined, token)).response.status).toBe(403);
    expect((await sendJson(`/social/admin/content/${item._id}`, "DELETE", undefined, editor)).response.status).toBe(200);
  });
  test("PLT-API-57 - Announcement reaches every user, and reading it is personal", async () => {
    const [one, two] = await Promise.all([demoUser("one"), demoUser("two")]);
    const unread = async (user) => (await getJson("/notifications/unread-count", user.token)).data.unread;
    const before = await unread(one);
    const { data: item } = await sendJson("/social/admin/content", "POST", page(), editor);
    await sendJson(`/social/admin/content/${item._id}/publish`, "POST", { notify: true }, editor);
    expect(await unread(one)).toBe(before + 1);
    await sendJson("/notifications/read-all", "PATCH", undefined, one.token);
    expect([await unread(one), await unread(two)]).toEqual([0, before + 1]);
    expect(JSON.stringify((await getJson("/notifications", two.token)).data)).not.toContain("readBy");
  });
  test("PLT-API-58 - Customer cannot send a notification to everybody", async () => {
    const { token } = await demoUser("customer");
    expect((await sendJson("/notifications/broadcast", "POST", { message: "Hello" }, token)).response.status).toBe(403);
    expect((await sendJson("/notifications", "POST", { recipientId: "*", message: "Hello" }, token)).response.status).toBe(403);
  });
  test("PLT-API-59 - Dashboard numbers change with real data", async () => {
    const stats = async () => (await getJson("/shop/admin/stats", admin)).data;
    const before = await stats();
    await buyer(await newListing());
    const after = await stats();
    expect(after.orders.confirmed).toBe(before.orders.confirmed + 1);
    expect(after.payments.succeeded).toBe(before.payments.succeeded + 1);
    expect(after.revenue).toBe(before.revenue + 1140);
    expect(after.listings.total).toBe(before.listings.total + 1);
  });
  test("PLT-API-60 - Sample data has every order and payment state, and is marked", async () => {
    const { data: orders } = await getJson("/shop/admin/orders?q=DEMO-&limit=100", admin);
    expect(orders.total).toBe(11);
    expect(orders.items.every((order) => order.demo)).toBe(true);
    const { data: payments } = await getJson("/shop/payments", await signIn("omar.adel@example.com"));
    expect(payments.map((p) => [p.status, p.demo])).toContainEqual(["cancelled", true]);
  });
});
