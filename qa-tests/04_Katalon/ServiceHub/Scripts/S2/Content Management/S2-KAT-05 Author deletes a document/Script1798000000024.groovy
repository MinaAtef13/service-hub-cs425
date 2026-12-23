// S2-KAT-05 - Author deletes a document
// Owner: Alhuesin Ahmed - Module: Content Management
import servicehub.App

Map user = App.demoUser()
String title = App.unique('Delete')
App.api('POST', '/documents', user.token, [title: title, content: 'Text'])
App.useSession(user)
App.open('/documents/live')
App.click("//div[@class='item'][b[normalize-space()='${title}']]" + "//button[normalize-space()='Delete']")
App.seesMessage('Document deleted.')
App.waitForCount("//div[@class='item'][b[normalize-space()='${title}']]", 0)
