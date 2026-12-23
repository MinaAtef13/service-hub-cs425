// S4 - Youssef Mohamed - EP/BVA design cases for User Profile and Social Features
const { getJson, sendJson, demoUser, registeredUser } = require("../helpers");

const change = async (body) => sendJson("/auth/profile", "PATCH", body, (await registeredUser("design")).token);
async function newPassword(password) {
  const user = await registeredUser("design");
  return sendJson("/auth/change-password", "POST", { currentPassword: user.password, newPassword: password }, user.token);
}
const publish = async (body) => {
  const { token } = await demoUser("design");
  return { token, ...(await sendJson("/social/posts", "POST", body, token)) };
};
async function comment(body) {
  const { token, data } = await publish({ body: "Design case" });
  return sendJson(`/social/posts/${data._id}/comments`, "POST", { body }, token);
}
const field = (name, value) => (data) => expect(data[name]).toBe(value);

const profileCases = [
  { id: "S4-EPB-01", technique: "BVA", input: "Name length", partition: "at the minimum: 1", value: "Y", expected: "200, name saved", status: 200, check: field("name", "Y"), send: () => change({ name: "Y" }) },
  { id: "S4-EPB-02", technique: "BVA", input: "Name length", partition: "at the maximum: 80", value: "80 x n", expected: "200, name saved", status: 200, check: field("name", "n".repeat(80)), send: () => change({ name: "n".repeat(80) }) },
  { id: "S4-EPB-03", technique: "EP", input: "Name", partition: "invalid: only spaces", value: "3 spaces", expected: "400, a name without visible text is refused like an empty name", status: 400, send: () => change({ name: "   " }) },
  { id: "S4-EPB-04", technique: "BVA", input: "Phone digits", partition: "at the minimum: 7", value: "1234567", expected: "200, phone saved", status: 200, check: field("phone", "1234567"), send: () => change({ phone: "1234567" }) },
  { id: "S4-EPB-05", technique: "BVA", input: "Phone digits", partition: "just below the minimum: 6", value: "123456", expected: "400, 7 to 20 digits", status: 400, message: "phone must be 7 to 20 digits", send: () => change({ phone: "123456" }) },
  { id: "S4-EPB-06", technique: "BVA", input: "Phone digits", partition: "at the maximum: 20", value: "12345678901234567890", expected: "200, phone saved", status: 200, check: field("phone", "12345678901234567890"), send: () => change({ phone: "12345678901234567890" }) },
  { id: "S4-EPB-07", technique: "EP", input: "Phone", partition: "invalid: 7 characters but only 4 digits", value: "1 2 3 4", expected: "400, 7 to 20 digits", status: 400, message: "phone must be 7 to 20 digits", send: () => change({ phone: "1 2 3 4" }) },
  { id: "S4-EPB-08", technique: "BVA", input: "New password length", partition: "at the minimum: 8", value: "8 characters with letters and a digit", expected: "200, password changed", status: 200, message: "Password changed.", send: () => newPassword("abcdefg1") },
  { id: "S4-EPB-09", technique: "EP", input: "New password", partition: "invalid: no letter", value: "12345678", expected: "400, at least one letter and one digit", status: 400, message: "at least one letter and one digit", send: () => newPassword("12345678") },
  { id: "S4-EPB-10", technique: "EP", input: "Picture type", partition: "invalid: GIF", value: "GIF data URL", expected: "400, PNG or JPEG only", status: 400, message: "The picture must be a PNG or JPEG image", send: () => change({ avatar: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }) },
];

const socialCases = [
  { id: "S4-EPB-11", technique: "BVA", input: "Post length", partition: "at the minimum: 1", value: "p", expected: "201, post published", status: 201, check: field("body", "p"), send: () => publish({ body: "p" }) },
  { id: "S4-EPB-12", technique: "BVA", input: "Post length", partition: "just below the maximum: 1999", value: "1999 x p", expected: "201, post published", status: 201, check: field("body", "p".repeat(1999)), send: () => publish({ body: "p".repeat(1999) }) },
  { id: "S4-EPB-13", technique: "EP", input: "Post text", partition: "invalid: only spaces", value: "3 spaces", expected: "400, body should not be empty", status: 400, message: "body should not be empty", send: () => publish({ body: "   " }) },
  { id: "S4-EPB-14", technique: "BVA", input: "Comment length", partition: "at the maximum: 500", value: "500 x c", expected: "201, comment added", status: 201, check: (data) => expect(data.comments[0].body).toHaveLength(500), send: () => comment("c".repeat(500)) },
  { id: "S4-EPB-15", technique: "BVA", input: "Comment length", partition: "at the minimum: 1", value: "c", expected: "201, comment added", status: 201, check: (data) => expect(data.comments[0].body).toBe("c"), send: () => comment("c") },
  { id: "S4-EPB-16", technique: "EP", input: "Comment text", partition: "invalid: only spaces", value: "3 spaces", expected: "400, body should not be empty", status: 400, message: "body should not be empty", send: () => comment("   ") },
  { id: "S4-EPB-17", technique: "BVA", input: "Search text length", partition: "at the maximum: 100", value: "100 x z", expected: "200, no posts", status: 200, check: (data) => expect(data).toEqual([]), send: async () => getJson(`/social/posts?q=${"z".repeat(100)}`, (await demoUser("design")).token) },
  { id: "S4-EPB-18", technique: "BVA", input: "Search text length", partition: "just above the maximum: 101", value: "101 x z", expected: "400, at most 100 characters", status: 400, message: "q must be shorter than or equal to 100 characters", send: async () => getJson(`/social/posts?q=${"z".repeat(101)}`, (await demoUser("design")).token) },
  { id: "S4-EPB-19", technique: "EP", input: "Post picture type", partition: "invalid: PDF file", value: "PDF data URL", expected: "400, PNG, JPEG or GIF only", status: 400, message: "Only PNG, JPEG or GIF pictures are allowed", send: () => publish({ body: "With a file", image: "data:application/pdf;base64,JVBERi0xLjQ=" }) },
  { id: "S4-EPB-20", technique: "EP", input: "Friend email", partition: "invalid: no domain", value: "friend@", expected: "400, email must be an email", status: 400, message: "email must be an email", send: async () => sendJson("/social/friends", "POST", { email: "friend@" }, (await demoUser("design")).token) },
];

module.exports = { "User Profile": profileCases, "Social Features": socialCases };
