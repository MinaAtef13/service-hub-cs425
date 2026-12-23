# Content Management

Creates, edits, versions and deletes shared documents, with an activity feed.

- Pages: /documents/live
- API: GET /documents, POST /documents, GET /documents/:id, PATCH /documents/:id, DELETE /documents/:id
- Tested: Create, edit, version conflict, delete rights, feed
- Not tested: The read-only board page /documents/board is not tested

## Rules

| Input | Rule | Boundary values |
|---|---|---|
| Title | Text of 1 to 150 characters | 0, 1, 149, 150, 151 |
| Content | Text is required | - |
| Project id | Optional, at most 100 characters | 100, 101 |
| Version | Whole number equal to the saved version | - |
| Changed fields | A title or a content | - |
| Document id | An id of 24 hexadecimal characters | - |

## EP/BVA design

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-EPB-01 | BVA: Title length - empty: 0 | 400, title should not be empty | PASS |
| S2-EPB-02 | BVA: Title length - at the minimum: 1 | 201, document created | PASS |
| S2-EPB-03 | EP: Title - invalid: only spaces | 400, a title without visible text is refused like an empty title | FAIL (DEF-002) |
| S2-EPB-04 | EP: Title type - invalid: number instead of text | 400, title must be a string | PASS |
| S2-EPB-05 | BVA: Project id length - at the maximum: 100 | 201, document created | PASS |
| S2-EPB-06 | BVA: Project id length - just above the maximum: 101 | 400, at most 100 characters | PASS |
| S2-EPB-07 | EP: Content - valid: Arabic text, emoji and HTML | 201, content stored unchanged | PASS |
| S2-EPB-08 | EP: Version type - invalid: text instead of number | 400, version must be an integer | PASS |
| S2-EPB-09 | EP: Changed fields - invalid: nothing to change | 400, provide a title or content | PASS |
| S2-EPB-10 | EP: Document id - invalid: not an ObjectId | 400, not a valid id | PASS |

## Katalon Studio

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-KAT-01 | Title of 149 characters is saved | Document is listed with the full title | PASS |
| S2-KAT-02 | Arabic title is shown correctly | Document is listed with the same Arabic title | PASS |
| S2-KAT-03 | HTML in the content stays plain text | The content field shows the HTML as plain text | PASS |
| S2-KAT-04 | Number of documents goes up by one | The number in the heading "Documents (n)" goes up by one | PASS |
| S2-KAT-05 | Author deletes a document | "Document deleted." and the row disappears | PASS |
| S2-KAT-06 | Team member edits the document of another user | The change is saved as version 2 | PASS |
| S2-KAT-07 | Document is linked to a project id | Saved document has projectId "project-42" | PASS |
| S2-KAT-08 | Form is empty again after saving | "Document saved." and both fields are empty | PASS |
| S2-KAT-09 | Project id cannot be changed while editing | The Project id field is not shown while editing | PASS |
| S2-KAT-10 | Activity feed records the deletion | Activity feed shows "document.deleted" with the title | PASS |

## Selenium WebDriver

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-SEL-01 | New document appears in the list as version 1 | Document is listed with "v1" | PASS |
| S2-SEL-02 | Title field stops at 150 characters | The field keeps 150 characters | PASS |
| S2-SEL-03 | Document without a title is blocked | Browser blocks the form at the title | PASS |
| S2-SEL-04 | Document without content is blocked | Browser blocks the form at the content | PASS |
| S2-SEL-05 | Edit loads the saved title and content | Form holds the saved title and content | PASS |
| S2-SEL-06 | Saved change raises the version to 2 | Row shows "v2" and the API returns "New text" | PASS |
| S2-SEL-07 | Cancel edit clears the form and keeps the document | Form is empty and the row still shows "v1" | PASS |
| S2-SEL-08 | Document of another user cannot be deleted | "Only the author can delete this document" and the row stays | PASS |
| S2-SEL-09 | Activity feed shows the new document without a reload | Activity feed shows "&lt;title> was created" without a reload | PASS |
| S2-SEL-10 | Save conflict shows a readable message | Readable message "Somebody changed this document. Open it again before you save." | FAIL (DEF-001) |

## Postman and Jest

| Case | Description | Expected | Result |
|---|---|---|---|
| S2-API-01 | Create a document | 201, the same title and content, author and version 1 | PASS |
| S2-API-02 | Read one document with its content | 200 with the full content | PASS |
| S2-API-03 | Document list leaves the content out | 200; the row has a title but no content | PASS |
| S2-API-04 | Update the title with PATCH | 200, new title, version 2 | PASS |
| S2-API-05 | Title of 150 characters is accepted (at the maximum) | 201 and the full title | PASS |
| S2-API-06 | Title of 151 characters is refused (just above the maximum) | 400 "title must be shorter than or equal to 150 characters" | PASS |
| S2-API-07 | Missing content is refused | 400 "content must be a string" | PASS |
| S2-API-08 | Update with an old version number is refused | 409 "Somebody changed this document" | PASS |
| S2-API-09 | Author deletes the document and it is gone | 200 deleted = true, then 404 | PASS |
| S2-API-10 | Unknown document id returns 404 | 404 "Document not found" | PASS |
