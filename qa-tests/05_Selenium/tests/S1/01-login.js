// S1 - Moaz Moatasem - Module: Login
const {
  assert, By, until, DEMO_PASSWORD, CAPTCHA_TEST_ANSWER, TIMEOUT, open, button, placeholder, testId, fill, click, count,
  waitForMessage, waitForText, assertBlockedByBrowser, uniqueEmail, registeredUser, useSession, loginThroughPage, runTest, finish,
} = require('../../helpers');

const headerLink = By.css('header a.login');
const WRONG_LOGIN = 'Login failed. Check the email and password.';

// Sends the login form with a wrong password several times and waits for the answer each time.
async function failLogin(driver, email, times) {
  for (let attempt = 1; attempt <= times; attempt += 1) {
    await open(driver, '/login'); // a fresh page, so an old message cannot be mistaken for the new one
    await loginThroughPage(driver, email, 'Wrong0000');
    await waitForMessage(driver, WRONG_LOGIN);
  }
}

(async function loginTests() {
  console.log('\n=== S1 / LOGIN ===');

  await runTest('S1-SEL-01', 'Header shows the email of the logged-in user', async (driver) => {
    const email = uniqueEmail('login');
    await open(driver, '/login');
    await loginThroughPage(driver, email, DEMO_PASSWORD);
    await waitForText(driver, headerLink, email);
  });

  await runTest('S1-SEL-02', 'Registered email in capital letters is accepted', async (driver) => {
    const user = await registeredUser('login');
    await open(driver, '/login');
    await loginThroughPage(driver, user.email.toUpperCase(), user.password);
    await waitForMessage(driver, 'Logged in.');
  });

  await runTest('S1-SEL-03', 'Password in the wrong letter case is refused', async (driver) => {
    const user = await registeredUser('login', 'Passw0rd1');
    await open(driver, '/login');
    await loginThroughPage(driver, user.email, 'pASSW0RD1');
    await waitForMessage(driver, WRONG_LOGIN);
    assert.equal(await driver.executeScript("return localStorage.getItem('servicehub_token');"), null);
  });

  await runTest('S1-SEL-04', 'Third failed login does not ask for a CAPTCHA yet', async (driver) => {
    const user = await registeredUser('login');
    await failLogin(driver, user.email, 3);
    assert.equal(await count(driver, testId('captcha')), 0);
  });

  await runTest('S1-SEL-05', 'Fourth login attempt after 3 failures asks for a CAPTCHA', async (driver) => {
    const user = await registeredUser('login');
    await failLogin(driver, user.email, 3);
    await open(driver, '/login');
    await loginThroughPage(driver, user.email, 'Wrong0000');
    await waitForMessage(driver, 'Too many failed logins: solve the CAPTCHA');
    await driver.wait(until.elementLocated(testId('captcha')), TIMEOUT);
  });

  await runTest('S1-SEL-06', 'Right password and CAPTCHA answer unlock the login', async (driver) => {
    const user = await registeredUser('login');
    await failLogin(driver, user.email, 3);
    await open(driver, '/login');
    await loginThroughPage(driver, user.email, user.password);
    await waitForText(driver, testId('captcha-question'), 'What is');
    await fill(driver, testId('captcha'), CAPTCHA_TEST_ANSWER);
    await click(driver, button('Log in'));
    await waitForMessage(driver, 'Logged in.');
  });

  await runTest('S1-SEL-07', 'Email without a domain is blocked', async (driver) => {
    await open(driver, '/login');
    await loginThroughPage(driver, 'moaz@', DEMO_PASSWORD);
    await assertBlockedByBrowser(driver, placeholder('Email'));
  });

  await runTest('S1-SEL-08', 'Invalid session on a protected page leads to the login page', async (driver) => {
    await useSession(driver, { token: 'not.a.token' });
    await driver.get(`${await driver.executeScript('return location.origin')}/orders`);
    await driver.wait(until.urlContains('/login?expired=1'), TIMEOUT);
    await waitForMessage(driver, 'Your session expired. Log in again.');
  });

  await runTest('S1-SEL-09', 'Session is kept after a page reload', async (driver) => {
    const email = uniqueEmail('login');
    await open(driver, '/login');
    await loginThroughPage(driver, email, DEMO_PASSWORD);
    await waitForMessage(driver, 'Logged in.');
    await driver.navigate().refresh();
    await waitForText(driver, headerLink, email);
  });

  await runTest('S1-SEL-10', 'Password of 72 characters is accepted (maximum length)', async (driver) => {
    const user = await registeredUser('login', `1${'a'.repeat(71)}`);
    await open(driver, '/login');
    await loginThroughPage(driver, user.email, user.password);
    await waitForMessage(driver, 'Logged in.');
  });

  await finish('S1-login');
})();
