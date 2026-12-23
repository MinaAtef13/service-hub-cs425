// S3 - Ahmed Tamer - Module: Cart and Checkout
const { UNKNOWN_ID, getJson, sendJson, demoUser, product, messageOf } = require("../../helpers");

const PRO_PLAN = "Pro Plan (1 month)"; // $49.00, large stock

const add = (token, productId, quantity) => sendJson("/shop/cart/items", "POST", { productId, quantity }, token);
const setQuantity = (token, productId, quantity) => sendJson(`/shop/cart/items/${productId}`, "PATCH", { quantity }, token);

// A new user with `quantity` Pro Plans in the cart.
async function shopper(quantity = 1) {
  const { token } = await demoUser("cart");
  const { _id: productId } = await product(PRO_PLAN);
  await add(token, productId, quantity);
  return { token, productId };
}

describe("S3 - Cart and Checkout API", () => {
  test("S3-API-11 - Add a product to the cart", async () => {
    const { token } = await demoUser("cart");
    const { _id: productId } = await product(PRO_PLAN);
    const { response, data } = await add(token, productId, 2);

    expect(response.status).toBe(201);
    expect(data.lines).toHaveLength(1);
    expect(data.lines[0]).toMatchObject({ productId, quantity: 2, unitPrice: 4900, lineTotal: 9800 });
  });

  test("S3-API-12 - Cart totals add 14 percent tax", async () => {
    const { token } = await shopper(1);
    const { response, data } = await getJson("/shop/cart", token);

    expect(response.status).toBe(200);
    expect(data).toMatchObject({ subtotal: 4900, discount: 0, tax: 686, total: 5586 });
  });

  test("S3-API-13 - Quantity of 1 is accepted (at the minimum)", async () => {
    const { token, productId } = await shopper(5);
    const { response, data } = await setQuantity(token, productId, 1);

    expect(response.status).toBe(200);
    expect(data.lines[0].quantity).toBe(1);
  });

  test("S3-API-14 - Quantity of 20 is accepted (at the maximum)", async () => {
    const { token, productId } = await shopper();
    const { response, data } = await setQuantity(token, productId, 20);

    expect(response.status).toBe(200);
    expect(data.lines[0].quantity).toBe(20);
  });

  test("S3-API-15 - Quantity of 21 is refused (just above the maximum)", async () => {
    const { token, productId } = await shopper();
    const { response, data } = await setQuantity(token, productId, 21);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("quantity must not be greater than 20");
  });

  test("S3-API-16 - Quantity of 0 is refused (just below the minimum)", async () => {
    const { token, productId } = await shopper();
    const { response, data } = await setQuantity(token, productId, 0);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("quantity must not be less than 1");
  });

  test("S3-API-17 - Remove a product with DELETE", async () => {
    const { token, productId } = await shopper();
    const { response, data } = await sendJson(`/shop/cart/items/${productId}`, "DELETE", undefined, token);

    expect(response.status).toBe(200);
    expect(data).toMatchObject({ lines: [], total: 0 });
  });

  test("S3-API-18 - Unknown product returns 404", async () => {
    const { token } = await demoUser("cart");
    const { response, data } = await add(token, UNKNOWN_ID, 1);

    expect(response.status).toBe(404);
    expect(messageOf(data)).toBe("Product not found");
  });

  test("S3-API-19 - Checkout with an empty cart is refused", async () => {
    const { token } = await demoUser("cart");
    const { response, data } = await sendJson("/shop/orders", "POST", { method: "paypal", paypalEmail: "buyer@example.com" }, token);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toBe("Your cart is empty");
  });

  test("S3-API-20 - Adding 6 to 15 of the same product passes the limit of 20 and is refused", async () => {
    const { token, productId } = await shopper(15);
    const { response, data } = await add(token, productId, 6);
    const { data: cart } = await getJson("/shop/cart", token);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toBe("At most 20 of one product");
    expect(cart.lines[0].quantity).toBe(15);
  });
});
