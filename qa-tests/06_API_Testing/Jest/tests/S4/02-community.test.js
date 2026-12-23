// S4 - Youssef Mohamed - Module: Social Features (Community)
const { UNKNOWN_ID, getJson, sendJson, demoUser, messageOf } = require("../../helpers");

const publish = (token, body = "API post") => sendJson("/social/posts", "POST", { body }, token);

describe("S4 - Social Features API", () => {
  test("S4-API-11 - Publish a post", async () => {
    const { email, token } = await demoUser("social");
    const { response, data } = await publish(token, "Our first release is out");

    expect(response.status).toBe(201);
    expect(data).toMatchObject({ authorId: email, body: "Our first release is out", likes: [], comments: [] });
  });

  test("S4-API-12 - Post list contains the newest post first", async () => {
    const { token } = await demoUser("social");
    const { data: post } = await publish(token);
    const { response, data } = await getJson("/social/posts", token);

    expect(response.status).toBe(200);
    expect(data[0]._id).toBe(post._id);
  });

  test("S4-API-13 - Post of 2000 characters is accepted (at the maximum)", async () => {
    const { token } = await demoUser("social");
    const { response, data } = await publish(token, "p".repeat(2000));

    expect(response.status).toBe(201);
    expect(data.body).toHaveLength(2000);
  });

  test("S4-API-14 - Post of 2001 characters is refused (just above the maximum)", async () => {
    const { token } = await demoUser("social");
    const { response, data } = await publish(token, "p".repeat(2001));

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("body must be shorter than or equal to 2000 characters");
  });

  test("S4-API-15 - Author edits the post with PATCH", async () => {
    const { token } = await demoUser("social");
    const { data: post } = await publish(token);
    const { response, data } = await sendJson(`/social/posts/${post._id}`, "PATCH", { body: "Edited text" }, token);

    expect(response.status).toBe(200);
    expect(data.body).toBe("Edited text");
  });

  test("S4-API-16 - Another user cannot edit the post", async () => {
    const author = await demoUser("social");
    const other = await demoUser("social");
    const { data: post } = await publish(author.token);
    const { response, data } = await sendJson(`/social/posts/${post._id}`, "PATCH", { body: "Changed" }, other.token);

    expect(response.status).toBe(403);
    expect(messageOf(data)).toBe("Only the author can change this post");
  });

  test("S4-API-17 - Author deletes the post", async () => {
    const { token } = await demoUser("social");
    const { data: post } = await publish(token);
    const { response, data } = await sendJson(`/social/posts/${post._id}`, "DELETE", undefined, token);
    const { data: posts } = await getJson("/social/posts", token);

    expect(response.status).toBe(200);
    expect(data).toEqual({ deleted: true });
    expect(posts.map((item) => item._id)).not.toContain(post._id);
  });

  test("S4-API-18 - Comment of 501 characters is refused (just above the maximum of 500)", async () => {
    const { token } = await demoUser("social");
    const { data: post } = await publish(token);
    const { response, data } = await sendJson(`/social/posts/${post._id}/comments`, "POST", { body: "c".repeat(501) }, token);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("body must be shorter than or equal to 500 characters");
  });

  test("S4-API-19 - Like of an unknown post returns 404", async () => {
    const { token } = await demoUser("social");
    const { response, data } = await sendJson(`/social/posts/${UNKNOWN_ID}/like`, "POST", undefined, token);

    expect(response.status).toBe(404);
    expect(messageOf(data)).toBe("Post not found");
  });

  test("S4-API-20 - Post list without a token is unauthorized", async () => {
    const { response, data } = await getJson("/social/posts");

    expect(response.status).toBe(401);
    expect(messageOf(data)).toBe("Bearer token required");
  });
});
