// S1 - Moaz Moatasem - Module: Payment
const {
  assert, By, open, button, placeholder, testId, fill, click, valueOf, textOf,
  waitForMessage, waitForText, assertBlockedByBrowser, api, demoUser, addToCart, useSession, runTest, finish,
} = require('../../helpers');

const VISA = '4242424242424242'; // published sandbox card: no real money can move
const orderStatus = testId('order-status');
const refundReason = placeholder('Refund reason');

// Opens the cart page of a new user who has one Team Plan in the cart.
async function openPayment(driver) {
  const user = await demoUser('payment');
  await addToCart(user, 'Team Plan (1 month)');
  await useSession(driver, user);
  await open(driver, '/cart');
}

async function payByCard(driver, { number = VISA, month = '12', year = '2030', cvc = '123' } = {}) {
  await fill(driver, placeholder('Card number'), number);
  await fill(driver, placeholder('MM'), month);
  await fill(driver, placeholder('YYYY'), year);
  await fill(driver, placeholder('CVC'), cvc);
  await click(driver, By.xpath("//button[starts-with(normalize-space(),'Pay ')]"));
}

// Opens the receipt of an order that is already paid.
async function openPaidOrder(driver) {
  const user = await demoUser('payment');
  await addToCart(user, 'Team Plan (1 month)');
  const order = await api('POST', '/shop/orders', user.token, { method: 'paypal', paypalEmail: 'buyer@example.com' });
  await useSession(driver, user);
  await open(driver, `/orders?id=${order._id}`);
}

(async function paymentTests() {
  console.log('\n=== S1 / PAYMENT ===');
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  await runTest('S1-SEL-11', 'Expiry month 0 is refused (just below the minimum)', async (driver) => {
    await openPayment(driver);
    await payByCard(driver, { month: '0' });
    await waitForMessage(driver, 'expMonth must not be less than 1');
  });

  await runTest('S1-SEL-12', 'Expiry month 1 is accepted (at the minimum)', async (driver) => {
    await openPayment(driver);
    await payByCard(driver, { month: '1' });
    await waitForText(driver, orderStatus, 'paid');
  });

  await runTest('S1-SEL-13', 'Card that expired last month is refused', async (driver) => {
    await openPayment(driver);
    await payByCard(driver, { month: String(lastMonth.getMonth() + 1), year: String(lastMonth.getFullYear()) });
    await waitForMessage(driver, 'Payment failed: Your card has expired');
  });

  await runTest('S1-SEL-14', 'Card that expires this month is accepted', async (driver) => {
    await openPayment(driver);
    await payByCard(driver, { month: String(now.getMonth() + 1), year: String(now.getFullYear()) });
    await waitForText(driver, orderStatus, 'paid');
  });

  await runTest('S1-SEL-15', 'Card number of 20 digits is refused (just above the maximum)', async (driver) => {
    await openPayment(driver);
    await payByCard(driver, { number: '42424242424242424242' });
    await waitForMessage(driver, 'card number must be 13 to 19 digits');
  });

  await runTest('S1-SEL-16', 'Card number written with spaces is accepted', async (driver) => {
    await openPayment(driver);
    await payByCard(driver, { number: '4242 4242 4242 4242' });
    await waitForText(driver, testId('receipt'), 'card ending 4242');
  });

  await runTest('S1-SEL-17', 'CVC of 5 digits is refused (just above the maximum)', async (driver) => {
    await openPayment(driver);
    await payByCard(driver, { cvc: '12345' });
    await waitForMessage(driver, 'CVC must be 3 or 4 digits');
  });

  await runTest('S1-SEL-18', 'Paid order can be refunded from the receipt', async (driver) => {
    await openPaidOrder(driver);
    await fill(driver, refundReason, 'Ordered the wrong plan');
    await click(driver, button('Request refund'));
    await waitForMessage(driver, 'Your order was refunded.');
    await waitForText(driver, orderStatus, 'refunded');
  });

  await runTest('S1-SEL-19', 'Refund reason stops at 300 characters', async (driver) => {
    await openPaidOrder(driver);
    await fill(driver, refundReason, 'r'.repeat(301));
    assert.equal((await valueOf(driver, refundReason)).length, 300);
    await click(driver, button('Request refund'));
    await waitForMessage(driver, 'Your order was refunded.');
  });

  await runTest('S1-SEL-20', 'Refund without a reason is blocked', async (driver) => {
    await openPaidOrder(driver);
    await click(driver, button('Request refund'));
    await assertBlockedByBrowser(driver, refundReason);
    assert.equal(await textOf(driver, orderStatus), 'paid');
  });

  await finish('S1-payment');
})();
