// S2-KAT-15 - Normal user sees no admin tools
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

Map user = App.openNewChannel()
App.waitForText('//main', "Logged in as ${user.email}")
App.waitForCount("//button[normalize-space()='Mute' or normalize-space()='Kick']", 0)
