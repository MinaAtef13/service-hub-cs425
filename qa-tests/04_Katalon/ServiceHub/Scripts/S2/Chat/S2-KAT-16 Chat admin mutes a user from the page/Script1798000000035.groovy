// S2-KAT-16 - Chat admin mutes a user from the page
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

Map user = App.demoUser()
App.openNewChannel(App.demoUser(App.CHAT_ADMIN))
App.type(App.field('User email'), user.email)
App.press('Mute')
App.waitForText('//main', "${user.email} muted for 5 min.")
