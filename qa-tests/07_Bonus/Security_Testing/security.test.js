// Bonus A - security tests of ServiceHub on localhost. Safe inputs only: nothing is destroyed or overloaded.
// Run from 06_API_Testing/Jest:  npm run test:security
const api = require("../../06_API_Testing/Jest/helpers");

const WEB_URL = process.env.BASE_URL || "http://localhost:3004";
const SHORT_SESSION_AUTH = process.env.SHORT_AUTH_URL || "http://localhost:3101"; // second auth service with a 4 second session
const { getJson, sendJson, uniqueEmail, login, demoUser, registeredUser, product, messageOf, CAPTCHA_TEST_ANSWER } = api;

const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const verify = (token) => sendJson("/auth/verify", "POST", undefined, token);

describe("Unauthorized access", () => {
  const PROTECTED = ["/auth/profile", "/shop/cart", "/shop/orders", "/shop/wishlist", "/social/posts", "/social/friends", "/documents", "/chat/channels", "/notifications", "/activity"];

  test.each(PROTECTED)("SEC-01 - %s needs a token", async (endpoint) => {
    expect((await getJson(endpoint)).response.status).toBe(401);
  });

  test("SEC-02 - Unsigned token (alg none) is refused", async () => {
    const token = `${part({ alg: "none", typ: "JWT" })}.${part({ email: "max@msa.com", exp: 4102444800 })}.`;
    expect((await getJson("/chat/me", token)).response.status).toBe(401);
  });

  test("SEC-03 - Token with a changed email is refused", async () => {
    const { token } = await demoUser("security");
    const [header, payload, signature] = token.split(".");
    const changed = { ...JSON.parse(Buffer.from(payload, "base64url")), email: "max@msa.com" };
    expect((await verify(`${header}.${part(changed)}.${signature}`)).response.status).toBe(401);
  });

  test("SEC-04 - Order of another user cannot be read", async () => {
    const owner = await demoUser("owner");
    const { _id: productId } = await product("Team Plan (1 month)");
    await sendJson("/shop/cart/items", "POST", { productId, quantity: 1 }, owner.token);
    const { data: order } = await sendJson("/shop/orders", "POST", { method: "paypal", paypalEmail: "buyer@example.com" }, owner.token);
    const stranger = await demoUser("stranger");

    expect((await getJson(`/shop/orders/${order._id}`, owner.token)).response.status).toBe(200);
    expect((await getJson(`/shop/orders/${order._id}`, stranger.token)).response.status).toBe(404);
  });
});

describe("Sessions", () => {
  test("SEC-05 - Token stops working when the session time is over", async () => {
    const response = await fetch(`${SHORT_SESSION_AUTH}/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: uniqueEmail("timeout"), password: "password" }),
    });
    const { accessToken } = await response.json();
    expect((await verify(accessToken)).response.status).toBe(201);

    await new Promise((resolve) => setTimeout(resolve, 5000)); // the session lasts 4 seconds
    expect((await verify(accessToken)).response.status).toBe(401);
  });

  test("SEC-06 - Changing the password ends the other sessions", async () => {
    const user = await registeredUser("session");
    const { data: otherDevice } = await login(user.email, user.password);
    await sendJson("/auth/change-password", "POST", { currentPassword: user.password, newPassword: "Changed123" }, user.token);
    expect((await verify(otherDevice.accessToken)).response.status).toBe(401);
  });
});

describe("Injection", () => {
  test.each(["' OR '1'='1", "admin'--", "'; DROP TABLE users; --", "\" OR 1=1 --"])("SEC-07 - SQL injection text as password is refused: %s", async (password) => {
    const user = await registeredUser("sql");
    const { response, data } = await login(user.email, password);
    expect(response.status).toBe(401);
    expect(data.accessToken).toBeUndefined();
  });

  test("SEC-08 - SQL injection text in the search is treated as plain text", async () => {
    const { response, data } = await getJson(`/shop/public/products?q=${encodeURIComponent("' OR '1'='1")}`);
    expect(response.status).toBe(200);
    expect(data).toEqual([]);
  });

  test("SEC-09 - MongoDB operator instead of an email and password is refused", async () => {
    const { response, data } = await sendJson("/auth/login", "POST", { email: { $gt: "" }, password: { $gt: "" } });
    expect(response.status).toBe(400);
    expect(data.accessToken).toBeUndefined();
  });

  test("SEC-10 - MongoDB operator in the query string is not carried out", async () => {
    // Carried out, "not books" would leave the 2 books out. Ignored, all 8 products are listed.
    const { response, data } = await getJson("/shop/public/products?category[$ne]=books");
    expect(response.status).toBe(200);
    expect(data).toHaveLength(8);
  });

  test("SEC-11 - Broken search pattern does not crash the search", async () => {
    const { token } = await demoUser("pattern");
    expect((await getJson("/shop/public/products?q=(((")).response.status).toBe(200);
    expect((await getJson("/social/posts?q=[a-", token)).response.status).toBe(200);
  });
});

describe("Accounts and CAPTCHA", () => {
  const signup = (body) => sendJson("/auth/signup", "POST", { email: uniqueEmail("captcha"), name: "Security", password: "Passw0rd1", ...body });

  test("SEC-12 - Sign-up with a wrong CAPTCHA answer is refused", async () => {
    const { data } = await getJson("/auth/captcha");
    const { response, data: answer } = await signup({ captchaId: data.captchaId, captchaAnswer: "999" });
    expect(response.status).toBe(400);
    expect(messageOf(answer)).toBe("CAPTCHA answer is wrong or expired");
  });

  test("SEC-13 - CAPTCHA works only once", async () => {
    const { data } = await getJson("/auth/captcha");
    const captcha = { captchaId: data.captchaId, captchaAnswer: CAPTCHA_TEST_ANSWER };
    expect((await signup(captcha)).response.status).toBe(201);
    expect((await signup(captcha)).response.status).toBe(400);
  });

  test("SEC-14 - Login does not tell whether an email is registered", async () => {
    const user = await registeredUser("known");
    const known = await login(user.email, "Wrong0000");
    const unknown = await login(uniqueEmail("unknown"), "Wrong0000");
    expect(unknown.response.status).toBe(known.response.status);
    expect(unknown.data).toEqual(known.data);
  });

  test("SEC-15 - Password hash is never sent", async () => {
    const user = await registeredUser("hash");
    const { data } = await getJson("/auth/profile", user.token);
    expect(Object.keys(data).filter((key) => /pass|hash/i.test(key))).toEqual([]);
  });
});

describe("Response headers of the website", () => {
  test("SEC-16 - Pages cannot be put in a frame and types cannot be guessed", async () => {
    const { headers } = await fetch(`${WEB_URL}/login`);
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options") || headers.get("content-security-policy")).toMatch(/DENY|SAMEORIGIN|frame-ancestors/i);
  });
});
