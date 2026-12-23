// S2-KAT-11 - Enter key sends the message
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

Map user = App.openNewChannel()
App.type(App.field('Message'), 'Sent with Enter')
App.pressEnter('Message')
App.waitFor("//div[@class='item'][b='${user.email}']/div[.='Sent with Enter']")
