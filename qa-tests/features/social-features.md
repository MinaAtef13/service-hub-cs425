# Social Features

Posts with pictures, likes, comments and friend requests.

- Pages: /community
- API: GET and POST /social/posts, PATCH and DELETE /social/posts/:id, POST .../like, POST and DELETE .../comments, GET and POST /social/friends, POST .../accept, DELETE /social/friends/:id
- Tested: Posts, likes, comments, search, friends
- Not tested: GIF pictures in posts are allowed but only PNG is uploaded

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Post | 1 to 2000 characters | 1, 1999, 2000, 2001 |
| Comment | 1 to 500 characters | 1, 500, 501 |
| Search text | At most 100 characters | 100, 101 |
| Post picture | PNG, JPEG or GIF | - |
| Friend email | A valid email of another user | - |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-EPB-11 | BVA: Post length - at the minimum: 1 | 201, post published | PASS |
| S4-EPB-12 | BVA: Post length - just below the maximum: 1999 | 201, post published | PASS |
| S4-EPB-13 | EP: Post text - invalid: only spaces | 400, body should not be empty | PASS |
| S4-EPB-14 | BVA: Comment length - at the maximum: 500 | 201, comment added | PASS |
| S4-EPB-15 | BVA: Comment length - at the minimum: 1 | 201, comment added | PASS |
| S4-EPB-16 | EP: Comment text - invalid: only spaces | 400, body should not be empty | PASS |
| S4-EPB-17 | BVA: Search text length - at the maximum: 100 | 200, no posts | PASS |
| S4-EPB-18 | BVA: Search text length - just above the maximum: 101 | 400, at most 100 characters | PASS |
| S4-EPB-19 | EP: Post picture type - invalid: PDF file | 400, PNG, JPEG or GIF only | PASS |
| S4-EPB-20 | EP: Friend email - invalid: no domain | 400, email must be an email | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-KAT-11 | New post is the first post of the page | The new post is the first post of the page | PASS |
| S4-KAT-12 | Empty post is blocked | Browser blocks the form at the post box | PASS |
| S4-KAT-13 | Post box stops at 2000 characters | The box keeps 2000 characters | PASS |
| S4-KAT-14 | Likes of two users are added up | The counter goes from 1 to 2 | PASS |
| S4-KAT-15 | Post author deletes a comment of another user | The comment disappears | PASS |
| S4-KAT-16 | Rejected friend request disappears | The request disappears and no friend is added | PASS |
| S4-KAT-17 | Friend can be removed | The friend disappears from the list | PASS |
| S4-KAT-18 | Second friend request to the same user is refused | "You are already friends or a request is pending" | PASS |
| S4-KAT-19 | Post search without a match shows no posts | No post is shown | PASS |
| S4-KAT-20 | Empty comment is blocked | Browser blocks the form at the comment field; no comment is added | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-SEL-11 | Post box is empty again after publishing | "Post published." and the box is empty | PASS |
| S4-SEL-12 | Picture is shown inside the post | The picture is shown inside the post | PASS |
| S4-SEL-13 | Cancelled edit keeps the old text | The post keeps its old text | PASS |
| S4-SEL-14 | Second click on Like takes the like back | "Unlike (1)", then "Like (0)" | PASS |
| S4-SEL-15 | Posts of other users have no Edit and Delete buttons | The post has no Edit and Delete buttons | PASS |
| S4-SEL-16 | Post search shows only matching posts | Only that post is shown | PASS |
| S4-SEL-17 | Comment appears under the post with its author | The comment appears under the post with the email of its author | PASS |
| S4-SEL-18 | Sent friend request is shown as pending | "Friend request sent." and the request is shown as pending | PASS |
| S4-SEL-19 | Accepted friend request becomes a friend | The sender is in the friend list and the request is gone | PASS |
| S4-SEL-20 | Friend request to the own email is refused | "You cannot add yourself" and no request | PASS |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S4-API-11 | Publish a post | 201 with author and text, no likes and no comments | PASS |
| S4-API-12 | Post list contains the newest post first | 200 and that post is the first | PASS |
| S4-API-13 | Post of 2000 characters is accepted (at the maximum) | 201 and the full text | PASS |
| S4-API-14 | Post of 2001 characters is refused (just above the maximum) | 400 "body must be shorter than or equal to 2000 characters" | PASS |
| S4-API-15 | Author edits the post with PATCH | 200 and the new text | PASS |
| S4-API-16 | Another user cannot edit the post | 403 "Only the author can change this post" | PASS |
| S4-API-17 | Author deletes the post | 200 deleted = true and the post is not in the list | PASS |
| S4-API-18 | Comment of 501 characters is refused (just above the maximum of 500) | 400 "body must be shorter than or equal to 500 characters" | PASS |
| S4-API-19 | Like of an unknown post returns 404 | 404 "Post not found" | PASS |
| S4-API-20 | Post list without a token is unauthorized | 401 "Bearer token required" | PASS |
