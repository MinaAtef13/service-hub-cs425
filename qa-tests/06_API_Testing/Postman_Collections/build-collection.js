// Writes ServiceHub.postman_collection.json: the same 80 API cases (same IDs) as the Jest tests.
//   node build-collection.js
// Every request prepares its own user and data in its pre-request script, so any request can be sent alone.
const fs = require("fs");
const path = require("path");

// ---------- setup steps: requests that the pre-request script sends first ----------
const demo = (prefix = "") => ({ method: "POST", url: "/auth/login", body: { email: `{{${prefix}email}}`, password: "password" }, save: { [`${prefix}token`]: "accessToken" } });
const admin = { method: "POST", url: "/auth/login", body: { email: "max@msa.com", password: "password" }, save: { adminToken: "accessToken" } };
const signup = [
  { method: "GET", url: "/auth/captcha", save: { captchaId: "captchaId" } },
  { method: "POST", url: "/auth/signup", body: { email: "{{email}}", name: "Youssef", password: "Passw0rd1", captchaId: "{{captchaId}}", captchaAnswer: "{{captchaAnswer}}" }, save: { token: "accessToken" } },
];
const as = (step, token = "token") => ({ ...step, token });
const product = (name) => ({ method: "GET", url: "/shop/public/products", find: name });
const addToCart = (quantity) => as({ method: "POST", url: "/shop/cart/items", body: { productId: "{{productId}}", quantity } });
const cart = (name, quantity) => [demo(), product(name), addToCart(quantity)];
const TEAM = "Team Plan (1 month)";
const PRO = "Pro Plan (1 month)";
const VISA = { number: "4242424242424242", expMonth: 12, expYear: 2030, cvc: "123" };
const order = as({ method: "POST", url: "/shop/orders", body: { method: "card", card: VISA }, save: { orderId: "_id" } });
const refundStep = as({ method: "POST", url: "/shop/orders/{{orderId}}/refund", body: { reason: "First request" } });
const newDocument = (body = {}) => as({ method: "POST", url: "/documents", body: { title: "API document", content: "Text", ...body }, save: { documentId: "_id" } });
const channel = as({ method: "POST", url: "/chat/channels", body: { name: "API channel" }, save: { channelId: "_id" } });
const message = (body) => as({ method: "POST", url: "/chat/channels/{{channelId}}/messages", body: { body } });
const post = as({ method: "POST", url: "/social/posts", body: { body: "API post" }, save: { postId: "_id" } });

// ---------- cases ----------
const messageHas = (text) => `pm.expect([data.message].flat().join(", ")).to.include(${JSON.stringify(text)});`;
const pay = (card) => ({ method: "POST", url: "/shop/orders", body: { method: "card", card: { ...VISA, ...card } } });
const text = (length, letter) => `pm.variables.set("text", "${letter}".repeat(${length}));`;

const folders = [
  { name: "S1 - Moaz Moatasem - Login", cases: [
    ["S1-API-01", "Valid demo login returns a token", { method: "POST", url: "/auth/login", body: { email: "{{email}}", password: "password" }, auth: false }, 201,
      ["pm.expect(data.user.email).to.eql(pm.variables.get('email'));", "pm.expect(data.accessToken.split('.')).to.have.lengthOf(3);"]],
    ["S1-API-02", "Registered account logs in with its own password", { method: "POST", url: "/auth/login", body: { email: "{{email}}", password: "Passw0rd1" }, auth: false, setup: signup }, 201,
      ["pm.expect(data.user.email).to.eql(pm.variables.get('email'));"]],
    ["S1-API-03", "A token from login is accepted by the verify endpoint", { method: "POST", url: "/auth/verify", setup: [demo()] }, 201, ["pm.expect(data.email).to.eql(pm.variables.get('email'));"]],
    ["S1-API-04", "Password of 5 characters is refused (just below the minimum of 6)", { method: "POST", url: "/auth/login", body: { email: "{{email}}", password: "abcde" }, auth: false }, 400, [messageHas("password must be longer than or equal to 6 characters")]],
    ["S1-API-05", "Wrong password of 6 characters passes validation and is refused as wrong (at the minimum)", { method: "POST", url: "/auth/login", body: { email: "{{email}}", password: "abcdef" }, auth: false }, 401, [messageHas("Wrong email or password")]],
    ["S1-API-06", "CAPTCHA challenge can be requested for a locked login", { method: "GET", url: "/auth/captcha", auth: false }, 200, ["pm.expect(data.captchaId).to.match(/^[a-f0-9]{24}$/);", "pm.expect(data.question).to.match(/^What is \\d+ \\+ \\d+\\?$/);"]],
    ["S1-API-07", "Email without a domain is refused", { method: "POST", url: "/auth/login", body: { email: "moaz@", password: "password" }, auth: false }, 400, [messageHas("email must be an email")]],
    ["S1-API-08", "Missing password is refused", { method: "POST", url: "/auth/login", body: { email: "{{email}}" }, auth: false }, 400, [messageHas("password must be a string")]],
    ["S1-API-09", "Verify without a token is unauthorized", { method: "POST", url: "/auth/verify", auth: false }, 401, [messageHas("Bearer token required")]],
    ["S1-API-10", "Attempt after 3 failed logins needs a CAPTCHA, even with the right password", { method: "POST", url: "/auth/login", body: { email: "{{email}}", password: "Passw0rd1" }, auth: false,
      setup: [...signup, ...[1, 2, 3].map(() => ({ method: "POST", url: "/auth/login", body: { email: "{{email}}", password: "Wrong0000" }, expect: 401 }))] }, 428, ["pm.expect(data.captchaRequired).to.eql(true);"]],
  ] },
  { name: "S1 - Moaz Moatasem - Payment", cases: [
    ["S1-API-11", "Valid sandbox card pays the order", { ...pay(), setup: cart(TEAM, 1) }, 201, ["pm.expect(data.status).to.eql('paid');", "pm.expect(data.total).to.eql(3306);", "pm.expect(data.receiptNumber).to.match(/^SH-/);"]],
    ["S1-API-12", "Paid order appears in the order list of the user", { method: "GET", url: "/shop/orders", setup: [...cart(TEAM, 1), order] }, 200, ["pm.expect(data.map((item) => item._id)).to.eql([pm.variables.get('orderId')]);"]],
    ["S1-API-13", "Order shows only the last 4 digits of the card", { method: "GET", url: "/shop/orders/{{orderId}}", setup: [...cart(TEAM, 1), order] }, 200, ["pm.expect(data.paymentLabel).to.eql('card ending 4242');", "pm.expect(pm.response.text()).to.not.include('4242424242424242');"]],
    ["S1-API-14", "Card number of 12 digits is refused (just below the minimum of 13)", { ...pay({ number: "424242424242" }), setup: cart(TEAM, 1) }, 400, [messageHas("card number must be 13 to 19 digits")]],
    ["S1-API-15", "Card number of 13 digits has a valid format but is no sandbox card (at the minimum)", { ...pay({ number: "4242424242424" }), setup: cart(TEAM, 1) }, 402, [messageHas("Only sandbox test cards are accepted")]],
    ["S1-API-16", "Card number of 19 digits has a valid format but is no sandbox card (at the maximum)", { ...pay({ number: "4242424242424242424" }), setup: cart(TEAM, 1) }, 402, [messageHas("Only sandbox test cards are accepted")]],
    ["S1-API-17", "Expiry year 1999 is refused (just below the minimum of 2000)", { ...pay({ expYear: 1999 }), setup: cart(TEAM, 1) }, 400, [messageHas("expYear must not be less than 2000")]],
    ["S1-API-18", "Paid order can be refunded", { method: "POST", url: "/shop/orders/{{orderId}}/refund", body: { reason: "Bought by mistake" }, setup: [...cart(TEAM, 1), order] }, 200, ["pm.expect(data.status).to.eql('refunded');", "pm.expect(data.refundReason).to.eql('Bought by mistake');"]],
    ["S1-API-19", "Second refund of the same order is refused", { method: "POST", url: "/shop/orders/{{orderId}}/refund", body: { reason: "Second request" }, setup: [...cart(TEAM, 1), order, refundStep] }, 409, [messageHas("status: refunded")]],
    ["S1-API-20", "Payment without a token is unauthorized", { ...pay(), auth: false }, 401, [messageHas("Bearer token required")]],
  ] },
  { name: "S2 - Alhuesin Ahmed - Content Management", cases: [
    ["S2-API-01", "Create a document", { method: "POST", url: "/documents", body: { title: "Release checklist", content: "# Steps" }, setup: [demo()] }, 201, ["pm.expect(data).to.include({ title: 'Release checklist', content: '# Steps', authorId: pm.variables.get('email'), version: 1 });"]],
    ["S2-API-02", "Read one document with its content", { method: "GET", url: "/documents/{{documentId}}", setup: [demo(), newDocument({ content: "Full text of the document" })] }, 200, ["pm.expect(data._id).to.eql(pm.variables.get('documentId'));", "pm.expect(data.content).to.eql('Full text of the document');"]],
    ["S2-API-03", "Document list leaves the content out", { method: "GET", url: "/documents", setup: [demo(), newDocument()] }, 200, ["const row = data.find((item) => item._id === pm.variables.get('documentId'));", "pm.expect(row.title).to.eql('API document');", "pm.expect(row).to.not.have.property('content');"]],
    ["S2-API-04", "Update the title with PATCH", { method: "PATCH", url: "/documents/{{documentId}}", body: { title: "New title", version: 1 }, setup: [demo(), newDocument()] }, 200, ["pm.expect(data.title).to.eql('New title');", "pm.expect(data.version).to.eql(2);"]],
    ["S2-API-05", "Title of 150 characters is accepted (at the maximum)", { method: "POST", url: "/documents", body: { title: "{{text}}", content: "Text" }, setup: [demo()], script: text(150, "t") }, 201, ["pm.expect(data.title).to.have.lengthOf(150);"]],
    ["S2-API-06", "Title of 151 characters is refused (just above the maximum)", { method: "POST", url: "/documents", body: { title: "{{text}}", content: "Text" }, setup: [demo()], script: text(151, "t") }, 400, [messageHas("title must be shorter than or equal to 150 characters")]],
    ["S2-API-07", "Missing content is refused", { method: "POST", url: "/documents", body: { title: "No content" }, setup: [demo()] }, 400, [messageHas("content must be a string")]],
    ["S2-API-08", "Update with an old version number is refused", { method: "PATCH", url: "/documents/{{documentId}}", body: { content: "Third", version: 1 }, setup: [demo(), newDocument(), as({ method: "PATCH", url: "/documents/{{documentId}}", body: { content: "Second", version: 1 } })] }, 409, [messageHas("Somebody changed this document")]],
    ["S2-API-09", "Author deletes the document and it is gone", { method: "DELETE", url: "/documents/{{documentId}}", setup: [demo(), newDocument()] }, 200, ["pm.expect(data).to.eql({ deleted: true, id: pm.variables.get('documentId') });",
      "pm.sendRequest({ url: pm.variables.replaceIn('{{baseUrl}}/documents/{{documentId}}'), header: { Authorization: 'Bearer ' + pm.variables.get('token') } }, (error, response) => pm.test('S2-API-09 - deleted document answers 404', () => pm.expect(response.code).to.eql(404)));"]],
    ["S2-API-10", "Unknown document id returns 404", { method: "GET", url: "/documents/0123456789abcdef01234567", setup: [demo()] }, 404, [messageHas("Document not found")]],
  ] },
  { name: "S2 - Alhuesin Ahmed - Chat", cases: [
    ["S2-API-11", "Create a channel", { method: "POST", url: "/chat/channels", body: { name: "Sprint planning" }, setup: [demo()] }, 201, ["pm.expect(data).to.include({ name: 'Sprint planning', createdBy: pm.variables.get('email') });"]],
    ["S2-API-12", "Channel list shows the number of messages", { method: "GET", url: "/chat/channels", setup: [demo(), channel, message("First"), message("Second")] }, 200, ["const row = data.find((item) => item._id === pm.variables.get('channelId'));", "pm.expect(row.messageCount).to.eql(2);", "pm.expect(row.lastMessage.body).to.eql('Second');"]],
    ["S2-API-13", "Send a message and read it in the history", { method: "GET", url: "/chat/channels/{{channelId}}/messages", setup: [demo(), channel, message("Hello team")] }, 200, ["pm.expect(data).to.have.lengthOf(1);", "pm.expect(data[0]).to.include({ senderId: pm.variables.get('email'), body: 'Hello team' });"]],
    ["S2-API-14", "Message of 1000 characters is accepted (at the maximum)", { method: "POST", url: "/chat/channels/{{channelId}}/messages", body: { body: "{{text}}" }, setup: [demo(), channel], script: text(1000, "m") }, 201, ["pm.expect(data.body).to.have.lengthOf(1000);"]],
    ["S2-API-15", "Message of 1001 characters is refused (just above the maximum)", { method: "POST", url: "/chat/channels/{{channelId}}/messages", body: { body: "{{text}}" }, setup: [demo(), channel], script: text(1001, "m") }, 400, [messageHas("body must be shorter than or equal to 1000 characters")]],
    ["S2-API-16", "History limit of 200 is accepted (at the maximum)", { method: "GET", url: "/chat/channels/{{channelId}}/messages?limit=200", setup: [demo(), channel] }, 200, ["pm.expect(data).to.eql([]);"]],
    ["S2-API-17", "History limit of 201 is refused (just above the maximum)", { method: "GET", url: "/chat/channels/{{channelId}}/messages?limit=201", setup: [demo(), channel] }, 400, [messageHas("limit must be a whole number from 1 to 200")]],
    ["S2-API-18", "Chat admin mutes a user for 1440 minutes (at the maximum)", { method: "POST", url: "/chat/channels/{{channelId}}/mute", body: { email: "{{email}}", minutes: 1440 }, auth: "adminToken", setup: [demo(), channel, admin] }, 200, ["pm.expect(data.muted.map((item) => item.email)).to.eql([pm.variables.get('email')]);"]],
    ["S2-API-19", "A normal user cannot mute anybody", { method: "POST", url: "/chat/channels/{{channelId}}/mute", body: { email: "other@example.com", minutes: 5 }, setup: [demo(), channel] }, 403, []],
    ["S2-API-20", "Channel name of only spaces is refused as invalid input", { method: "POST", url: "/chat/channels", body: { name: "   " }, setup: [demo()] }, 400, []],
  ] },
  { name: "S3 - Ahmed Tamer - Product Search", cases: [
    ["S3-API-01", "Search without filters returns the whole catalogue by name", { method: "GET", url: "/shop/public/products", auth: false }, 200, ["const names = data.map((item) => item.name);", "pm.expect(names).to.have.lengthOf(8);", "pm.expect(names).to.eql([...names].sort());"]],
    ["S3-API-02", "Keyword returns only matching products", { method: "GET", url: "/shop/public/products?q=webcam", auth: false }, 200, ["pm.expect(data.map((item) => item.name)).to.eql(['Meeting Webcam']);"]],
    ["S3-API-03", "Category filter returns only that category", { method: "GET", url: "/shop/public/products?category=books", auth: false }, 200, ["pm.expect(data.map((item) => item.category)).to.eql(['books', 'books']);"]],
    ["S3-API-04", "Price range includes both of its limits", { method: "GET", url: "/shop/public/products?minPrice=1500&maxPrice=1850&sort=price_asc", auth: false }, 200, ["pm.expect(data.map((item) => item.price)).to.eql([1500, 1850]);"]],
    ["S3-API-05", "Range one cent inside both prices returns nothing", { method: "GET", url: "/shop/public/products?minPrice=1851&maxPrice=2498", auth: false }, 200, ["pm.expect(data).to.eql([]);"]],
    ["S3-API-06", "Keyword of 100 characters is accepted (at the maximum)", { method: "GET", url: "/shop/public/products?q={{text}}", auth: false, script: text(100, "q") }, 200, ["pm.expect(data).to.eql([]);"]],
    ["S3-API-07", "Keyword of 101 characters is refused (just above the maximum)", { method: "GET", url: "/shop/public/products?q={{text}}", auth: false, script: text(101, "q") }, 400, [messageHas("q must be shorter than or equal to 100 characters")]],
    ["S3-API-08", "Minimum price of -1 is refused (just below 0)", { method: "GET", url: "/shop/public/products?minPrice=-1", auth: false }, 400, [messageHas("minPrice must not be less than 0")]],
    ["S3-API-09", "Minimum price of 0 is accepted (at the minimum)", { method: "GET", url: "/shop/public/products?minPrice=0&sort=price_desc", auth: false }, 200, ["pm.expect(data).to.have.lengthOf(8);", "pm.expect(data[0].name).to.eql('Mechanical Keyboard');"]],
    ["S3-API-10", "Unknown sort order is refused", { method: "GET", url: "/shop/public/products?sort=newest", auth: false }, 400, [messageHas("sort must be one of the following values")]],
  ] },
  { name: "S3 - Ahmed Tamer - Cart and Checkout", cases: [
    ["S3-API-11", "Add a product to the cart", { method: "POST", url: "/shop/cart/items", body: { productId: "{{productId}}", quantity: 2 }, setup: [demo(), product(PRO)] }, 201, ["pm.expect(data.lines).to.have.lengthOf(1);", "pm.expect(data.lines[0]).to.include({ productId: pm.variables.get('productId'), quantity: 2, unitPrice: 4900, lineTotal: 9800 });"]],
    ["S3-API-12", "Cart totals add 14 percent tax", { method: "GET", url: "/shop/cart", setup: cart(PRO, 1) }, 200, ["pm.expect(data).to.include({ subtotal: 4900, discount: 0, tax: 686, total: 5586 });"]],
    ["S3-API-13", "Quantity of 1 is accepted (at the minimum)", { method: "PATCH", url: "/shop/cart/items/{{productId}}", body: { quantity: 1 }, setup: cart(PRO, 5) }, 200, ["pm.expect(data.lines[0].quantity).to.eql(1);"]],
    ["S3-API-14", "Quantity of 20 is accepted (at the maximum)", { method: "PATCH", url: "/shop/cart/items/{{productId}}", body: { quantity: 20 }, setup: cart(PRO, 1) }, 200, ["pm.expect(data.lines[0].quantity).to.eql(20);"]],
    ["S3-API-15", "Quantity of 21 is refused (just above the maximum)", { method: "PATCH", url: "/shop/cart/items/{{productId}}", body: { quantity: 21 }, setup: cart(PRO, 1) }, 400, [messageHas("quantity must not be greater than 20")]],
    ["S3-API-16", "Quantity of 0 is refused (just below the minimum)", { method: "PATCH", url: "/shop/cart/items/{{productId}}", body: { quantity: 0 }, setup: cart(PRO, 1) }, 400, [messageHas("quantity must not be less than 1")]],
    ["S3-API-17", "Remove a product with DELETE", { method: "DELETE", url: "/shop/cart/items/{{productId}}", setup: cart(PRO, 1) }, 200, ["pm.expect(data.lines).to.eql([]);", "pm.expect(data.total).to.eql(0);"]],
    ["S3-API-18", "Unknown product returns 404", { method: "POST", url: "/shop/cart/items", body: { productId: "0123456789abcdef01234567", quantity: 1 }, setup: [demo()] }, 404, [messageHas("Product not found")]],
    ["S3-API-19", "Checkout with an empty cart is refused", { method: "POST", url: "/shop/orders", body: { method: "paypal", paypalEmail: "buyer@example.com" }, setup: [demo()] }, 400, [messageHas("Your cart is empty")]],
    ["S3-API-20", "Adding 6 to 15 of the same product passes the limit of 20 and is refused", { method: "POST", url: "/shop/cart/items", body: { productId: "{{productId}}", quantity: 6 }, setup: cart(PRO, 15) }, 400, [messageHas("At most 20 of one product")]],
  ] },
  { name: "S4 - Youssef Mohamed - User Profile", cases: [
    ["S4-API-01", "Read the own profile", { method: "GET", url: "/auth/profile", setup: signup }, 200, ["pm.expect(data).to.include({ email: pm.variables.get('email'), name: 'Youssef', phone: '', bio: '' });", "pm.expect(data).to.not.have.property('passwordHash');"]],
    ["S4-API-02", "Update name and phone with PATCH", { method: "PATCH", url: "/auth/profile", body: { name: "Youssef M", phone: "+20 100 123 4567" }, setup: signup }, 200, ["pm.expect(data).to.include({ name: 'Youssef M', phone: '+20 100 123 4567' });"]],
    ["S4-API-03", "Bio of 500 characters is accepted (at the maximum)", { method: "PATCH", url: "/auth/profile", body: { bio: "{{text}}" }, setup: signup, script: text(500, "b") }, 200, ["pm.expect(data.bio).to.have.lengthOf(500);"]],
    ["S4-API-04", "Bio of 501 characters is refused (just above the maximum)", { method: "PATCH", url: "/auth/profile", body: { bio: "{{text}}" }, setup: signup, script: text(501, "b") }, 400, [messageHas("bio must be shorter than or equal to 500 characters")]],
    ["S4-API-05", "Name of 81 characters is refused (just above the maximum of 80)", { method: "PATCH", url: "/auth/profile", body: { name: "{{text}}" }, setup: signup, script: text(81, "n") }, 400, [messageHas("name must be shorter than or equal to 80 characters")]],
    ["S4-API-06", "New password of 72 characters is accepted (at the maximum)", { method: "POST", url: "/auth/change-password", body: { currentPassword: "Passw0rd1", newPassword: "1{{text}}" }, setup: signup, script: text(71, "a") }, 200, [messageHas("Password changed.")]],
    ["S4-API-07", "New password of 73 characters is refused (just above the maximum)", { method: "POST", url: "/auth/change-password", body: { currentPassword: "Passw0rd1", newPassword: "1{{text}}" }, setup: signup, script: text(72, "a") }, 400, [messageHas("password must be 8 to 72 characters")]],
    ["S4-API-08", "Profile without a token is unauthorized", { method: "GET", url: "/auth/profile", auth: false }, 401, [messageHas("Bearer token required")]],
    ["S4-API-09", "Picture of 1,000,001 bytes is refused, 1,000,000 bytes is accepted", { method: "PATCH", url: "/auth/profile", body: { avatar: "data:image/png;base64,{{tooBig}}" }, setup: [...signup, as({ method: "PATCH", url: "/auth/profile", body: { avatar: "data:image/png;base64,{{atLimit}}" } })],
      script: "// PNG signature followed by zeros, as base64\npm.variables.set(\"atLimit\", \"iVBORw0KGgo\" + \"A\".repeat(1333323) + \"==\");\npm.variables.set(\"tooBig\", \"iVBORw0KGgo\" + \"A\".repeat(1333324) + \"=\");" }, 400, [messageHas("The picture must be smaller than 1 MB")]],
    ["S4-API-10", "Log out on every device ends the old token", { method: "GET", url: "/auth/profile", setup: [...signup, as({ method: "POST", url: "/auth/logout-all" })] }, 401, []],
  ] },
  { name: "S4 - Youssef Mohamed - Social Features", cases: [
    ["S4-API-11", "Publish a post", { method: "POST", url: "/social/posts", body: { body: "Our first release is out" }, setup: [demo()] }, 201, ["pm.expect(data).to.include({ authorId: pm.variables.get('email'), body: 'Our first release is out' });", "pm.expect(data.likes).to.eql([]);", "pm.expect(data.comments).to.eql([]);"]],
    ["S4-API-12", "Post list contains the newest post first", { method: "GET", url: "/social/posts", setup: [demo(), post] }, 200, ["pm.expect(data[0]._id).to.eql(pm.variables.get('postId'));"]],
    ["S4-API-13", "Post of 2000 characters is accepted (at the maximum)", { method: "POST", url: "/social/posts", body: { body: "{{text}}" }, setup: [demo()], script: text(2000, "p") }, 201, ["pm.expect(data.body).to.have.lengthOf(2000);"]],
    ["S4-API-14", "Post of 2001 characters is refused (just above the maximum)", { method: "POST", url: "/social/posts", body: { body: "{{text}}" }, setup: [demo()], script: text(2001, "p") }, 400, [messageHas("body must be shorter than or equal to 2000 characters")]],
    ["S4-API-15", "Author edits the post with PATCH", { method: "PATCH", url: "/social/posts/{{postId}}", body: { body: "Edited text" }, setup: [demo(), post] }, 200, ["pm.expect(data.body).to.eql('Edited text');"]],
    ["S4-API-16", "Another user cannot edit the post", { method: "PATCH", url: "/social/posts/{{postId}}", body: { body: "Changed" }, auth: "othertoken", setup: [demo(), post, demo("other")] }, 403, [messageHas("Only the author can change this post")]],
    ["S4-API-17", "Author deletes the post", { method: "DELETE", url: "/social/posts/{{postId}}", setup: [demo(), post] }, 200, ["pm.expect(data).to.eql({ deleted: true });"]],
    ["S4-API-18", "Comment of 501 characters is refused (just above the maximum of 500)", { method: "POST", url: "/social/posts/{{postId}}/comments", body: { body: "{{text}}" }, setup: [demo(), post], script: text(501, "c") }, 400, [messageHas("body must be shorter than or equal to 500 characters")]],
    ["S4-API-19", "Like of an unknown post returns 404", { method: "POST", url: "/social/posts/0123456789abcdef01234567/like", setup: [demo()] }, 404, [messageHas("Post not found")]],
    ["S4-API-20", "Post list without a token is unauthorized", { method: "GET", url: "/social/posts", auth: false }, 401, [messageHas("Bearer token required")]],
  ] },
];

// ---------- scripts ----------
const preRequest = (setup, script) => `// Every request uses its own new users.
const unique = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
pm.variables.set("email", "postman." + unique + "@example.com");
pm.variables.set("otheremail", "other." + unique + "@example.com");
${script ? `${script}\n` : ""}${setup.length ? `
// Requests that prepare the test data. They are sent one after another.
const setup = ${JSON.stringify(setup, null, 2)};
function send(index) {
  if (index === setup.length) return;
  const step = setup[index];
  const headers = { "Content-Type": "application/json" };
  if (step.token) headers.Authorization = "Bearer " + pm.variables.get(step.token);
  pm.sendRequest({
    url: pm.variables.replaceIn("{{baseUrl}}" + step.url),
    method: step.method,
    header: headers,
    body: step.body && { mode: "raw", raw: pm.variables.replaceIn(JSON.stringify(step.body)) },
  }, (error, response) => {
    const accepted = !error && (step.expect ? response.code === step.expect : response.code < 400);
    if (!accepted) throw new Error("Setup failed: " + step.method + " " + step.url + " " + (error || response.code));
    for (const [name, field] of Object.entries(step.save || {})) pm.variables.set(name, response.json()[field]);
    if (step.find) pm.variables.set("productId", response.json().find((item) => item.name === step.find)._id);
    send(index + 1);
  });
}
send(0);` : ""}`;

const testScript = (id, name, status, checks) => `pm.test("${id} - ${name}", () => {
  const data = pm.response.json();
  pm.response.to.have.status(${status});
${checks.map((check) => `  ${check}`).join("\n")}
});`;

const event = (listen, script) => ({ listen, script: { type: "text/javascript", exec: script.trimEnd().split("\n") } });

const collection = {
  info: {
    name: "ServiceHub API - CS442 Final Project",
    description: "80 API test cases, 20 per student, with the same IDs as the Jest tests. Select the environment ServiceHub local first.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  item: folders.map((folder) => ({
    name: folder.name,
    item: folder.cases.map(([id, name, { method, url, body, auth = "token", setup = [], script }, status, checks]) => {
      const [pathPart, queryPart] = url.split("?");
      return {
        name: `${id} - ${name}`,
        event: [event("prerequest", preRequest(setup, script)), event("test", testScript(id, name, status, checks))],
        request: {
          method,
          header: [
            ...(auth ? [{ key: "Authorization", value: `Bearer {{${auth}}}` }] : []),
            ...(body ? [{ key: "Content-Type", value: "application/json" }] : []),
          ],
          ...(body ? { body: { mode: "raw", raw: JSON.stringify(body, null, 2), options: { raw: { language: "json" } } } } : {}),
          url: {
            raw: `{{baseUrl}}${url}`, host: ["{{baseUrl}}"], path: pathPart.slice(1).split("/"),
            ...(queryPart ? { query: queryPart.split("&").map((pair) => { const [key, value] = pair.split("="); return { key, value }; }) } : {}),
          },
          description: `Expected status: ${status}`,
        },
      };
    }),
  })),
};

const environment = {
  name: "ServiceHub local",
  values: [
    { key: "baseUrl", value: "http://localhost:3000/api", type: "default", enabled: true },
    // Fixed CAPTCHA answer of the local test server (start-servicehub.mjs). It does not work on a public server.
    { key: "captchaAnswer", value: "cs442-captcha-test", type: "default", enabled: true },
  ],
  _postman_variable_scope: "environment",
};

fs.writeFileSync(path.join(__dirname, "ServiceHub.postman_collection.json"), `${JSON.stringify(collection, null, 2)}\n`);
fs.writeFileSync(path.join(__dirname, "ServiceHub.local.postman_environment.json"), `${JSON.stringify(environment, null, 2)}\n`);
console.log(`${folders.length} folders, ${folders.flatMap((folder) => folder.cases).length} requests`);
