// S2 - Alhuesin Ahmed - Module: Content Management (Documents)
const {
  assert, By, open, button, placeholder, fill, click, valueOf, count, waitForMessage, waitForCount, waitForText,
  assertBlockedByBrowser, visible, api, unique, demoUser, useSession, runTest, finish,
} = require('../../helpers');

const title = placeholder('Document title');
const content = placeholder('Markdown content');
const row = (name) => By.xpath(`//div[@class='item'][b[normalize-space()='${name}']]`);
const rowButton = (name, text) => By.xpath(`//div[@class='item'][b[normalize-space()='${name}']]//button[normalize-space()='${text}']`);

// Opens the documents page as a new user. With `text`, the user already has one document.
async function openDocuments(driver, text) {
  const user = await demoUser('documents');
  const name = unique('Document');
  const document = text === undefined ? null : await api('POST', '/documents', user.token, { title: name, content: text });
  await useSession(driver, user);
  await open(driver, '/documents/live');
  return { user, name, document };
}

(async function documentTests() {
  console.log('\n=== S2 / CONTENT MANAGEMENT ===');

  await runTest('S2-SEL-01', 'New document appears in the list as version 1', async (driver) => {
    const { name } = await openDocuments(driver);
    await fill(driver, title, name);
    await fill(driver, content, 'First text');
    await click(driver, button('Create document'));
    await waitForText(driver, row(name), 'v1');
  });

  await runTest('S2-SEL-02', 'Title field stops at 150 characters', async (driver) => {
    await openDocuments(driver);
    await fill(driver, title, 't'.repeat(151));
    assert.equal((await valueOf(driver, title)).length, 150);
  });

  await runTest('S2-SEL-03', 'Document without a title is blocked', async (driver) => {
    await openDocuments(driver);
    await fill(driver, content, 'Text without a title');
    await click(driver, button('Create document'));
    await assertBlockedByBrowser(driver, title);
  });

  await runTest('S2-SEL-04', 'Document without content is blocked', async (driver) => {
    await openDocuments(driver);
    await fill(driver, title, 'Title without content');
    await click(driver, button('Create document'));
    await assertBlockedByBrowser(driver, content);
  });

  await runTest('S2-SEL-05', 'Edit loads the saved title and content', async (driver) => {
    const { name } = await openDocuments(driver, 'Saved text');
    await click(driver, rowButton(name, 'Edit'));
    await visible(driver, button('Save changes'));
    assert.equal(await valueOf(driver, title), name);
    assert.equal(await valueOf(driver, content), 'Saved text');
  });

  await runTest('S2-SEL-06', 'Saved change raises the version to 2', async (driver) => {
    const { name, user, document } = await openDocuments(driver, 'Old text');
    await click(driver, rowButton(name, 'Edit'));
    await visible(driver, button('Save changes'));
    await fill(driver, content, 'New text');
    await click(driver, button('Save changes'));
    await waitForText(driver, row(name), 'v2');
    assert.equal((await api('GET', `/documents/${document._id}`, user.token)).content, 'New text');
  });

  await runTest('S2-SEL-07', 'Cancel edit clears the form and keeps the document', async (driver) => {
    const { name } = await openDocuments(driver, 'Text to keep');
    await click(driver, rowButton(name, 'Edit'));
    await click(driver, button('Cancel edit'));
    await visible(driver, button('Create document'));
    assert.equal(await valueOf(driver, title), '');
    await waitForText(driver, row(name), 'v1');
  });

  await runTest('S2-SEL-08', 'Document of another user cannot be deleted', async (driver) => {
    const author = await demoUser('author');
    const name = unique('Foreign');
    await api('POST', '/documents', author.token, { title: name, content: 'Text' });
    await openDocuments(driver);
    await click(driver, rowButton(name, 'Delete'));
    await waitForMessage(driver, 'Only the author can delete this document');
    assert.equal(await count(driver, row(name)), 1);
  });

  await runTest('S2-SEL-09', 'Activity feed shows the new document without a reload', async (driver) => {
    const { name } = await openDocuments(driver);
    await fill(driver, title, name);
    await fill(driver, content, 'Text');
    await click(driver, button('Create document'));
    await waitForCount(driver, By.xpath(`//div[@class='item'][contains(.,'${name} was created')]`), 1);
  });

  await runTest('S2-SEL-10', 'Save conflict shows a readable message', async (driver) => {
    const { name, user, document } = await openDocuments(driver, 'Text');
    await click(driver, rowButton(name, 'Edit'));
    await visible(driver, button('Save changes'));
    await api('PATCH', `/documents/${document._id}`, user.token, { content: 'Saved by somebody else', version: 1 });
    await click(driver, button('Save changes'));
    await waitForMessage(driver, 'Somebody changed this document');
    assert.equal(await (await visible(driver, By.css('main [role=status]'))).getText(), 'Somebody changed this document. Open it again before you save.');
  });

  await finish('S2-documents');
})();
