// S2 - Alhuesin Ahmed - Module: Content Management (Documents)
const { UNKNOWN_ID, getJson, sendJson, demoUser, messageOf } = require("../../helpers");

const create = (token, body) => sendJson("/documents", "POST", { title: "API document", content: "Text", ...body }, token);

describe("S2 - Content Management API", () => {
  test("S2-API-01 - Create a document", async () => {
    const { email, token } = await demoUser("documents");
    const { response, data } = await create(token, { title: "Release checklist", content: "# Steps" });

    expect(response.status).toBe(201);
    expect(data).toMatchObject({ title: "Release checklist", content: "# Steps", authorId: email, version: 1 });
  });

  test("S2-API-02 - Read one document with its content", async () => {
    const { token } = await demoUser("documents");
    const { data: created } = await create(token, { content: "Full text of the document" });
    const { response, data } = await getJson(`/documents/${created._id}`, token);

    expect(response.status).toBe(200);
    expect(data._id).toBe(created._id);
    expect(data.content).toBe("Full text of the document");
  });

  test("S2-API-03 - Document list leaves the content out", async () => {
    const { token } = await demoUser("documents");
    const { data: created } = await create(token);
    const { response, data } = await getJson("/documents", token);
    const row = data.find((item) => item._id === created._id);

    expect(response.status).toBe(200);
    expect(row.title).toBe("API document");
    expect(row.content).toBeUndefined();
  });

  test("S2-API-04 - Update the title with PATCH", async () => {
    const { token } = await demoUser("documents");
    const { data: created } = await create(token);
    const { response, data } = await sendJson(`/documents/${created._id}`, "PATCH", { title: "New title", version: 1 }, token);

    expect(response.status).toBe(200);
    expect(data.title).toBe("New title");
    expect(data.version).toBe(2);
  });

  test("S2-API-05 - Title of 150 characters is accepted (at the maximum)", async () => {
    const { token } = await demoUser("documents");
    const { response, data } = await create(token, { title: "t".repeat(150) });

    expect(response.status).toBe(201);
    expect(data.title).toHaveLength(150);
  });

  test("S2-API-06 - Title of 151 characters is refused (just above the maximum)", async () => {
    const { token } = await demoUser("documents");
    const { response, data } = await create(token, { title: "t".repeat(151) });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("title must be shorter than or equal to 150 characters");
  });

  test("S2-API-07 - Missing content is refused", async () => {
    const { token } = await demoUser("documents");
    const { response, data } = await sendJson("/documents", "POST", { title: "No content" }, token);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("content must be a string");
  });

  test("S2-API-08 - Update with an old version number is refused", async () => {
    const { token } = await demoUser("documents");
    const { data: created } = await create(token);
    await sendJson(`/documents/${created._id}`, "PATCH", { content: "Second", version: 1 }, token);
    const { response, data } = await sendJson(`/documents/${created._id}`, "PATCH", { content: "Third", version: 1 }, token);

    expect(response.status).toBe(409);
    expect(messageOf(data)).toContain("Somebody changed this document");
  });

  test("S2-API-09 - Author deletes the document and it is gone", async () => {
    const { token } = await demoUser("documents");
    const { data: created } = await create(token);
    const { response, data } = await sendJson(`/documents/${created._id}`, "DELETE", undefined, token);
    const { response: afterDelete } = await getJson(`/documents/${created._id}`, token);

    expect(response.status).toBe(200);
    expect(data).toEqual({ deleted: true, id: created._id });
    expect(afterDelete.status).toBe(404);
  });

  test("S2-API-10 - Unknown document id returns 404", async () => {
    const { token } = await demoUser("documents");
    const { response, data } = await getJson(`/documents/${UNKNOWN_ID}`, token);

    expect(response.status).toBe(404);
    expect(messageOf(data)).toBe("Document not found");
  });
});
