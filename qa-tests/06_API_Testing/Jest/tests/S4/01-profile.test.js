// S4 - Youssef Mohamed - Module: User Profile
const { getJson, sendJson, login, registeredUser, messageOf } = require("../../helpers");

const update = (token, body) => sendJson("/auth/profile", "PATCH", body, token);

// A PNG data URL with exactly `bytes` bytes: the 8 byte PNG signature followed by zeros.
const pngOfSize = (bytes) => {
  const file = Buffer.alloc(bytes);
  Buffer.from("89504e470d0a1a0a", "hex").copy(file);
  return `data:image/png;base64,${file.toString("base64")}`;
};

describe("S4 - User Profile API", () => {
  test("S4-API-01 - Read the own profile", async () => {
    const user = await registeredUser("Youssef");
    const { response, data } = await getJson("/auth/profile", user.token);

    expect(response.status).toBe(200);
    expect(data).toMatchObject({ email: user.email, name: "Youssef", phone: "", bio: "" });
    expect(data.passwordHash).toBeUndefined();
  });

  test("S4-API-02 - Update name and phone with PATCH", async () => {
    const user = await registeredUser("profile");
    const { response } = await update(user.token, { name: "Youssef M", phone: "+20 100 123 4567" });
    const { data } = await getJson("/auth/profile", user.token);

    expect(response.status).toBe(200);
    expect(data).toMatchObject({ name: "Youssef M", phone: "+20 100 123 4567" });
  });

  test("S4-API-03 - Bio of 500 characters is accepted (at the maximum)", async () => {
    const user = await registeredUser("profile");
    const { response, data } = await update(user.token, { bio: "b".repeat(500) });

    expect(response.status).toBe(200);
    expect(data.bio).toHaveLength(500);
  });

  test("S4-API-04 - Bio of 501 characters is refused (just above the maximum)", async () => {
    const user = await registeredUser("profile");
    const { response, data } = await update(user.token, { bio: "b".repeat(501) });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("bio must be shorter than or equal to 500 characters");
  });

  test("S4-API-05 - Name of 81 characters is refused (just above the maximum of 80)", async () => {
    const user = await registeredUser("profile");
    const { response, data } = await update(user.token, { name: "n".repeat(81) });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("name must be shorter than or equal to 80 characters");
  });

  test("S4-API-06 - New password of 72 characters is accepted and works (at the maximum)", async () => {
    const user = await registeredUser("profile");
    const newPassword = `1${"a".repeat(71)}`;
    const { response } = await sendJson("/auth/change-password", "POST", { currentPassword: user.password, newPassword }, user.token);
    const { response: loginResponse } = await login(user.email, newPassword);

    expect(response.status).toBe(200);
    expect(loginResponse.status).toBe(201);
  });

  test("S4-API-07 - New password of 73 characters is refused (just above the maximum)", async () => {
    const user = await registeredUser("profile");
    const { response, data } = await sendJson("/auth/change-password", "POST", { currentPassword: user.password, newPassword: `1${"a".repeat(72)}` }, user.token);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("password must be 8 to 72 characters");
  });

  test("S4-API-08 - Profile without a token is unauthorized", async () => {
    const { response, data } = await getJson("/auth/profile");

    expect(response.status).toBe(401);
    expect(messageOf(data)).toBe("Bearer token required");
  });

  test("S4-API-09 - Picture of 1,000,001 bytes is refused, 1,000,000 bytes is accepted", async () => {
    const user = await registeredUser("profile");
    const { response: atLimit } = await update(user.token, { avatar: pngOfSize(1_000_000) });
    const { response, data } = await update(user.token, { avatar: pngOfSize(1_000_001) });

    expect(atLimit.status).toBe(200);
    expect(response.status).toBe(400);
    expect(messageOf(data)).toBe("The picture must be smaller than 1 MB");
  });

  test("S4-API-10 - Log out on every device ends the old token", async () => {
    const user = await registeredUser("profile");
    const { response } = await sendJson("/auth/logout-all", "POST", undefined, user.token);
    const { response: afterLogout } = await getJson("/auth/profile", user.token);

    expect(response.status).toBe(200);
    expect(afterLogout.status).toBe(401);
  });
});
