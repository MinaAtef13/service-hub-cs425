// S1 - Moaz Moatasem - Module: Payment
const { getJson, sendJson, demoUser, product, messageOf } = require("../../helpers");

// Published sandbox card of the application: no real money can move.
const VISA = { number: "4242424242424242", expMonth: 12, expYear: 2030, cvc: "123" };

// A new user with one Team Plan ($29.00) in the cart.
async function buyer() {
  const user = await demoUser("payment");
  const plan = await product("Team Plan (1 month)");
  await sendJson("/shop/cart/items", "POST", { productId: plan._id, quantity: 1 }, user.token);
  return user;
}
const pay = (token, card) => sendJson("/shop/orders", "POST", { method: "card", card: { ...VISA, ...card } }, token);

describe("S1 - Payment API", () => {
  test("S1-API-11 - Valid sandbox card pays the order", async () => {
    const { token } = await buyer();
    const { response, data } = await pay(token);

    expect(response.status).toBe(201);
    expect(data.status).toBe("paid");
    expect(data.total).toBe(3306);
    expect(data.receiptNumber).toMatch(/^SH-/);
  });

  test("S1-API-12 - Paid order appears in the order list of the user", async () => {
    const { token } = await buyer();
    const { data: order } = await pay(token);
    const { response, data } = await getJson("/shop/orders", token);

    expect(response.status).toBe(200);
    expect(data.map((item) => item._id)).toEqual([order._id]);
  });

  test("S1-API-13 - Order shows only the last 4 digits of the card", async () => {
    const { token } = await buyer();
    const { data: order } = await pay(token);
    const { response, data } = await getJson(`/shop/orders/${order._id}`, token);

    expect(response.status).toBe(200);
    expect(data.paymentLabel).toBe("card ending 4242");
    expect(JSON.stringify(data)).not.toContain(VISA.number);
  });

  test("S1-API-14 - Card number of 12 digits is refused (just below the minimum of 13)", async () => {
    const { token } = await buyer();
    const { response, data } = await pay(token, { number: "424242424242" });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("card number must be 13 to 19 digits");
  });

  test("S1-API-15 - Card number of 13 digits has a valid format but is no sandbox card (at the minimum)", async () => {
    const { token } = await buyer();
    const { response, data } = await pay(token, { number: "4242424242424" });

    expect(response.status).toBe(402);
    expect(messageOf(data)).toBe("Only sandbox test cards are accepted");
  });

  test("S1-API-16 - Card number of 19 digits has a valid format but is no sandbox card (at the maximum)", async () => {
    const { token } = await buyer();
    const { response, data } = await pay(token, { number: "4242424242424242424" });

    expect(response.status).toBe(402);
    expect(messageOf(data)).toBe("Only sandbox test cards are accepted");
  });

  test("S1-API-17 - Expiry year 1999 is refused (just below the minimum of 2000)", async () => {
    const { token } = await buyer();
    const { response, data } = await pay(token, { expYear: 1999 });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("expYear must not be less than 2000");
  });

  test("S1-API-18 - Paid order can be refunded", async () => {
    const { token } = await buyer();
    const { data: order } = await pay(token);
    const { response, data } = await sendJson(`/shop/orders/${order._id}/refund`, "POST", { reason: "Bought by mistake" }, token);

    expect(response.status).toBe(200);
    expect(data.status).toBe("refunded");
    expect(data.refundReason).toBe("Bought by mistake");
  });

  test("S1-API-19 - Second refund of the same order is refused", async () => {
    const { token } = await buyer();
    const { data: order } = await pay(token);
    await sendJson(`/shop/orders/${order._id}/refund`, "POST", { reason: "First request" }, token);
    const { response, data } = await sendJson(`/shop/orders/${order._id}/refund`, "POST", { reason: "Second request" }, token);

    expect(response.status).toBe(409);
    expect(messageOf(data)).toContain("status: refunded");
  });

  test("S1-API-20 - Payment without a token is unauthorized", async () => {
    const { response, data } = await sendJson("/shop/orders", "POST", { method: "card", card: VISA });

    expect(response.status).toBe(401);
    expect(messageOf(data)).toBe("Bearer token required");
  });
});
