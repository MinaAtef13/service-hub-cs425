// S2-KAT-19 - Channel shows who is online
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

Map user = App.openNewChannel()
App.waitForText("//p[contains(.,'Online here:')]", user.email)
