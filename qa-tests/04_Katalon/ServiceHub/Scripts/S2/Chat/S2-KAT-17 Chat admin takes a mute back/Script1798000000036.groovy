// S2-KAT-17 - Chat admin takes a mute back
// Owner: Alhuesin Ahmed - Module: Chat
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

Map user = App.demoUser()
Map admin = App.demoUser(App.CHAT_ADMIN)
App.openNewChannel(admin, [mute: [email: user.email, minutes: 60]])
App.press('Unmute')
App.waitForText('//main', "${user.email} unmuted.")
WebUI.verifyEqual(App.api('POST', "/chat/channels/${admin.channelId}/messages", user.token, [body: 'I can write again']).body, 'I can write again')
