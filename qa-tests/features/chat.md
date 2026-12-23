# Chat

Channels with live messages, and moderation by a chat admin.

- Pages: /chat/live
- API: GET and POST /chat/channels, GET and POST /chat/channels/:id/messages, POST .../mute, .../unmute, .../kick, .../unkick
- Tested: Channels, messages, limits, mute and kick
- Not tested: A mute that ends by itself after its time is not waited for

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Channel name | 1 to 80 characters | 80, 81 |
| Message | 1 to 1000 characters | 1, 1000, 1001 |
| History limit | Whole number from 1 to 200 | 0, 1, 200, 201 |
| Mute minutes | Whole number from 1 to 1440 | 0, 1, 1440, 1441 |
| Messages in 10 seconds | At most 5 for each user | 5, 6 |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-EPB-11 | BVA: Channel name length - at the maximum: 80 | 201, channel created | PASS |
| S2-EPB-12 | BVA: Channel name length - just above the maximum: 81 | 400, at most 80 characters | PASS |
| S2-EPB-13 | BVA: Message length - at the minimum: 1 | 201, message sent | PASS |
| S2-EPB-14 | BVA: History limit - just below the minimum: 0 | 400, 1 to 200 | PASS |
| S2-EPB-15 | BVA: History limit - at the minimum: 1 | 200, only the newest message | PASS |
| S2-EPB-16 | BVA: Mute minutes - just below the minimum: 0 | 400, at least 1 | PASS |
| S2-EPB-17 | BVA: Mute minutes - at the minimum: 1 | 200, user muted | PASS |
| S2-EPB-18 | BVA: Mute minutes - just above the maximum: 1441 | 400, 1 to 1440 | PASS |
| S2-EPB-19 | BVA: Messages within 10 seconds - at the limit: 5 | 201, fifth message sent | PASS |
| S2-EPB-20 | EP: History limit type - invalid: decimal number | 400, whole number needed | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-KAT-11 | Enter key sends the message | Message appears with the email of the sender | PASS |
| S2-KAT-12 | HTML in a message is shown as text | Message is shown as text and no image is created | PASS |
| S2-KAT-13 | Each channel shows only its own messages | The message of the first channel is not shown | PASS |
| S2-KAT-14 | Messages are still there after a reload | The message is still there | PASS |
| S2-KAT-15 | Normal user sees no admin tools | "Logged in as &lt;email>" is shown, without Mute and Kick buttons | PASS |
| S2-KAT-16 | Chat admin mutes a user from the page | "&lt;email> muted for 5 min." | PASS |
| S2-KAT-17 | Chat admin takes a mute back | "&lt;email> unmuted." and the user can write again | PASS |
| S2-KAT-18 | Chat admin lets a kicked user back in | "&lt;email> allowed back in." and the user can read the channel | PASS |
| S2-KAT-19 | Channel shows who is online | "Online here:" shows the email of the user | PASS |
| S2-KAT-20 | New channel without messages says so | "No messages yet. Say hello!" | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-SEL-11 | New channel is created and opened | The new channel is opened | PASS |
| S2-SEL-12 | Channel name of only spaces keeps Create disabled | Create is disabled for spaces and enabled for "a" | PASS |
| S2-SEL-13 | Sent message shows the email of the sender | Message appears with the email of the sender | PASS |
| S2-SEL-14 | Message box stops at 1000 characters | The field keeps 1000 characters | PASS |
| S2-SEL-15 | Message of only spaces is not sent | Only "Real message" is shown | PASS |
| S2-SEL-16 | Message of another user arrives without a reload | Message appears without a reload | PASS |
| S2-SEL-17 | Sixth message within 10 seconds is refused and its text is kept | "at most 5 messages every 10 seconds"; the text stays in the field | PASS |
| S2-SEL-18 | Muted user is told how long the mute lasts | "You can write again in 5 minute(s)" | PASS |
| S2-SEL-19 | Kicked user loses the open channel at once | "You were removed from this channel by a chat admin"; channel and message box disappear | PASS |
| S2-SEL-20 | Logged-out visitor sees no channels | "Log in first" and no channel list | PASS |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-API-11 | Create a channel | 201 with the name and the creator | PASS |
| S2-API-12 | Channel list shows the number of messages | 200, messageCount 2 and the last message "Second" | PASS |
| S2-API-13 | Send a message and read it in the history | 201; the history holds the message and its sender | PASS |
| S2-API-14 | Message of 1000 characters is accepted (at the maximum) | 201 and the full text | PASS |
| S2-API-15 | Message of 1001 characters is refused (just above the maximum) | 400 "body must be shorter than or equal to 1000 characters" | PASS |
| S2-API-16 | History limit of 200 is accepted (at the maximum) | 200 and an empty list | PASS |
| S2-API-17 | History limit of 201 is refused (just above the maximum) | 400 "limit must be a whole number from 1 to 200" | PASS |
| S2-API-18 | Chat admin mutes a user for 1440 minutes (at the maximum) | 200 and the user is in the muted list | PASS |
| S2-API-19 | A normal user cannot mute anybody | 403 | PASS |
| S2-API-20 | Channel name of only spaces is refused as invalid input | 400, invalid input | FAIL (DEF-004) |
