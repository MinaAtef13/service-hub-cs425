// S2-KAT-10 - Activity feed records the deletion
// Owner: Alhuesin Ahmed - Module: Content Management
import servicehub.App

Map user = App.demoUser()
String title = App.unique('Removed')
App.api('POST', '/documents', user.token, [title: title, content: 'Text'])
App.useSession(user)
App.open('/documents/live')
App.click("//div[@class='item'][b[normalize-space()='${title}']]" + "//button[normalize-space()='Delete']")
App.waitFor("//div[@class='item'][span='document.deleted'][contains(.,'${title} was deleted')]")
