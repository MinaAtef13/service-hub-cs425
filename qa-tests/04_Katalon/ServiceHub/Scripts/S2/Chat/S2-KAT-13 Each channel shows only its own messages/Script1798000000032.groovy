// S2-KAT-13 - Each channel shows only its own messages
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

Map user = App.openNewChannel()
Map second = App.api('POST', '/chat/channels', user.token, [name: App.unique('second')])
App.api('POST', "/chat/channels/${user.channelId}/messages", user.token, [body: 'Only in the first'])
App.waitFor("//div[@class='item']/div[.='Only in the first']")
App.open('/chat/live')
App.click("//aside//button[normalize-space()='# ${second.name}']")
App.waitFor("//h2[normalize-space()='# ${second.name}']")
App.waitForText('//main', 'No messages yet. Say hello!')
App.waitForCount("//div[@class='item']/div[.='Only in the first']", 0)
