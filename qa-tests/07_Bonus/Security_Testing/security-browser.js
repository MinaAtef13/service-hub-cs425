// Bonus A - security tests in the browser. Run from this folder:  node security-browser.js
const {
  assert, By, until, TIMEOUT, BASE_URL, open, button, placeholder, testId, fill, click, visible, count, waitForMessage, waitForCount,
  api, unique, demoUser, addToCart, useSession, runTest, finish,
} = require('../../05_Selenium/helpers');

const SHORT_SESSION_AUTH = process.env.SHORT_AUTH_URL || 'http://localhost:3101'; // second auth service with a 4 second session

(async function securityTests() {
  console.log('\n=== BONUS / SECURITY IN THE BROWSER ===');

  await runTest('SEC-17', 'Script in a post is shown as text and does not run', async (driver) => {
    const user = await demoUser('xss');
    const text = `${unique('xss')} <img src=x onerror="window.hacked=1"><script>window.hacked=1</script>`;
    await api('POST', '/social/posts', user.token, { body: text });
    await useSession(driver, user);
    await open(driver, '/community');
    const post = await visible(driver, By.css('[data-testid=post] p'));
    assert.equal(await post.getText(), text);
    assert.equal(await driver.executeScript('return window.hacked;'), null);
    assert.equal(await count(driver, By.css('main img[src=x]')), 0);
  });

  await runTest('SEC-18', 'Script in the search field does not run', async (driver) => {
    await open(driver, '/shop');
    await fill(driver, placeholder('Search products'), '<script>window.hacked=1</script>');
    await click(driver, button('Search'));
    await visible(driver, testId('no-results'));
    assert.equal(await driver.executeScript('return window.hacked;'), null);
  });

  await runTest('SEC-19', 'Expired session is sent to the login page', async (driver) => {
    const response = await fetch(`${SHORT_SESSION_AUTH}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'timeout@example.com', password: 'password' }),
    });
    const { accessToken } = await response.json();
    await useSession(driver, { token: accessToken });
    await driver.sleep(5000); // the session lasts 4 seconds
    await driver.get(`${BASE_URL}/orders`);
    await driver.wait(until.urlContains('/login?expired=1'), TIMEOUT);
    await waitForMessage(driver, 'Your session expired. Log in again.');
  });

  await runTest('SEC-20', 'Back button after logging out shows no private data', async (driver) => {
    const user = await demoUser('logout');
    await addToCart(user, 'Team Plan (1 month)');
    await useSession(driver, user);
    await open(driver, '/cart');
    await visible(driver, testId('cart-line'));
    await open(driver, '/login');
    await click(driver, button('Log out'));
    await waitForMessage(driver, 'Logged out.');
    await driver.navigate().back();
    await driver.wait(until.urlContains('/cart'), TIMEOUT);
    await waitForCount(driver, testId('cart-line'), 0);
  });

  await finish('security-browser');
})();
