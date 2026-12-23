// S2-KAT-06 - Team member edits the document of another user
// Owner: Alhuesin Ahmed - Module: Content Management
import servicehub.App

String title = App.unique('Shared')
App.api('POST', '/documents', App.demoUser().token, [title: title, content: 'Text'])
App.useSession(App.demoUser())
App.open('/documents/live')
App.click("//div[@class='item'][b[normalize-space()='${title}']]" + "//button[normalize-space()='Edit']")
App.waitFor("//button[normalize-space()='Save changes']")
App.type(App.field('Markdown content'), 'Text of the team member')
App.press('Save changes')
App.waitForText("//div[@class='item'][b[normalize-space()='${title}']]", 'v2')
