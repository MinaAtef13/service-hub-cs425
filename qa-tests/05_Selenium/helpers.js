const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { randomBytes } = require('crypto');
const { Builder, Browser, By, Key, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3004';
const API_URL = process.env.API_URL || 'http://localhost:3000/api';
const DEMO_PASSWORD = 'password'; // demo login of the application: any email that is not registered
const CAPTCHA_TEST_ANSWER = process.env.CAPTCHA_TEST_ANSWER || 'cs442-captcha-test'; // accepted in test builds only
const TIMEOUT = 10000;
const EVIDENCE = path.join(__dirname, 'Execution_Evidence', process.env.RUN_NAME || 'latest');

// ---------- browser ----------

async function createDriver() {
  const options = new chrome.Options().addArguments('--window-size=1280,1000');
  if (process.env.HEADLESS === '1') options.addArguments('--headless=new');
  // Chrome's own "change your password" bubble would cover the page after a demo login.
  options.setUserPreferences({ credentials_enable_service: false, 'profile.password_manager_leak_detection': false });
  return new Builder().forBrowser(Browser.CHROME).setChromeOptions(options).build();
}

// Opens a page and waits until React has attached its event handlers. Before that, clicks do nothing.
async function open(driver, page) {
  await driver.get(BASE_URL + page);
  await driver.wait(
    () => driver.executeScript("const e = document.querySelector('main h1'); return !!e && Object.keys(e).some((k) => k.startsWith('__react'));"),
    TIMEOUT, `${page} was not ready`,
  );
}

const button = (text) => By.xpath(`//button[normalize-space()='${text}']`);
const placeholder = (text) => By.css(`[placeholder="${text}"]`);
const testId = (id) => By.css(`[data-testid="${id}"]`);

async function visible(driver, locator) {
  const element = await driver.wait(until.elementLocated(locator), TIMEOUT, `Not found: ${locator}`);
  return driver.wait(until.elementIsVisible(element), TIMEOUT, `Not visible: ${locator}`);
}

async function click(driver, locator) {
  const element = await visible(driver, locator);
  await driver.wait(until.elementIsEnabled(element), TIMEOUT, `Not enabled: ${locator}`);
  await element.click();
}

// Replaces the text of a field.
async function fill(driver, locator, text) {
  const element = await visible(driver, locator);
  await element.sendKeys(Key.chord(Key.CONTROL, 'a'), Key.BACK_SPACE, text);
}

const valueOf = async (driver, locator) => (await visible(driver, locator)).getAttribute('value');
const textOf = async (driver, locator) => (await visible(driver, locator)).getText();
const count = async (driver, locator) => (await driver.findElements(locator)).length;

// Waits until a status or alert message of the page contains the text.
async function waitForMessage(driver, text) {
  let seen = '';
  await driver.wait(async () => {
    seen = await driver.executeScript("return [...document.querySelectorAll('main [role=status], main [role=alert]')].map((e) => e.innerText).join(' | ');");
    return seen.includes(text);
  }, TIMEOUT).catch(() => assert.fail(`Expected the message "${text}" but the page shows "${seen}"`));
}

async function waitForCount(driver, locator, expected) {
  await driver.wait(async () => (await count(driver, locator)) === expected, TIMEOUT)
    .catch(async () => assert.fail(`Expected ${expected} x ${locator} but found ${await count(driver, locator)}`));
}

async function waitForText(driver, locator, text) {
  await driver.wait(async () => (await driver.findElements(locator)).length > 0 && (await driver.findElement(locator).getText().catch(() => '')).includes(text), TIMEOUT)
    .catch(() => assert.fail(`Expected ${locator} to contain "${text}"`));
}

// The browser itself refuses to send a form with an invalid field. This checks that it did.
async function assertBlockedByBrowser(driver, locator) {
  const element = await visible(driver, locator);
  assert.equal(await driver.executeScript('return arguments[0].checkValidity();', element), false, 'the field should be invalid');
  assert.notEqual(await element.getAttribute('validationMessage'), '');
  assert.equal(await count(driver, By.css('main [role=status], main [role=alert]')), 0, 'the form should not be sent');
}

// Chooses the option with this value; an option without a value attribute is found by its text.
async function select(driver, locator, value) {
  const list = await visible(driver, locator);
  await list.findElement(By.xpath(`./option[@value='${value}' or (not(@value) and normalize-space()='${value}')]`)).click();
}

// ---------- test data through the API ----------

async function api(method, endpoint, token, body) {
  const response = await fetch(API_URL + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Test data: ${method} ${endpoint} answered ${response.status} ${JSON.stringify(data)}`);
  return data;
}

const unique = (name) => `${name}-${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;
const uniqueEmail = (name) => `${unique(name)}@example.com`;

async function demoUser(name, email = uniqueEmail(name)) {
  const { accessToken } = await api('POST', '/auth/login', null, { email, password: DEMO_PASSWORD });
  return { email, token: accessToken };
}

async function registeredUser(name, password = 'Passw0rd1') {
  const email = uniqueEmail(name);
  const { captchaId } = await api('GET', '/auth/captcha');
  const { accessToken } = await api('POST', '/auth/signup', null, { email, name, password, captchaId, captchaAnswer: CAPTCHA_TEST_ANSWER });
  return { email, password, token: accessToken };
}

async function addToCart(user, productName, quantity = 1) {
  const products = await api('GET', '/shop/public/products');
  const { _id: productId } = products.find((product) => product.name === productName);
  await api('POST', '/shop/cart/items', user.token, { productId, quantity });
}

// Starts the browser session of a user, the same way the login page does it.
async function useSession(driver, user) {
  await driver.executeScript(
    "localStorage.setItem('servicehub_token', arguments[0]); document.cookie = 'servicehub_token=' + encodeURIComponent(arguments[0]) + '; path=/';",
    user.token,
  );
}

async function loginThroughPage(driver, email, password) {
  await fill(driver, placeholder('Email'), email);
  await fill(driver, placeholder('Password'), password);
  await click(driver, button('Log in'));
}

// ---------- running tests ----------

let sharedDriver;
const results = [];

// One Chrome per suite file. Storage is cleared before every test, so each test starts logged out.
async function runTest(id, name, testFunction) {
  sharedDriver ??= await createDriver();
  const driver = sharedDriver;
  const started = Date.now();
  let error = null;
  try {
    await driver.get(BASE_URL);
    await driver.executeScript('localStorage.clear(); sessionStorage.clear();');
    await driver.manage().deleteAllCookies();
    await testFunction(driver);
    console.log(`✓ ${id} - ${name}`);
  } catch (caught) {
    error = caught.message.split('\n').map((text) => text.trim()).filter(Boolean).slice(0, 5).join(' ');
    console.log(`✗ ${id} - ${name}`);
    console.log(`  ${error}`);
    process.exitCode = 1;
  }
  fs.mkdirSync(EVIDENCE, { recursive: true });
  const screenshot = `${id}.png`;
  await driver.takeScreenshot().then((png) => fs.writeFileSync(path.join(EVIDENCE, screenshot), png, 'base64'), () => {});
  results.push({ id, name, status: error ? 'FAIL' : 'PASS', error, ms: Date.now() - started, at: new Date(started).toISOString(), screenshot });
}

// Saves the results of the suite and closes the browser. Saving comes first, so a slow browser cannot lose them.
async function finish(suite) {
  fs.writeFileSync(path.join(EVIDENCE, `${suite}.json`), JSON.stringify(results, null, 2));
  const passed = results.filter((result) => result.status === 'PASS').length;
  console.log(`${suite}: ${passed} of ${results.length} passed`);
  await sharedDriver?.quit();
}

module.exports = {
  assert, By, Key, until, BASE_URL, DEMO_PASSWORD, CAPTCHA_TEST_ANSWER, TIMEOUT,
  open, button, placeholder, testId, visible, click, fill, valueOf, textOf, count,
  waitForMessage, waitForCount, waitForText, assertBlockedByBrowser, select,
  api, unique, uniqueEmail, demoUser, registeredUser, addToCart, useSession, loginThroughPage,
  runTest, finish,
};
