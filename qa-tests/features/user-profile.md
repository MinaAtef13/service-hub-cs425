# User Profile

Shows and changes the account of the user: name, phone, bio, picture, password.

- Pages: /profile
- API: GET and PATCH /auth/profile, POST /auth/change-password, POST /auth/logout-all, POST /auth/delete-account
- Tested: Fields, picture, password, log out everywhere, delete account
- Not tested: Demo logins have no profile, so tests register their own account

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Name | 1 to 80 characters | 0, 1, 80, 81 |
| Phone | Empty, or 7 to 20 digits; + and spaces allowed | 6, 7, 20, 21 |
| Bio | At most 500 characters | 500, 501 |
| New password | 8 to 72 characters with a letter and a digit | 7, 8, 72, 73 |
| Picture | PNG or JPEG, at most 1,000,000 bytes | 1,000,000 and 1,000,001 |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-EPB-01 | BVA: Name length - at the minimum: 1 | 200, name saved | PASS |
| S4-EPB-02 | BVA: Name length - at the maximum: 80 | 200, name saved | PASS |
| S4-EPB-03 | EP: Name - invalid: only spaces | 400, a name without visible text is refused like an empty name | FAIL (DEF-003) |
| S4-EPB-04 | BVA: Phone digits - at the minimum: 7 | 200, phone saved | PASS |
| S4-EPB-05 | BVA: Phone digits - just below the minimum: 6 | 400, 7 to 20 digits | PASS |
| S4-EPB-06 | BVA: Phone digits - at the maximum: 20 | 200, phone saved | PASS |
| S4-EPB-07 | EP: Phone - invalid: 7 characters but only 4 digits | 400, 7 to 20 digits | FAIL (DEF-005) |
| S4-EPB-08 | BVA: New password length - at the minimum: 8 | 200, password changed | PASS |
| S4-EPB-09 | EP: New password - invalid: no letter | 400, at least one letter and one digit | PASS |
| S4-EPB-10 | EP: Picture type - invalid: GIF | 400, PNG or JPEG only | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-KAT-01 | Bio is saved and shown again | "Profile saved." and the bio is there after a reload | PASS |
| S4-KAT-02 | Phone number can be removed | "Profile saved." and the phone is empty in the API | PASS |
| S4-KAT-03 | Phone number of 21 digits is refused | "phone must be 7 to 20 digits" | PASS |
| S4-KAT-04 | User logs in with the changed password | "Password changed.", then "Logged in." | PASS |
| S4-KAT-05 | New password without a digit is refused | "at least one letter and one digit" | PASS |
| S4-KAT-06 | New password of 7 characters is refused | "password must be 8 to 72 characters" | PASS |
| S4-KAT-07 | Log out on every device leaves the profile page | "You are logged out on every device." and the form disappears | PASS |
| S4-KAT-08 | Account is not deleted with a wrong password | "Current password is wrong" and the form stays | PASS |
| S4-KAT-09 | Deleted account cannot log in | "Your account was deleted.", then "Login failed. Check the email and password." | PASS |
| S4-KAT-10 | Visitor is asked to log in or sign up | "Log in first." with links to log in and sign up | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-SEL-01 | Profile page shows the registered name and email | Shows the registered name and email | PASS |
| S4-SEL-02 | New name is kept after a reload | "Profile saved." and the name is there after a reload | PASS |
| S4-SEL-03 | Name field stops at 80 characters | The field keeps 80 characters | PASS |
| S4-SEL-04 | Profile without a name is blocked | Browser blocks the form at the name | PASS |
| S4-SEL-05 | Phone number with letters is refused | "phone must be 7 to 20 digits" | PASS |
| S4-SEL-06 | International phone number with a plus sign is saved | "Profile saved." and the phone is there after a reload | PASS |
| S4-SEL-07 | PNG picture is uploaded and shown | "Profile saved." and the picture is shown 96 pixels wide | PASS |
| S4-SEL-08 | Text file with a .png name is refused | "The picture must be a PNG or JPEG image" and no picture is shown | PASS |
| S4-SEL-09 | Wrong current password cannot change the password | "Current password is wrong" | PASS |
| S4-SEL-10 | Demo login is told that it has no profile | "This is a demo login without a profile. Sign up to get one." and no form | PASS |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-API-01 | Read the own profile | 200 with email and name, empty phone and bio, no password hash | PASS |
| S4-API-02 | Update name and phone with PATCH | 200 and the new values when read again | PASS |
| S4-API-03 | Bio of 500 characters is accepted (at the maximum) | 200 and the full bio | PASS |
| S4-API-04 | Bio of 501 characters is refused (just above the maximum) | 400 "bio must be shorter than or equal to 500 characters" | PASS |
| S4-API-05 | Name of 81 characters is refused (just above the maximum of 80) | 400 "name must be shorter than or equal to 80 characters" | PASS |
| S4-API-06 | New password of 72 characters is accepted and works (at the maximum) | 200; login with the new password gives 201 | PASS |
| S4-API-07 | New password of 73 characters is refused (just above the maximum) | 400 "password must be 8 to 72 characters" | PASS |
| S4-API-08 | Profile without a token is unauthorized | 401 "Bearer token required" | PASS |
| S4-API-09 | Picture of 1,000,001 bytes is refused, 1,000,000 bytes is accepted | 200 at the limit, then 400 "The picture must be smaller than 1 MB" | PASS |
| S4-API-10 | Log out on every device ends the old token | 200, then 401 with the old token | PASS |
