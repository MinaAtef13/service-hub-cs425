// S1 - Moaz Moatasem - EP/BVA design cases for Login and Payment
const { DEMO_PASSWORD, sendJson, uniqueEmail, login, demoUser, registeredUser, product } = require("../helpers");

const VISA = { number: "4242424242424242", expMonth: 12, expYear: 2030, cvc: "123" };

async function pay(card, method = "card") {
  const { token } = await demoUser("design");
  const plan = await product("Team Plan (1 month)");
  await sendJson("/shop/cart/items", "POST", { productId: plan._id, quantity: 1 }, token);
  return { token, ...(await sendJson("/shop/orders", "POST", { method, card: { ...VISA, ...card } }, token)) };
}
async function refund(reason) {
  const { token, data } = await pay({});
  return sendJson(`/shop/orders/${data._id}/refund`, "POST", { reason }, token);
}
const paid = (data) => expect(data.status).toBe("paid");

const loginCases = [
  { id: "S1-EPB-01", technique: "EP", input: "Email", partition: "valid: plus tag and subdomain", value: "moaz+test@mail.example.com", expected: "201, logged in", status: 201,
    send: () => login(uniqueEmail("moaz+test").replace("@", "@mail.")) },
  { id: "S1-EPB-02", technique: "EP", input: "Email", partition: "invalid: no @ sign", value: "moaz.example.com", expected: "400, email must be an email", status: 400, message: "email must be an email",
    send: () => login("moaz.example.com") },
  { id: "S1-EPB-03", technique: "EP", input: "Email", partition: "invalid: two @ signs", value: "moaz@@example.com", expected: "400, email must be an email", status: 400, message: "email must be an email",
    send: () => login("moaz@@example.com") },
  { id: "S1-EPB-04", technique: "EP", input: "Email", partition: "invalid: space inside", value: "moaz test@example.com", expected: "400, email must be an email", status: 400, message: "email must be an email",
    send: () => login("moaz test@example.com") },
  { id: "S1-EPB-05", technique: "BVA", input: "Password length", partition: "just above the minimum: 7", value: "abcdefg (wrong password)", expected: "401, format accepted but password wrong", status: 401, message: "Wrong email or password",
    send: () => login(uniqueEmail("design"), "abcdefg") },
  { id: "S1-EPB-06", technique: "BVA", input: "Email local part length", partition: "at the maximum: 64", value: "64 characters before @", expected: "201, logged in", status: 201,
    send: () => login(`${uniqueEmail("x").split("@")[0].padEnd(64, "a")}@example.com`) },
  { id: "S1-EPB-07", technique: "BVA", input: "Email local part length", partition: "just above the maximum: 65", value: "65 characters before @", expected: "400, email must be an email", status: 400, message: "email must be an email",
    send: () => login(`${"a".repeat(65)}@example.com`) },
  { id: "S1-EPB-08", technique: "EP", input: "Password type", partition: "invalid: number instead of text", value: "12345678 (number)", expected: "400, password must be a string", status: 400, message: "password must be a string",
    send: () => login(uniqueEmail("design"), 12345678) },
  { id: "S1-EPB-09", technique: "BVA", input: "Failed logins before the right password", partition: "just below the limit of 3: 2", value: "2 wrong passwords, then the right one", expected: "201, no CAPTCHA needed", status: 201,
    send: async () => {
      const user = await registeredUser("design");
      await login(user.email, "Wrong0000");
      await login(user.email, "Wrong0000");
      return login(user.email, user.password);
    } },
  { id: "S1-EPB-10", technique: "BVA", input: "Password length", partition: "empty: 0", value: "(empty text)", expected: "400, at least 6 characters", status: 400, message: "longer than or equal to 6 characters",
    send: () => login(uniqueEmail("design"), "") },
];

const paymentCases = [
  { id: "S1-EPB-11", technique: "BVA", input: "Expiry year", partition: "at the maximum: 2100", value: "2100", expected: "201, order paid", status: 201, check: paid, send: () => pay({ expYear: 2100 }) },
  { id: "S1-EPB-12", technique: "BVA", input: "Expiry year", partition: "just above the maximum: 2101", value: "2101", expected: "400, not greater than 2100", status: 400, message: "expYear must not be greater than 2100", send: () => pay({ expYear: 2101 }) },
  { id: "S1-EPB-13", technique: "BVA", input: "CVC length", partition: "at the maximum: 4", value: "1234", expected: "201, order paid", status: 201, check: paid, send: () => pay({ cvc: "1234" }) },
  { id: "S1-EPB-14", technique: "BVA", input: "Expiry month", partition: "just above the minimum: 2", value: "2 / 2030", expected: "201, order paid", status: 201, check: paid, send: () => pay({ expMonth: 2 }) },
  { id: "S1-EPB-15", technique: "BVA", input: "Refund reason length", partition: "at the minimum: 1", value: "x", expected: "200, order refunded", status: 200, check: (data) => expect(data.status).toBe("refunded"), send: () => refund("x") },
  { id: "S1-EPB-16", technique: "BVA", input: "Refund reason length", partition: "just above the maximum: 301", value: "301 x r", expected: "400, at most 300 characters", status: 400, message: "reason must be shorter than or equal to 300 characters", send: () => refund("r".repeat(301)) },
  { id: "S1-EPB-17", technique: "EP", input: "Payment method", partition: "invalid: not offered", value: "cash", expected: "400, method not accepted", status: 400, message: "method", send: () => pay({}, "cash") },
  { id: "S1-EPB-18", technique: "EP", input: "Expiry month type", partition: "invalid: decimal number", value: "1.5", expected: "400, must be an integer", status: 400, message: "expMonth must be an integer number", send: () => pay({ expMonth: 1.5 }) },
  { id: "S1-EPB-19", technique: "BVA", input: "Card number length", partition: "just above the minimum: 14", value: "42424242424242", expected: "402, format accepted but no sandbox card", status: 402, message: "Only sandbox test cards are accepted", send: () => pay({ number: "42424242424242" }) },
  { id: "S1-EPB-20", technique: "BVA", input: "Expiry year", partition: "at the minimum: 2000", value: "2000", expected: "402, format accepted but card expired", status: 402, message: "Your card has expired", send: () => pay({ expYear: 2000 }) },
];

module.exports = { Login: loginCases, Payment: paymentCases };
