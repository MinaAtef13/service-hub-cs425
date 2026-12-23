// S3 - Ahmed Tamer - EP/BVA design cases for Product Search and Cart and Checkout
const { getJson, sendJson, demoUser, product } = require("../helpers");

const search = (query) => getJson(`/shop/public/products?${new URLSearchParams(query)}`);
const names = (...expected) => (data) => expect(data.map((item) => item.name)).toEqual(expected);

async function add(name, quantity) {
  const { token } = await demoUser("design");
  const { _id: productId } = await product(name);
  return { token, ...(await sendJson("/shop/cart/items", "POST", { productId, quantity }, token)) };
}
async function coupon(code, name = "Pro Plan (1 month)") {
  const { token } = await add(name, 1);
  return sendJson("/shop/cart/coupon", "POST", { code }, token);
}
const quantityIs = (quantity) => (data) => expect(data.lines[0].quantity).toBe(quantity);

const searchCases = [
  { id: "S3-EPB-01", technique: "BVA", input: "Keyword length", partition: "at the minimum: 1", value: "k", expected: "200, the 3 products with a k in name or description", status: 200, check: names("Mechanical Keyboard", "Scrum Handbook", "Software Testing Handbook"), send: () => search({ q: "k" }) },
  { id: "S3-EPB-02", technique: "BVA", input: "Category length", partition: "at the maximum: 50", value: "50 x c", expected: "200, no products", status: 200, check: names(), send: () => search({ category: "c".repeat(50) }) },
  { id: "S3-EPB-03", technique: "BVA", input: "Category length", partition: "just above the maximum: 51", value: "51 x c", expected: "400, at most 50 characters", status: 400, message: "category must be shorter than or equal to 50 characters", send: () => search({ category: "c".repeat(51) }) },
  { id: "S3-EPB-04", technique: "BVA", input: "Maximum price", partition: "at the cheapest price: 999 cents", value: "999", expected: "200, only the mug", status: 200, check: names("Limited Edition Mug"), send: () => search({ maxPrice: 999 }) },
  { id: "S3-EPB-05", technique: "BVA", input: "Maximum price", partition: "just below the cheapest price: 998 cents", value: "998", expected: "200, no products", status: 200, check: names(), send: () => search({ maxPrice: 998 }) },
  { id: "S3-EPB-06", technique: "BVA", input: "Minimum price", partition: "at the highest price: 7550 cents", value: "7550", expected: "200, only the keyboard", status: 200, check: names("Mechanical Keyboard"), send: () => search({ minPrice: 7550 }) },
  { id: "S3-EPB-07", technique: "BVA", input: "Minimum price", partition: "just above the highest price: 7551 cents", value: "7551", expected: "200, no products", status: 200, check: names(), send: () => search({ minPrice: 7551 }) },
  { id: "S3-EPB-08", technique: "EP", input: "Maximum price type", partition: "invalid: part of a cent", value: "10.5", expected: "400, must be an integer", status: 400, message: "maxPrice must be an integer number", send: () => search({ maxPrice: 10.5 }) },
  { id: "S3-EPB-09", technique: "EP", input: "Maximum price type", partition: "invalid: text", value: "cheap", expected: "400, must be an integer", status: 400, message: "maxPrice must be an integer number", send: () => search({ maxPrice: "cheap" }) },
  { id: "S3-EPB-10", technique: "EP", input: "Price range", partition: "minimum above maximum", value: "5000 to 1000", expected: "200, no products", status: 200, check: names(), send: () => search({ minPrice: 5000, maxPrice: 1000 }) },
];

const cartCases = [
  { id: "S3-EPB-11", technique: "BVA", input: "Quantity", partition: "just above the minimum: 2", value: "2", expected: "201, quantity 2", status: 201, check: quantityIs(2), send: () => add("Team Plan (1 month)", 2) },
  { id: "S3-EPB-12", technique: "BVA", input: "Quantity", partition: "just below the maximum: 19", value: "19", expected: "201, quantity 19", status: 201, check: quantityIs(19), send: () => add("Team Plan (1 month)", 19) },
  { id: "S3-EPB-13", technique: "EP", input: "Quantity type", partition: "invalid: decimal number", value: "1.5", expected: "400, must be an integer", status: 400, message: "quantity must be an integer number", send: () => add("Team Plan (1 month)", 1.5) },
  { id: "S3-EPB-14", technique: "EP", input: "Quantity type", partition: "invalid: missing", value: "(not sent)", expected: "400, must be an integer", status: 400, message: "quantity must be an integer number", send: () => add("Team Plan (1 month)", undefined) },
  { id: "S3-EPB-15", technique: "BVA", input: "Quantity against stock", partition: "at the stock: 1 of 1", value: "1 mug, stock 1", expected: "201, in the cart", status: 201, check: quantityIs(1), send: () => add("Limited Edition Mug", 1) },
  { id: "S3-EPB-16", technique: "BVA", input: "Quantity against stock", partition: "just above the stock: 2 of 1", value: "2 mugs, stock 1", expected: "409, only 1 left", status: 409, message: "Only 1 of \"Limited Edition Mug\" left", send: () => add("Limited Edition Mug", 2) },
  { id: "S3-EPB-17", technique: "BVA", input: "Coupon code length", partition: "at the maximum: 30", value: "30 x X", expected: "400, format accepted but code unknown", status: 400, message: "This coupon code does not exist", send: () => coupon("X".repeat(30)) },
  { id: "S3-EPB-18", technique: "BVA", input: "Coupon code length", partition: "just above the maximum: 31", value: "31 x X", expected: "400, at most 30 characters", status: 400, message: "code must be shorter than or equal to 30 characters", send: () => coupon("X".repeat(31)) },
  { id: "S3-EPB-19", technique: "BVA", input: "Order value for WELCOME5", partition: "cheapest product above the $20.00 minimum: $24.99", value: "WELCOME5 with 1 Wireless Mouse", expected: "200, $5.00 discount", status: 200, check: (data) => expect(data).toMatchObject({ discount: 500, coupon: "WELCOME5" }), send: () => coupon("WELCOME5", "Wireless Mouse") },
  { id: "S3-EPB-20", technique: "BVA", input: "Coupon code length", partition: "empty: 0", value: "(empty text)", expected: "400, code refused", status: 400, message: "code", send: () => coupon("") },
];

module.exports = { "Product Search": searchCases, "Cart and Checkout": cartCases };
