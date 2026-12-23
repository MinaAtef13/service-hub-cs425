// S4 - Youssef Mohamed - Module: Social Features (Community)
const path = require('path');
const {
  assert, By, open, button, placeholder, testId, fill, click, valueOf, count, visible, waitForMessage, waitForCount, waitForText,
  api, unique, demoUser, useSession, runTest, finish,
} = require('../../helpers');

const postBox = placeholder('What is new?');
const inPost = (text, rest = '') => By.xpath(`//section[@data-testid='post'][p[normalize-space()='${text}']]${rest}`);

async function openCommunity(driver) {
  const user = await demoUser('member');
  await useSession(driver, user);
  await open(driver, '/community');
  await visible(driver, postBox);
  return user;
}
const publish = (user, body) => api('POST', '/social/posts', user.token, { body });

(async function communityTests() {
  console.log('\n=== S4 / SOCIAL FEATURES ===');

  await runTest('S4-SEL-11', 'Post box is empty again after publishing', async (driver) => {
    await openCommunity(driver);
    const text = unique('Post');
    await fill(driver, postBox, text);
    await click(driver, button('Publish'));
    await waitForMessage(driver, 'Post published.');
    await visible(driver, inPost(text));
    assert.equal(await valueOf(driver, postBox), '');
  });

  await runTest('S4-SEL-12', 'Picture is shown inside the post', async (driver) => {
    await openCommunity(driver);
    const text = unique('Picture post');
    await (await visible(driver, testId('post-file'))).sendKeys(path.join(__dirname, '..', '..', 'test-data', 'picture.png'));
    await fill(driver, postBox, text);
    await click(driver, button('Publish'));
    const image = await visible(driver, inPost(text, "//img[@alt='Attached to the post']"));
    await driver.wait(() => driver.executeScript('return arguments[0].naturalWidth === 96;', image), 5000);
  });

  await runTest('S4-SEL-13', 'Cancelled edit keeps the old text', async (driver) => {
    const user = await demoUser('member');
    const text = unique('Original');
    await publish(user, text);
    await useSession(driver, user);
    await open(driver, '/community');
    await click(driver, inPost(text, "//button[normalize-space()='Edit']"));
    await fill(driver, By.css('[aria-label="Edit post"]'), 'Changed text');
    await click(driver, button('Cancel'));
    await visible(driver, inPost(text));
  });

  await runTest('S4-SEL-14', 'Second click on Like takes the like back', async (driver) => {
    const text = unique('Likes');
    await publish(await demoUser('author'), text);
    await openCommunity(driver);
    const like = inPost(text, "//button[@data-testid='like']");
    await click(driver, like);
    await waitForText(driver, like, 'Unlike (1)');
    await click(driver, like);
    await waitForText(driver, like, 'Like (0)');
  });

  await runTest('S4-SEL-15', 'Posts of other users have no Edit and Delete buttons', async (driver) => {
    const text = unique('Foreign');
    await publish(await demoUser('author'), text);
    await openCommunity(driver);
    await visible(driver, inPost(text));
    assert.equal(await count(driver, inPost(text, "//button[normalize-space()='Edit' or normalize-space()='Delete']")), 0);
  });

  await runTest('S4-SEL-16', 'Post search shows only matching posts', async (driver) => {
    const author = await demoUser('author');
    const text = unique('Findme');
    await publish(author, text);
    await publish(author, unique('Other'));
    await openCommunity(driver);
    await fill(driver, placeholder('Search posts'), text);
    await click(driver, button('Search posts'));
    await waitForCount(driver, testId('post'), 1);
    await visible(driver, inPost(text));
  });

  await runTest('S4-SEL-17', 'Comment appears under the post with its author', async (driver) => {
    const text = unique('Discuss');
    await publish(await demoUser('author'), text);
    const user = await openCommunity(driver);
    await fill(driver, inPost(text, "//input[@placeholder='Write a comment']"), 'Well done');
    await click(driver, inPost(text, "//button[normalize-space()='Comment']"));
    await waitForText(driver, inPost(text, "//div[@data-testid='comment']"), `${user.email} Well done`);
  });

  await runTest('S4-SEL-18', 'Sent friend request is shown as pending', async (driver) => {
    const friend = await demoUser('friend');
    await openCommunity(driver);
    await fill(driver, placeholder("Friend's email"), friend.email);
    await click(driver, button('Send request'));
    await waitForMessage(driver, 'Friend request sent.');
    await waitForText(driver, testId('outgoing'), `${friend.email} pending`);
  });

  await runTest('S4-SEL-19', 'Accepted friend request becomes a friend', async (driver) => {
    const sender = await demoUser('sender');
    const user = await demoUser('member');
    await api('POST', '/social/friends', sender.token, { email: user.email });
    await useSession(driver, user);
    await open(driver, '/community');
    await waitForText(driver, testId('incoming'), `${sender.email} wants to connect`);
    await click(driver, button('Accept'));
    await waitForText(driver, testId('friend'), sender.email);
    await waitForCount(driver, testId('incoming'), 0);
  });

  await runTest('S4-SEL-20', 'Friend request to the own email is refused', async (driver) => {
    const user = await openCommunity(driver);
    await fill(driver, placeholder("Friend's email"), user.email);
    await click(driver, button('Send request'));
    await waitForMessage(driver, 'You cannot add yourself');
    assert.equal(await count(driver, testId('outgoing')), 0);
  });

  await finish('S4-community');
})();
