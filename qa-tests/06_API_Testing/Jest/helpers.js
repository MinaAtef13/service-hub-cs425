const { randomBytes } = require("node:crypto");

const BASE_URL = process.env.API_URL || "http://localhost:3000/api";

// The demo login of the application accepts any email that is not registered, with this password.
const DEMO_PASSWORD = "password";

// Fixed answer that the application accepts for its CAPTCHA in test builds only (never in production).
const CAPTCHA_TEST_ANSWER = process.env.CAPTCHA_TEST_ANSWER || "cs442-captcha-test";

// A valid ObjectId that belongs to no record.
const UNKNOWN_ID = "0123456789abcdef01234567";

// Sends one request and returns the HTTP response and the parsed JSON body (undefined when the body is empty).
async function request(method, endpoint, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  return { response, data: text ? JSON.parse(text) : undefined };
}

const getJson = (endpoint, token) => request("GET", endpoint, { token });
const sendJson = (endpoint, method, body, token) => request(method, endpoint, { token, body });

// Every test uses its own user, so tests never depend on each other.
const uniqueEmail = (name) => `${name.toLowerCase()}.${Date.now().toString(36)}${randomBytes(3).toString("hex")}@example.com`;

const login = (email, password = DEMO_PASSWORD) => sendJson("/auth/login", "POST", { email, password });

// Logs a new demo user in and returns { email, token }.
async function demoUser(name) {
  const email = uniqueEmail(name);
  const { response, data } = await login(email);
  if (response.status !== 201) throw new Error(`Demo login failed with ${response.status}`);
  return { email, token: data.accessToken };
}

// Registers a new account and returns { email, password, token }.
async function registeredUser(name, password = "Passw0rd1") {
  const email = uniqueEmail(name);
  const { data: captcha } = await getJson("/auth/captcha");
  const { response, data } = await sendJson("/auth/signup", "POST", {
    email, name, password, captchaId: captcha.captchaId, captchaAnswer: CAPTCHA_TEST_ANSWER,
  });
  if (response.status !== 201) throw new Error(`Signup failed with ${response.status}: ${JSON.stringify(data)}`);
  return { email, password, token: data.accessToken };
}

// Finds a product of the shop by its exact name.
async function product(name) {
  const { data } = await getJson("/shop/public/products");
  return data.find((item) => item.name === name);
}

// Error messages are a text or a list of texts; this joins them for the assertions.
const messageOf = (data) => [data.message].flat().join(", ");

module.exports = {
  BASE_URL, DEMO_PASSWORD, CAPTCHA_TEST_ANSWER, UNKNOWN_ID,
  request, getJson, sendJson, uniqueEmail, login, demoUser, registeredUser, product, messageOf,
};
