// S2-KAT-09 - Project id cannot be changed while editing
// Owner: Alhuesin Ahmed - Module: Content Management
import servicehub.App

Map user = App.demoUser()
String title = App.unique('Fixed project')
App.api('POST', '/documents', user.token, [title: title, content: 'Text'])
App.useSession(user)
App.open('/documents/live')
App.waitForCount(App.field('Project id (optional)'), 1)
App.click("//div[@class='item'][b[normalize-space()='${title}']]" + "//button[normalize-space()='Edit']")
App.waitFor("//h2[normalize-space()='Edit document']")
App.waitForCount(App.field('Project id (optional)'), 0)
