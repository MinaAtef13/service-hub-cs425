// S2-KAT-04 - Number of documents goes up by one
// Owner: Alhuesin Ahmed - Module: Content Management
import servicehub.App

Map user = App.demoUser()
App.useSession(user)
int before = App.api('GET', '/documents', user.token).size()
App.open('/documents/live')
App.waitFor("//h2[normalize-space()='Documents (${before})']")
App.createDocument(App.unique('Counted'), 'Text')
App.waitFor("//h2[normalize-space()='Documents (${before + 1})']")
