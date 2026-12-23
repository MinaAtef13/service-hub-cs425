// S2-KAT-14 - Messages are still there after a reload
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

Map user = App.openNewChannel()
App.type(App.field('Message'), 'Keep me')
App.press('Send')
App.waitFor("//div[@class='item'][b='${user.email}']/div[.='Keep me']")
App.open('/chat/live')
App.click("//aside//button[normalize-space()='# ${user.channelName}']")
App.waitFor("//div[@class='item'][b='${user.email}']/div[.='Keep me']")
