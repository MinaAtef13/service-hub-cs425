// S2 - Alhuesin Ahmed - EP/BVA design cases for Content Management and Chat
const { getJson, sendJson, login, demoUser } = require("../helpers");

async function createDocument(body) {
  const { token } = await demoUser("design");
  return { token, ...(await sendJson("/documents", "POST", { title: "Design case", content: "Text", ...body }, token)) };
}
async function changeDocument(body) {
  const { token, data } = await createDocument({});
  return sendJson(`/documents/${data._id}`, "PATCH", body, token);
}

async function channel(name = "Design channel") {
  const user = await demoUser("design");
  return { ...user, ...(await sendJson("/chat/channels", "POST", { name }, user.token)) };
}
async function sendMessages(...texts) {
  const { token, data } = await channel();
  let last;
  for (const body of texts) last = await sendJson(`/chat/channels/${data._id}/messages`, "POST", { body }, token);
  return { token, channelId: data._id, ...last };
}
async function history(limit) {
  const { token, channelId } = await sendMessages("older", "newest");
  return getJson(`/chat/channels/${channelId}/messages?limit=${limit}`, token);
}
async function mute(minutes) {
  const { email, data } = await channel();
  const { data: admin } = await login("max@msa.com");
  return sendJson(`/chat/channels/${data._id}/mute`, "POST", { email, minutes }, admin.accessToken);
}

const ARABIC = "مرحبا بالفريق 🚀 <b>not bold</b>";

const documentCases = [
  { id: "S2-EPB-01", technique: "BVA", input: "Title length", partition: "empty: 0", value: "(empty text)", expected: "400, title should not be empty", status: 400, message: "title should not be empty", send: () => createDocument({ title: "" }) },
  { id: "S2-EPB-02", technique: "BVA", input: "Title length", partition: "at the minimum: 1", value: "T", expected: "201, document created", status: 201, check: (data) => expect(data.title).toBe("T"), send: () => createDocument({ title: "T" }) },
  { id: "S2-EPB-03", technique: "EP", input: "Title", partition: "invalid: only spaces", value: "5 spaces", expected: "400, a title without visible text is refused like an empty title", status: 400, send: () => createDocument({ title: "     " }) },
  { id: "S2-EPB-04", technique: "EP", input: "Title type", partition: "invalid: number instead of text", value: "123 (number)", expected: "400, title must be a string", status: 400, message: "title must be a string", send: () => createDocument({ title: 123 }) },
  { id: "S2-EPB-05", technique: "BVA", input: "Project id length", partition: "at the maximum: 100", value: "100 x p", expected: "201, document created", status: 201, check: (data) => expect(data.projectId).toHaveLength(100), send: () => createDocument({ projectId: "p".repeat(100) }) },
  { id: "S2-EPB-06", technique: "BVA", input: "Project id length", partition: "just above the maximum: 101", value: "101 x p", expected: "400, at most 100 characters", status: 400, message: "projectId must be shorter than or equal to 100 characters", send: () => createDocument({ projectId: "p".repeat(101) }) },
  { id: "S2-EPB-07", technique: "EP", input: "Content", partition: "valid: Arabic text, emoji and HTML", value: ARABIC, expected: "201, content stored unchanged", status: 201, check: (data) => expect(data.content).toBe(ARABIC), send: () => createDocument({ content: ARABIC }) },
  { id: "S2-EPB-08", technique: "EP", input: "Version type", partition: "invalid: text instead of number", value: "\"one\"", expected: "400, version must be an integer", status: 400, message: "version must be an integer number", send: () => changeDocument({ title: "New", version: "one" }) },
  { id: "S2-EPB-09", technique: "EP", input: "Changed fields", partition: "invalid: nothing to change", value: "only version 1", expected: "400, provide a title or content", status: 400, message: "Provide a title or content to update", send: () => changeDocument({ version: 1 }) },
  { id: "S2-EPB-10", technique: "EP", input: "Document id", partition: "invalid: not an ObjectId", value: "abc", expected: "400, not a valid id", status: 400, message: "\"abc\" is not a valid id", send: async () => getJson("/documents/abc", (await demoUser("design")).token) },
];

const chatCases = [
  { id: "S2-EPB-11", technique: "BVA", input: "Channel name length", partition: "at the maximum: 80", value: "80 x c", expected: "201, channel created", status: 201, check: (data) => expect(data.name).toHaveLength(80), send: () => channel("c".repeat(80)) },
  { id: "S2-EPB-12", technique: "BVA", input: "Channel name length", partition: "just above the maximum: 81", value: "81 x c", expected: "400, at most 80 characters", status: 400, message: "name must be shorter than or equal to 80 characters", send: () => channel("c".repeat(81)) },
  { id: "S2-EPB-13", technique: "BVA", input: "Message length", partition: "at the minimum: 1", value: "m", expected: "201, message sent", status: 201, check: (data) => expect(data.body).toBe("m"), send: () => sendMessages("m") },
  { id: "S2-EPB-14", technique: "BVA", input: "History limit", partition: "just below the minimum: 0", value: "0", expected: "400, 1 to 200", status: 400, message: "limit must be a whole number from 1 to 200", send: () => history(0) },
  { id: "S2-EPB-15", technique: "BVA", input: "History limit", partition: "at the minimum: 1", value: "1", expected: "200, only the newest message", status: 200, check: (data) => expect(data.map((item) => item.body)).toEqual(["newest"]), send: () => history(1) },
  { id: "S2-EPB-16", technique: "BVA", input: "Mute minutes", partition: "just below the minimum: 0", value: "0", expected: "400, at least 1", status: 400, message: "minutes must not be less than 1", send: () => mute(0) },
  { id: "S2-EPB-17", technique: "BVA", input: "Mute minutes", partition: "at the minimum: 1", value: "1", expected: "200, user muted", status: 200, check: (data) => expect(data.muted).toHaveLength(1), send: () => mute(1) },
  { id: "S2-EPB-18", technique: "BVA", input: "Mute minutes", partition: "just above the maximum: 1441", value: "1441", expected: "400, 1 to 1440", status: 400, message: "minutes must be from 1 to 1440", send: () => mute(1441) },
  { id: "S2-EPB-19", technique: "BVA", input: "Messages within 10 seconds", partition: "at the limit: 5", value: "5 messages in a row", expected: "201, fifth message sent", status: 201, check: (data) => expect(data.body).toBe("5"), send: () => sendMessages("1", "2", "3", "4", "5") },
  { id: "S2-EPB-20", technique: "EP", input: "History limit type", partition: "invalid: decimal number", value: "1.5", expected: "400, whole number needed", status: 400, message: "limit must be a whole number from 1 to 200", send: () => history(1.5) },
];

module.exports = { "Content Management": documentCases, Chat: chatCases };
