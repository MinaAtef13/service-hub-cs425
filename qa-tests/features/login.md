# Login

Logs a user in with email and password, protects the account with a CAPTCHA after 3 failures, and ends sessions.

- Pages: /login (app/login/page.tsx, captcha.tsx), link in the page header
- API: POST /auth/login, POST /auth/verify, GET /auth/captcha
- Tested: Valid and invalid login, CAPTCHA, session, log out
- Not tested: Sign-up and password reset by email are not tested: no email server is used

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Email | A valid email address; at most 64 characters before the @ | 64, 65 |
| Password | Text of at least 6 characters | 0, 5, 6, 7 |
| Failed logins | After 3 failures the next login needs a CAPTCHA | 2, 3 |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-EPB-01 | EP: Email - valid: plus tag and subdomain | 201, logged in | PASS |
| S1-EPB-02 | EP: Email - invalid: no @ sign | 400, email must be an email | PASS |
| S1-EPB-03 | EP: Email - invalid: two @ signs | 400, email must be an email | PASS |
| S1-EPB-04 | EP: Email - invalid: space inside | 400, email must be an email | PASS |
| S1-EPB-05 | BVA: Password length - just above the minimum: 7 | 401, format accepted but password wrong | PASS |
| S1-EPB-06 | BVA: Email local part length - at the maximum: 64 | 201, logged in | PASS |
| S1-EPB-07 | BVA: Email local part length - just above the maximum: 65 | 400, email must be an email | PASS |
| S1-EPB-08 | EP: Password type - invalid: number instead of text | 400, password must be a string | PASS |
| S1-EPB-09 | BVA: Failed logins before the right password - just below the limit of 3: 2 | 201, no CAPTCHA needed | PASS |
| S1-EPB-10 | BVA: Password length - empty: 0 | 400, at least 6 characters | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-KAT-01 | Registered user logs in | "Logged in." is shown | PASS |
| S1-KAT-02 | Wrong password is refused | "Login failed. Check the email and password." | PASS |
| S1-KAT-03 | Login without an email is blocked | Browser blocks the form at the Email field | PASS |
| S1-KAT-04 | Login without a password is blocked | Browser blocks the form at the Password field | PASS |
| S1-KAT-05 | Log out ends the session | "Logged out.", then "Log in first." on the orders page | PASS |
| S1-KAT-06 | Wrong CAPTCHA answer keeps the login locked | "CAPTCHA answer is wrong or expired" | PASS |
| S1-KAT-07 | Password is hidden while typing | The field has type "password", so the text is hidden | PASS |
| S1-KAT-08 | Unknown email gives the same message as a wrong password | Same message as for a wrong password: "Login failed. Check the email and password." | PASS |
| S1-KAT-09 | Password of 5 characters is refused with the general message | "Login failed. Check the email and password." | PASS |
| S1-KAT-10 | Second user can log in after the first logs out | Header shows the email of the second user | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-SEL-01 | Header shows the email of the logged-in user | Header shows the email of the user | PASS |
| S1-SEL-02 | Registered email in capital letters is accepted | "Logged in." is shown | PASS |
| S1-SEL-03 | Password in the wrong letter case is refused | "Login failed. Check the email and password." and no token in the browser | PASS |
| S1-SEL-04 | Third failed login does not ask for a CAPTCHA yet | No CAPTCHA field after the third failure | PASS |
| S1-SEL-05 | Fourth login attempt after 3 failures asks for a CAPTCHA | "Too many failed logins: solve the CAPTCHA" and the CAPTCHA field appears | PASS |
| S1-SEL-06 | Right password and CAPTCHA answer unlock the login | "Logged in." is shown | PASS |
| S1-SEL-07 | Email without a domain is blocked | Browser blocks the form at the Email field | PASS |
| S1-SEL-08 | Invalid session on a protected page leads to the login page | Redirect to /login?expired=1 with "Your session expired. Log in again." | PASS |
| S1-SEL-09 | Session is kept after a page reload | Header still shows the email of the user | PASS |
| S1-SEL-10 | Password of 72 characters is accepted (maximum length) | "Logged in." is shown | PASS |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S1-API-01 | Valid demo login returns a token | 201, the email of the user and a token of 3 parts | PASS |
| S1-API-02 | Registered account logs in with its own password | 201 and the email of the account | PASS |
| S1-API-03 | A token from login is accepted by the verify endpoint | 201 and the email of the user | PASS |
| S1-API-04 | Password of 5 characters is refused (just below the minimum of 6) | 400 "password must be longer than or equal to 6 characters" | PASS |
| S1-API-05 | Wrong password of 6 characters passes validation and is refused as wrong (at the minimum) | 401 "Wrong email or password" | PASS |
| S1-API-06 | CAPTCHA challenge can be requested for a locked login | 200, an id and a question "What is a + b?" | PASS |
| S1-API-07 | Email without a domain is refused | 400 "email must be an email" | PASS |
| S1-API-08 | Missing password is refused | 400 "password must be a string" | PASS |
| S1-API-09 | Verify without a token is unauthorized | 401 "Bearer token required" | PASS |
| S1-API-10 | Attempt after 3 failed logins needs a CAPTCHA, even with the right password | 428 and captchaRequired = true | PASS |
