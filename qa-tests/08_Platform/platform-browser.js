// Browser journeys through the marketplace features. Start the application with sample data first:
//   node qa-tests/start-servicehub.mjs --build --demo
// Then run from this folder (needs "npm ci" in 05_Selenium):  node platform-browser.js
process.env.RUN_NAME = process.env.RUN_NAME || 'platform';
const {
  assert, By, open, button, placeholder, testId, fill, click, select, visible, textOf, count, waitForMessage, waitForCount, waitForText,
  api, unique, uniqueEmail, demoUser, registeredUser, addToCart, useSession, loginThroughPage, runTest, finish, TIMEOUT, CAPTCHA_TEST_ANSWER,
} = require('../05_Selenium/helpers');
const { until } = require('../05_Selenium/node_modules/selenium-webdriver');

const PASSWORD = process.env.SEED_PASSWORD || 'ServiceHub2026';
const signIn = async (email) => ({ email, token: (await api('POST', '/auth/login', null, { email, password: PASSWORD })).accessToken });
const label = (text) => By.css(`[aria-label="${text}"]`);
const field = (text) => By.xpath(`//label[starts-with(normalize-space(),"${text}")]//*[self::input or self::select or self::textarea]`);
const row = (name, text) => By.xpath(`//tr[.//text()[normalize-space()="${name}"]]//button[normalize-space()="${text}"]`);
const tab = (text) => By.xpath(`//button[@role='tab'][normalize-space()='${text}']`);
const listingId = async (name) => (await api('GET', `/shop/public/catalogue?q=${encodeURIComponent(name)}&limit=100`)).items.find((l) => l.name === name)._id;

async function answerDialog(driver, text) {
  await driver.wait(until.alertIsPresent(), TIMEOUT, 'No dialog appeared');
  const dialog = await driver.switchTo().alert();
  if (text) await dialog.sendKeys(text);
  await dialog.accept();
}
async function payByCard(driver, number) {
  await fill(driver, placeholder('Card number'), number);
  await fill(driver, placeholder('MM'), '12');
  await fill(driver, placeholder('YYYY'), '2030');
  await fill(driver, placeholder('CVC'), '123');
  await click(driver, By.xpath("//button[starts-with(normalize-space(),'Pay ')]"));
}
async function fillDelivery(driver) {
  await fill(driver, placeholder('Full name'), 'Test Customer');
  await fill(driver, placeholder('Phone number'), '+20 100 000 0000');
  await fill(driver, placeholder('Delivery address'), '12 Example Street, Cairo');
}

(async function platformTests() {
  console.log('\n=== MARKETPLACE ===');

  await runTest('PLT-SEL-01', 'Customer signs up, searches, orders a product and finds it in the history', async (driver) => {
    const email = uniqueEmail('journey');
    await open(driver, '/signup');
    await fill(driver, placeholder('Full name'), 'Journey Customer');
    await fill(driver, placeholder('Email'), email);
    await fill(driver, placeholder('Password'), 'Passw0rd1');
    await fill(driver, testId('captcha'), CAPTCHA_TEST_ANSWER);
    await click(driver, button('Sign up'));
    await waitForMessage(driver, 'Your account is ready');
    await open(driver, '/shop');
    await fill(driver, placeholder('Search products'), 'Wireless Router');
    await click(driver, button('Search'));
    await visible(driver, By.xpath("//*[@data-testid='result-count'][normalize-space()='1 result']"));
    await click(driver, By.xpath("//h2/a[normalize-space()='Wireless Router']"));
    await click(driver, button('Add to cart'));
    await waitForMessage(driver, '"Wireless Router" was added to your cart.');
    await open(driver, '/cart');
    await click(driver, label('More Wireless Router'));
    await waitForText(driver, testId('subtotal'), '$150.00');
    await fillDelivery(driver);
    await payByCard(driver, '4242 4242 4242 4242');
    await waitForText(driver, testId('order-status'), 'paid');
    await waitForText(driver, testId('order-state'), 'confirmed');
    await waitForText(driver, testId('receipt-total'), '$171.00');
    await open(driver, '/orders');
    await waitForText(driver, testId('payments'), 'card ending 4242');
  });

  await runTest('PLT-SEL-02', 'Failed payment keeps the cart, the next card pays', async (driver) => {
    const user = await demoUser('failed');
    await addToCart(user, 'Computer Repair');
    await useSession(driver, user);
    await open(driver, '/cart');
    await payByCard(driver, '4000 0000 0000 9995');
    await waitForMessage(driver, 'Payment failed: Your card has insufficient funds');
    await waitForCount(driver, testId('cart-line'), 1);
    await payByCard(driver, '4242 4242 4242 4242');
    await waitForText(driver, testId('order-status'), 'paid');
  });

  await runTest('PLT-SEL-03', 'Pending payment is checked, then the order is cancelled', async (driver) => {
    const user = await demoUser('pending');
    await addToCart(user, 'Logo Design');
    await useSession(driver, user);
    await open(driver, '/cart');
    await payByCard(driver, '4000 0000 0000 3220');
    await waitForText(driver, testId('order-status'), 'payment_pending');
    await click(driver, button('Check payment'));
    await waitForText(driver, testId('order-status'), 'paid');
    await click(driver, button('Cancel order'));
    await answerDialog(driver);
    await waitForText(driver, testId('order-status'), 'refunded');
    await waitForText(driver, testId('order-state'), 'cancelled');
  });

  await runTest('PLT-SEL-04', 'Quantity is typed by hand, and a wrong one is corrected', async (driver) => {
    const user = await demoUser('quantity');
    await addToCart(user, 'USB-C Hub');
    await useSession(driver, user);
    await open(driver, '/cart');
    const quantity = label('Quantity of USB-C Hub');
    await fill(driver, quantity, '3\n');
    await waitForText(driver, testId('subtotal'), '$120.00');
    await fill(driver, quantity, '25\n');
    await waitForMessage(driver, 'quantity must not be greater than 20');
    assert.equal(await (await visible(driver, quantity)).getAttribute('value'), '3');
  });

  await runTest('PLT-SEL-05', 'Filters, sort order, pages and Clear filters work together', async (driver) => {
    await open(driver, '/shop');
    await waitForCount(driver, testId('product'), 12);
    await click(driver, button('Next'));
    await waitForText(driver, testId('page'), 'Page 2 of');
    await select(driver, label('Category'), 'IT Services');
    await select(driver, label('Sort by'), 'price_desc');
    await click(driver, button('Search'));
    await waitForText(driver, By.css('[data-testid=product] h2'), 'Mobile App Development');
    await fill(driver, placeholder('Max price ($)'), '200');
    await click(driver, button('Search'));
    await visible(driver, By.xpath("//*[@data-testid='result-count'][normalize-space()='1 result']"));
    await click(driver, button('Clear filters'));
    await waitForCount(driver, testId('product'), 12);
  });

  await runTest('PLT-SEL-06', 'Buyer writes a review, a comment and a like, then changes the review', async (driver) => {
    const user = await demoUser('social');
    const id = await listingId('Cloud Hosting Package');
    await addToCart(user, 'Cloud Hosting Package');
    await api('POST', '/shop/orders', user.token, { method: 'paypal', paypalEmail: 'buyer@example.com' });
    await useSession(driver, user);
    await open(driver, `/shop/${id}`);
    const text = unique('Very easy to use');
    await fill(driver, placeholder('Your review'), text);
    await click(driver, button('Send review'));
    await waitForMessage(driver, 'Thank you for your review.');
    await click(driver, button('Edit review'));
    await fill(driver, placeholder('Your review'), `${text} today`);
    await click(driver, button('Save review'));
    await waitForMessage(driver, 'Your review was changed.');
    await visible(driver, By.xpath(`//*[@data-testid='review'][contains(.,'${text} today')]`));
    const comment = unique('Is there a yearly plan');
    await fill(driver, placeholder('Write a comment'), comment);
    await click(driver, button('Comment'));
    await visible(driver, By.xpath(`//*[@data-testid='comment'][contains(.,'${comment}')]`));
    await click(driver, testId('like'));
    await waitForText(driver, testId('like'), 'Unlike');
  });

  await runTest('PLT-SEL-07', 'Profile change is kept after logging out and in', async (driver) => {
    const user = await registeredUser('profile');
    await open(driver, '/login');
    await loginThroughPage(driver, user.email, user.password);
    await waitForMessage(driver, 'Logged in.');
    await open(driver, '/profile');
    await waitForText(driver, testId('role'), 'Customer');
    await fill(driver, placeholder('Name'), 'Changed Name');
    await fill(driver, placeholder('Phone'), '+20 111 222 3333');
    await click(driver, button('Save profile'));
    await waitForMessage(driver, 'Profile saved.');
    await click(driver, button('Log out'));
    await waitForMessage(driver, 'You are logged out.');
    await open(driver, '/login');
    await loginThroughPage(driver, user.email, user.password);
    await waitForMessage(driver, 'Logged in.');
    await open(driver, '/profile');
    assert.equal(await (await visible(driver, placeholder('Name'))).getAttribute('value'), 'Changed Name');
    assert.equal(await (await visible(driver, placeholder('Phone'))).getAttribute('value'), '+20 111 222 3333');
  });

  await runTest('PLT-SEL-08', 'Content manager publishes an announcement that customers see, then takes it back', async (driver) => {
    const title = unique('Announcement');
    await useSession(driver, await signIn('editor.demo@example.com'));
    await open(driver, '/admin');
    await click(driver, button('New page'));
    await fill(driver, field('Title'), title);
    await fill(driver, field('Summary'), 'Short summary');
    await fill(driver, field('Text'), 'The complete text');
    await click(driver, button('Save page'));
    await waitForMessage(driver, 'Saved as a draft.');
    await click(driver, row(title, 'Preview'));
    await waitForText(driver, testId('preview'), 'The complete text');
    await click(driver, row(title, 'Publish'));
    await answerDialog(driver);
    await waitForMessage(driver, 'is online.');
    await useSession(driver, await demoUser('reader'));
    await open(driver, '/news');
    await click(driver, By.xpath(`//h3/a[normalize-space()='${title}']`));
    await visible(driver, By.xpath("//p[normalize-space()='The complete text']"));
    await open(driver, '/notifications');
    await visible(driver, By.xpath(`//*[@data-testid='notification'][contains(.,'${title}')]`));
    await click(driver, button('Mark all as read'));
    await waitForText(driver, testId('bell'), 'Alerts (0)');
    await useSession(driver, await signIn('editor.demo@example.com'));
    await open(driver, '/admin?tab=content');
    await click(driver, row(title, 'Unpublish'));
    await waitForMessage(driver, 'is a draft again.');
    await open(driver, '/news');
    await visible(driver, testId('news'));
    assert.equal(await count(driver, By.xpath(`//h3/a[normalize-space()='${title}']`)), 0);
  });

  await runTest('PLT-SEL-09', 'Administrator creates and publishes a listing and moves an order', async (driver) => {
    const name = unique('Office Plant');
    const customer = await demoUser('orders');
    await addToCart(customer, 'Computer Repair');
    const order = await api('POST', '/shop/orders', customer.token, { method: 'paypal', paypalEmail: 'buyer@example.com' });
    await useSession(driver, await signIn('admin.demo@example.com'));
    await open(driver, '/admin');
    await visible(driver, testId('number-Registered users'));
    assert.ok(Number(await textOf(driver, testId('number-Completed orders'))) >= 5);
    await click(driver, tab('Listings'));
    await click(driver, button('New listing'));
    await fill(driver, field('Name'), name);
    await select(driver, field('Category'), 'Furniture');
    await select(driver, field('Type'), 'product');
    await fill(driver, field('Price ($)'), '12.50');
    await fill(driver, field('Pieces in stock'), '7');
    await fill(driver, field('Description'), 'Needs little water');
    await click(driver, button('Save listing'));
    await waitForMessage(driver, 'was created as a draft');
    await click(driver, row(name, 'Publish'));
    await waitForMessage(driver, 'is now published.');
    await click(driver, tab('Orders'));
    await fill(driver, placeholder('Receipt number or email'), order.receiptNumber);
    await click(driver, button('Find orders'));
    await waitForCount(driver, testId('order'), 1);
    await click(driver, button('Start processing'));
    await waitForMessage(driver, 'is now processing.');
    await click(driver, tab('Payments'));
    await visible(driver, testId('payment'));
    await click(driver, tab('Users'));
    await fill(driver, placeholder('Name or email'), 'sara.hassan');
    await click(driver, button('Find users'));
    await waitForCount(driver, testId('user'), 1);
    await open(driver, `/shop?q=${encodeURIComponent(name)}`);
    await waitForText(driver, By.css('[data-testid=product] h2'), name);
  });

  await runTest('PLT-SEL-10', 'Customer sees no administration', async (driver) => {
    await useSession(driver, await signIn('sara.hassan@example.com'));
    await open(driver, '/admin');
    await waitForMessage(driver, 'You are not allowed to see this page.');
    assert.equal(await count(driver, By.xpath("//nav//a[normalize-space()='Admin']")), 0);
    assert.equal(await count(driver, By.css('[role=tab]')), 0);
  });

  await runTest('PLT-SEL-11', 'Home page shows news and listings and starts a search', async (driver) => {
    await open(driver, '/');
    await visible(driver, testId('group-featured'));
    await visible(driver, testId('news'));
    await fill(driver, label('Search the marketplace'), 'design');
    await click(driver, button('Search the shop'));
    await waitForText(driver, testId('result-count'), 'results');
    await visible(driver, By.xpath("//h2/a[normalize-space()='Logo Design']"));
  });

  await runTest('PLT-SEL-12', 'Pages fit on a phone without scrolling sideways', async (driver) => {
    const user = await signIn('admin.demo@example.com');
    await addToCart(user, 'Webcam');
    await useSession(driver, user);
    const size = await driver.manage().window().getRect();
    try {
      await driver.sendDevToolsCommand('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      const wide = [];
      for (const page of ['/', '/shop', `/shop/${await listingId('Webcam')}`, '/cart', '/orders', '/profile', '/news', '/notifications', '/community', '/admin', '/admin?tab=listings', '/admin?tab=orders', '/admin?tab=content']) {
        await open(driver, page);
        await driver.sleep(700); // the data of the page changes its width, and there is no common sign that it arrived
        const extra = await driver.executeScript('return document.documentElement.scrollWidth - window.innerWidth;');
        if (extra > 1) wide.push(`${page} is ${extra}px too wide`);
      }
      assert.deepEqual(wide, []);
    } finally {
      await driver.sendDevToolsCommand('Emulation.clearDeviceMetricsOverride', {});
      await driver.manage().window().setRect(size);
    }
  });

  await finish('platform');
})();
