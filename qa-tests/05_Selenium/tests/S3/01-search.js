// S3 - Ahmed Tamer - Module: Product Search
const {
  assert, By, TIMEOUT, open, button, placeholder, testId, fill, click, select, valueOf, visible, runTest, finish,
} = require('../../helpers');

const keyword = placeholder('Search products');
const maxPrice = placeholder('Max price ($)');
const ALL = [
  'Limited Edition Mug', 'Mechanical Keyboard', 'Meeting Webcam', 'Pro Plan (1 month)',
  'Scrum Handbook', 'Software Testing Handbook', 'Team Plan (1 month)', 'Wireless Mouse',
];

// Waits until the page lists exactly these products, in this order.
async function waitForProducts(driver, expected) {
  let names = [];
  await driver.wait(async () => {
    names = await driver.executeScript("return [...document.querySelectorAll('[data-testid=product] h2')].map((e) => e.innerText);");
    return JSON.stringify(names) === JSON.stringify(expected);
  }, TIMEOUT).catch(() => assert.deepEqual(names, expected));
}

async function openShop(driver) {
  await open(driver, '/shop');
  await waitForProducts(driver, ALL);
}

async function search(driver, text) {
  await fill(driver, keyword, text);
  await click(driver, button('Search'));
}

(async function searchTests() {
  console.log('\n=== S3 / PRODUCT SEARCH ===');

  await runTest('S3-SEL-01', 'Visitor sees the whole catalogue without logging in', async (driver) => {
    await openShop(driver);
  });

  await runTest('S3-SEL-02', 'Keyword in capital letters finds the product', async (driver) => {
    await openShop(driver);
    await search(driver, 'KEYBOARD');
    await waitForProducts(driver, ['Mechanical Keyboard']);
  });

  await runTest('S3-SEL-03', 'Part of a word finds every matching product', async (driver) => {
    await openShop(driver);
    await search(driver, 'handb');
    await waitForProducts(driver, ['Scrum Handbook', 'Software Testing Handbook']);
  });

  await runTest('S3-SEL-04', 'Keyword and category are combined', async (driver) => {
    await openShop(driver);
    await select(driver, By.css('[aria-label="Category"]'), 'books');
    await search(driver, 'test');
    await waitForProducts(driver, ['Software Testing Handbook']);
  });

  await runTest('S3-SEL-05', 'Maximum price equal to a price includes the product', async (driver) => {
    await openShop(driver);
    await fill(driver, maxPrice, '24.99');
    await search(driver, 'mouse');
    await waitForProducts(driver, ['Wireless Mouse']);
  });

  await runTest('S3-SEL-06', 'Maximum price one cent below a price leaves the product out', async (driver) => {
    await openShop(driver);
    await fill(driver, maxPrice, '24.98');
    await search(driver, 'mouse');
    await waitForProducts(driver, []);
  });

  await runTest('S3-SEL-07', 'Sort by price from low to high', async (driver) => {
    await openShop(driver);
    await select(driver, By.css('[aria-label="Sort by"]'), 'price_asc');
    await click(driver, button('Search'));
    await waitForProducts(driver, [
      'Limited Edition Mug', 'Scrum Handbook', 'Software Testing Handbook', 'Wireless Mouse',
      'Team Plan (1 month)', 'Pro Plan (1 month)', 'Meeting Webcam', 'Mechanical Keyboard',
    ]);
  });

  await runTest('S3-SEL-08', 'Search without a match shows a message', async (driver) => {
    await openShop(driver);
    await search(driver, 'zzzz-no-product');
    assert.equal(await (await visible(driver, testId('no-results'))).getText(), 'No products match your search.');
  });

  await runTest('S3-SEL-09', 'Search field stops at 100 characters', async (driver) => {
    await openShop(driver);
    await fill(driver, keyword, 'k'.repeat(101));
    assert.equal((await valueOf(driver, keyword)).length, 100);
  });

  await runTest('S3-SEL-10', 'Clearing the keyword brings the catalogue back', async (driver) => {
    await openShop(driver);
    await search(driver, 'webcam');
    await waitForProducts(driver, ['Meeting Webcam']);
    await search(driver, '');
    await waitForProducts(driver, ALL);
  });

  await finish('S3-search');
})();
