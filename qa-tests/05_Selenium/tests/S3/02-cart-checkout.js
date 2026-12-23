// S3 - Ahmed Tamer - Module: Cart and Checkout
const {
  assert, By, open, button, placeholder, testId, fill, click, textOf, visible, waitForMessage, waitForCount, waitForText,
  api, demoUser, addToCart, useSession, runTest, finish,
} = require('../../helpers');

const PRO_PLAN = 'Pro Plan (1 month)'; // $49.00
const line = testId('cart-line');
const more = By.css(`[aria-label="More ${PRO_PLAN}"]`);
const less = By.css(`[aria-label="Less ${PRO_PLAN}"]`);

// Opens the cart page of a new user with these products: [name, quantity].
async function openCart(driver, ...products) {
  const user = await demoUser('cart');
  for (const [name, quantity] of products) await addToCart(user, name, quantity);
  await useSession(driver, user);
  await open(driver, '/cart');
  return user;
}

async function applyCoupon(driver, code) {
  await fill(driver, placeholder('Coupon code'), code);
  await click(driver, button('Apply coupon'));
}

async function payWithPaypal(driver, email) {
  await click(driver, By.css('input[name=method][value=paypal]'));
  await fill(driver, placeholder('PayPal sandbox email'), email);
  await click(driver, By.xpath("//button[starts-with(normalize-space(),'Pay ')]"));
}

(async function cartTests() {
  console.log('\n=== S3 / CART AND CHECKOUT ===');

  await runTest('S3-SEL-11', 'Product is added from the shop page', async (driver) => {
    const user = await demoUser('cart');
    await useSession(driver, user);
    await open(driver, '/shop');
    await click(driver, By.xpath(`//section[h2[normalize-space()='${PRO_PLAN}']]//button[normalize-space()='Add to cart']`));
    await waitForMessage(driver, `"${PRO_PLAN}" was added to your cart.`);
    assert.equal((await api('GET', '/shop/cart', user.token)).lines[0].quantity, 1);
  });

  await runTest('S3-SEL-12', 'Plus button raises the quantity and the total', async (driver) => {
    await openCart(driver, [PRO_PLAN, 1]);
    await click(driver, more);
    await waitForText(driver, testId('subtotal'), '$98.00');
    assert.equal(await textOf(driver, testId('total')), '$111.72');
  });

  await runTest('S3-SEL-13', 'Minus button at quantity 1 removes the product', async (driver) => {
    await openCart(driver, [PRO_PLAN, 1]);
    await click(driver, less);
    await waitForText(driver, testId('empty-cart'), 'Your cart is empty.');
  });

  await runTest('S3-SEL-14', 'Remove takes out only the chosen product', async (driver) => {
    await openCart(driver, [PRO_PLAN, 1], ['Team Plan (1 month)', 1]);
    await click(driver, By.xpath(`//tr[td[normalize-space()='${PRO_PLAN}']]//button[normalize-space()='Remove']`));
    await waitForCount(driver, line, 1);
    await waitForText(driver, line, 'Team Plan (1 month)');
  });

  await runTest('S3-SEL-15', 'SAVE10 takes 10 percent off before tax', async (driver) => {
    await openCart(driver, [PRO_PLAN, 1]);
    await applyCoupon(driver, 'SAVE10');
    await waitForText(driver, testId('discount'), '-$4.90');
    assert.equal(await textOf(driver, testId('tax')), '$6.17');
    assert.equal(await textOf(driver, testId('total')), '$50.27');
  });

  await runTest('S3-SEL-16', 'Expired coupon is refused', async (driver) => {
    await openCart(driver, [PRO_PLAN, 1]);
    await applyCoupon(driver, 'SUMMER24');
    await waitForMessage(driver, 'This coupon has expired');
    assert.equal(await textOf(driver, testId('total')), '$55.86');
  });

  await runTest('S3-SEL-17', 'WELCOME5 below its minimum order of $20.00 is refused', async (driver) => {
    await openCart(driver, ['Software Testing Handbook', 1]);
    await applyCoupon(driver, 'WELCOME5');
    await waitForMessage(driver, 'This coupon needs an order of at least $20.00');
  });

  await runTest('S3-SEL-18', 'Plus button at quantity 20 is refused', async (driver) => {
    await openCart(driver, [PRO_PLAN, 20]);
    await click(driver, more);
    await waitForMessage(driver, 'quantity must not be greater than 20');
    assert.equal(await textOf(driver, testId('subtotal')), '$980.00');
  });

  await runTest('S3-SEL-19', 'PayPal checkout shows the receipt and empties the cart', async (driver) => {
    await openCart(driver, [PRO_PLAN, 1]);
    await payWithPaypal(driver, 'buyer@example.com');
    await waitForText(driver, testId('receipt-total'), '$55.86');
    await open(driver, '/cart');
    await visible(driver, testId('empty-cart'));
  });

  await runTest('S3-SEL-20', 'Refused PayPal payment keeps the cart', async (driver) => {
    await openCart(driver, [PRO_PLAN, 2]);
    await payWithPaypal(driver, 'declined@example.com');
    await waitForMessage(driver, 'Payment failed:');
    await driver.navigate().refresh();
    await waitForText(driver, testId('subtotal'), '$98.00');
  });

  await finish('S3-cart-checkout');
})();
