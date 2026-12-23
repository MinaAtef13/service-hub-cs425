// S2-KAT-02 - Arabic title is shown correctly
// Owner: Alhuesin Ahmed - Module: Content Management
import servicehub.App

App.useSession(App.demoUser())
App.open('/documents/live')
String title = App.unique('\u062E\u0637\u0629 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631')
App.createDocument(title, 'Text')
App.waitForText("//div[@class='item'][b[normalize-space()='${title}']]", title)
