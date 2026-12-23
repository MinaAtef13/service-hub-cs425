// S2 - Alhuesin Ahmed - Module: Chat
const {
  assert, By, open, button, placeholder, fill, click, visible, valueOf, count, waitForMessage, waitForCount,
  api, unique, demoUser, useSession, runTest, finish,
} = require('../../helpers');

const CHAT_ADMIN = 'max@msa.com'; // named as chat admin in the application code
const messageBox = placeholder('Message');
const channelButton = (name) => By.xpath(`//aside//button[normalize-space()='# ${name}']`);
const heading = (name) => By.xpath(`//h2[normalize-space()='# ${name}']`);
const messageOf = (email, text) => By.xpath(`//div[@class='item'][b[normalize-space()='${email}']]/div[normalize-space()='${text}']`);

// Opens a new channel as a new user.
async function openChat(driver, before = async () => {}) {
  const user = await demoUser('chat');
  const name = unique('channel');
  const channel = await api('POST', '/chat/channels', user.token, { name });
  await before(user, channel);
  await useSession(driver, user);
  await open(driver, '/chat/live');
  await click(driver, channelButton(name));
  await visible(driver, heading(name));
  return { user, name, channel };
}
const say = (user, channel, body) => api('POST', `/chat/channels/${channel._id}/messages`, user.token, { body });

(async function chatTests() {
  console.log('\n=== S2 / CHAT ===');

  await runTest('S2-SEL-11', 'New channel is created and opened', async (driver) => {
    await openChat(driver);
    const name = unique('planning');
    await fill(driver, placeholder('Name'), name);
    await click(driver, button('Create'));
    await visible(driver, heading(name));
  });

  await runTest('S2-SEL-12', 'Channel name of only spaces keeps Create disabled', async (driver) => {
    await openChat(driver);
    await fill(driver, placeholder('Name'), '   ');
    assert.equal(await (await visible(driver, button('Create'))).isEnabled(), false);
    await fill(driver, placeholder('Name'), 'a');
    assert.equal(await (await visible(driver, button('Create'))).isEnabled(), true);
  });

  await runTest('S2-SEL-13', 'Sent message shows the email of the sender', async (driver) => {
    const { user } = await openChat(driver);
    await fill(driver, messageBox, 'Good morning team');
    await click(driver, button('Send'));
    await visible(driver, messageOf(user.email, 'Good morning team'));
  });

  await runTest('S2-SEL-14', 'Message box stops at 1000 characters', async (driver) => {
    await openChat(driver);
    await fill(driver, messageBox, 'm'.repeat(1001));
    assert.equal((await valueOf(driver, messageBox)).length, 1000);
  });

  await runTest('S2-SEL-15', 'Message of only spaces is not sent', async (driver) => {
    const { user } = await openChat(driver);
    await fill(driver, messageBox, '    ');
    await click(driver, button('Send'));
    await fill(driver, messageBox, 'Real message');
    await click(driver, button('Send'));
    await visible(driver, messageOf(user.email, 'Real message'));
    assert.equal(await count(driver, By.xpath(`//div[@class='item'][b[normalize-space()='${user.email}']]`)), 1);
  });

  await runTest('S2-SEL-16', 'Message of another user arrives without a reload', async (driver) => {
    const { channel } = await openChat(driver);
    const other = await demoUser('colleague');
    await say(other, channel, 'Are you there?');
    await visible(driver, messageOf(other.email, 'Are you there?'));
  });

  await runTest('S2-SEL-17', 'Sixth message within 10 seconds is refused and its text is kept', async (driver) => {
    const { user, channel } = await openChat(driver);
    await fill(driver, messageBox, 'Message 6');
    await Promise.all([1, 2, 3, 4, 5].map((number) => say(user, channel, `Message ${number}`)));
    await click(driver, button('Send'));
    await waitForMessage(driver, 'at most 5 messages every 10 seconds');
    assert.equal(await valueOf(driver, messageBox), 'Message 6');
  });

  await runTest('S2-SEL-18', 'Muted user is told how long the mute lasts', async (driver) => {
    const admin = await demoUser('admin', CHAT_ADMIN);
    await openChat(driver, (user, channel) => api('POST', `/chat/channels/${channel._id}/mute`, admin.token, { email: user.email, minutes: 5 }));
    await fill(driver, messageBox, 'Can you read this?');
    await click(driver, button('Send'));
    await waitForMessage(driver, 'You can write again in 5 minute(s)');
  });

  await runTest('S2-SEL-19', 'Kicked user loses the open channel at once', async (driver) => {
    const admin = await demoUser('admin', CHAT_ADMIN);
    const { user, name, channel } = await openChat(driver);
    await api('POST', `/chat/channels/${channel._id}/kick`, admin.token, { email: user.email });
    await waitForMessage(driver, 'You were removed from this channel by a chat admin');
    await waitForCount(driver, channelButton(name), 0);
    assert.equal(await count(driver, messageBox), 0);
  });

  await runTest('S2-SEL-20', 'Logged-out visitor sees no channels', async (driver) => {
    await open(driver, '/chat/live');
    await visible(driver, By.xpath("//p[contains(.,'Log in first')]"));
    assert.equal(await count(driver, By.css('main aside')), 0);
  });

  await finish('S2-chat');
})();
