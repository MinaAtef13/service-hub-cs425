// S4 - Youssef Mohamed - Module: User Profile
const path = require('path');
const {
  assert, By, open, button, placeholder, testId, fill, click, valueOf, textOf, count, visible, waitForMessage, waitForText,
  assertBlockedByBrowser, demoUser, registeredUser, useSession, runTest, finish,
} = require('../../helpers');

const name = placeholder('Name');
const phone = placeholder('Phone');
const file = (fileName) => path.join(__dirname, '..', '..', 'test-data', fileName);

async function openProfile(driver) {
  const user = await registeredUser('Youssef');
  await useSession(driver, user);
  await open(driver, '/profile');
  await waitForText(driver, testId('email'), user.email.toLowerCase());
  return user;
}

(async function profileTests() {
  console.log('\n=== S4 / USER PROFILE ===');

  await runTest('S4-SEL-01', 'Profile page shows the registered name and email', async (driver) => {
    const user = await openProfile(driver);
    assert.equal(await valueOf(driver, name), 'Youssef');
    assert.equal(await textOf(driver, testId('email')), user.email.toLowerCase());
  });

  await runTest('S4-SEL-02', 'New name is kept after a reload', async (driver) => {
    await openProfile(driver);
    await fill(driver, name, 'Youssef Mohamed');
    await click(driver, button('Save profile'));
    await waitForMessage(driver, 'Profile saved.');
    await open(driver, '/profile');
    assert.equal(await valueOf(driver, name), 'Youssef Mohamed');
  });

  await runTest('S4-SEL-03', 'Name field stops at 80 characters', async (driver) => {
    await openProfile(driver);
    await fill(driver, name, 'n'.repeat(81));
    assert.equal((await valueOf(driver, name)).length, 80);
  });

  await runTest('S4-SEL-04', 'Profile without a name is blocked', async (driver) => {
    await openProfile(driver);
    await fill(driver, name, '');
    await click(driver, button('Save profile'));
    await assertBlockedByBrowser(driver, name);
  });

  await runTest('S4-SEL-05', 'Phone number with letters is refused', async (driver) => {
    await openProfile(driver);
    await fill(driver, phone, '0100ABC4567');
    await click(driver, button('Save profile'));
    await waitForMessage(driver, 'phone must be 7 to 20 digits');
  });

  await runTest('S4-SEL-06', 'International phone number with a plus sign is saved', async (driver) => {
    await openProfile(driver);
    await fill(driver, phone, '+201001234567');
    await click(driver, button('Save profile'));
    await waitForMessage(driver, 'Profile saved.');
    await open(driver, '/profile');
    assert.equal(await valueOf(driver, phone), '+201001234567');
  });

  await runTest('S4-SEL-07', 'PNG picture is uploaded and shown', async (driver) => {
    await openProfile(driver);
    assert.equal(await count(driver, testId('avatar')), 0);
    await (await visible(driver, testId('avatar-file'))).sendKeys(file('picture.png'));
    await waitForMessage(driver, 'Profile saved.');
    const avatar = await visible(driver, testId('avatar'));
    assert.equal(await driver.executeScript('return arguments[0].naturalWidth;', avatar), 96);
  });

  await runTest('S4-SEL-08', 'Text file with a .png name is refused', async (driver) => {
    await openProfile(driver);
    await (await visible(driver, testId('avatar-file'))).sendKeys(file('text-file.png'));
    await waitForMessage(driver, 'The picture must be a PNG or JPEG image');
    assert.equal(await count(driver, testId('avatar')), 0);
  });

  await runTest('S4-SEL-09', 'Wrong current password cannot change the password', async (driver) => {
    await openProfile(driver);
    await fill(driver, placeholder('Current password'), 'NotMine123');
    await fill(driver, placeholder('New password'), 'BrandNew123');
    await click(driver, button('Change password'));
    await waitForMessage(driver, 'Current password is wrong');
  });

  await runTest('S4-SEL-10', 'Demo login is told that it has no profile', async (driver) => {
    await useSession(driver, await demoUser('demo'));
    await open(driver, '/profile');
    await waitForMessage(driver, 'This is a demo login without a profile. Sign up to get one.');
    assert.equal(await count(driver, By.css('main form')), 0);
  });

  await finish('S4-profile');
})();
