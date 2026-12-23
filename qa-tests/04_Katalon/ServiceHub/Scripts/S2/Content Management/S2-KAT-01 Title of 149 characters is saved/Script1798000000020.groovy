// S2-KAT-01 - Title of 149 characters is saved
// Owner: Alhuesin Ahmed - Module: Content Management
import servicehub.App

App.useSession(App.demoUser())
App.open('/documents/live')
String title = App.unique('Long').padRight(149, 'x')
App.createDocument(title, 'Text')
App.waitForText("//div[@class='item'][b[normalize-space()='${title}']]", title)
