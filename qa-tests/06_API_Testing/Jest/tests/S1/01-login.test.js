// S1 - Moaz Moatasem - Module: Login
const { DEMO_PASSWORD, getJson, sendJson, uniqueEmail, login, demoUser, registeredUser, messageOf } = require("../../helpers");

describe("S1 - Login API", () => {
  test("S1-API-01 - Valid demo login returns a token", async () => {
    const email = uniqueEmail("login");
    const { response, data } = await login(email);

    expect(response.status).toBe(201);
    expect(data.user.email).toBe(email);
    expect(data.accessToken.split(".")).toHaveLength(3);
  });

  test("S1-API-02 - Registered account logs in with its own password", async () => {
    const user = await registeredUser("login");
    const { response, data } = await login(user.email, user.password);

    expect(response.status).toBe(201);
    expect(data.user.email).toBe(user.email);
  });

  test("S1-API-03 - A token from login is accepted by the verify endpoint", async () => {
    const { email, token } = await demoUser("login");
    const { response, data } = await sendJson("/auth/verify", "POST", undefined, token);

    expect(response.status).toBe(201);
    expect(data.email).toBe(email);
  });

  test("S1-API-04 - Password of 5 characters is refused (just below the minimum of 6)", async () => {
    const { response, data } = await login(uniqueEmail("login"), "abcde");

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("password must be longer than or equal to 6 characters");
  });

  test("S1-API-05 - Wrong password of 6 characters passes validation and is refused as wrong (at the minimum)", async () => {
    const { response, data } = await login(uniqueEmail("login"), "abcdef");

    expect(response.status).toBe(401);
    expect(messageOf(data)).toBe("Wrong email or password");
  });

  test("S1-API-06 - CAPTCHA challenge can be requested for a locked login", async () => {
    const { response, data } = await getJson("/auth/captcha");

    expect(response.status).toBe(200);
    expect(data.captchaId).toMatch(/^[a-f0-9]{24}$/);
    expect(data.question).toMatch(/^What is \d+ \+ \d+\?$/);
  });

  test("S1-API-07 - Email without a domain is refused", async () => {
    const { response, data } = await login("moaz@", DEMO_PASSWORD);

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("email must be an email");
  });

  test("S1-API-08 - Missing password is refused", async () => {
    const { response, data } = await sendJson("/auth/login", "POST", { email: uniqueEmail("login") });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("password must be a string");
  });

  test("S1-API-09 - Verify without a token is unauthorized", async () => {
    const { response, data } = await sendJson("/auth/verify", "POST");

    expect(response.status).toBe(401);
    expect(messageOf(data)).toBe("Bearer token required");
  });

  test("S1-API-10 - Attempt after 3 failed logins needs a CAPTCHA, even with the right password", async () => {
    const user = await registeredUser("login");
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const { response } = await login(user.email, "Wrong0000");
      expect(response.status).toBe(401);
    }
    const { response, data } = await login(user.email, user.password);

    expect(response.status).toBe(428);
    expect(data.captchaRequired).toBe(true);
  });
});
