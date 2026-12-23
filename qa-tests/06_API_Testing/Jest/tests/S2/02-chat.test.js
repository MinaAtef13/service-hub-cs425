// S2 - Alhuesin Ahmed - Module: Chat
const { getJson, sendJson, login, demoUser, messageOf } = require("../../helpers");

const CHAT_ADMIN = "max@msa.com"; // named as chat admin in the application code

const createChannel = (token, name = "API channel") => sendJson("/chat/channels", "POST", { name }, token);
const send = (token, channelId, body) => sendJson(`/chat/channels/${channelId}/messages`, "POST", { body }, token);

describe("S2 - Chat API", () => {
  test("S2-API-11 - Create a channel", async () => {
    const { email, token } = await demoUser("chat");
    const { response, data } = await createChannel(token, "Sprint planning");

    expect(response.status).toBe(201);
    expect(data).toMatchObject({ name: "Sprint planning", createdBy: email });
  });

  test("S2-API-12 - Channel list shows the number of messages", async () => {
    const { token } = await demoUser("chat");
    const { data: channel } = await createChannel(token);
    await send(token, channel._id, "First");
    await send(token, channel._id, "Second");
    const { response, data } = await getJson("/chat/channels", token);
    const row = data.find((item) => item._id === channel._id);

    expect(response.status).toBe(200);
    expect(row.messageCount).toBe(2);
    expect(row.lastMessage.body).toBe("Second");
  });

  test("S2-API-13 - Send a message and read it in the history", async () => {
    const { email, token } = await demoUser("chat");
    const { data: channel } = await createChannel(token);
    const { response } = await send(token, channel._id, "Hello team");
    const { data: history } = await getJson(`/chat/channels/${channel._id}/messages`, token);

    expect(response.status).toBe(201);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ senderId: email, body: "Hello team" });
  });

  test("S2-API-14 - Message of 1000 characters is accepted (at the maximum)", async () => {
    const { token } = await demoUser("chat");
    const { data: channel } = await createChannel(token);
    const { response, data } = await send(token, channel._id, "m".repeat(1000));

    expect(response.status).toBe(201);
    expect(data.body).toHaveLength(1000);
  });

  test("S2-API-15 - Message of 1001 characters is refused (just above the maximum)", async () => {
    const { token } = await demoUser("chat");
    const { data: channel } = await createChannel(token);
    const { response, data } = await send(token, channel._id, "m".repeat(1001));

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("body must be shorter than or equal to 1000 characters");
  });

  test("S2-API-16 - History limit of 200 is accepted (at the maximum)", async () => {
    const { token } = await demoUser("chat");
    const { data: channel } = await createChannel(token);
    const { response, data } = await getJson(`/chat/channels/${channel._id}/messages?limit=200`, token);

    expect(response.status).toBe(200);
    expect(data).toEqual([]);
  });

  test("S2-API-17 - History limit of 201 is refused (just above the maximum)", async () => {
    const { token } = await demoUser("chat");
    const { data: channel } = await createChannel(token);
    const { response, data } = await getJson(`/chat/channels/${channel._id}/messages?limit=201`, token);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toBe("limit must be a whole number from 1 to 200");
  });

  test("S2-API-18 - Chat admin mutes a user for 1440 minutes (at the maximum)", async () => {
    const user = await demoUser("chat");
    const { data: channel } = await createChannel(user.token);
    const { data: admin } = await login(CHAT_ADMIN);
    const { response, data } = await sendJson(`/chat/channels/${channel._id}/mute`, "POST", { email: user.email, minutes: 1440 }, admin.accessToken);

    expect(response.status).toBe(200);
    expect(data.muted.map((item) => item.email)).toEqual([user.email]);
  });

  test("S2-API-19 - A normal user cannot mute anybody", async () => {
    const user = await demoUser("chat");
    const { data: channel } = await createChannel(user.token);
    const { response } = await sendJson(`/chat/channels/${channel._id}/mute`, "POST", { email: "other@example.com", minutes: 5 }, user.token);

    expect(response.status).toBe(403);
  });

  test("S2-API-20 - Channel name of only spaces is refused as invalid input", async () => {
    const { token } = await demoUser("chat");
    const { response } = await createChannel(token, "   ");

    expect(response.status).toBe(400);
  });
});
