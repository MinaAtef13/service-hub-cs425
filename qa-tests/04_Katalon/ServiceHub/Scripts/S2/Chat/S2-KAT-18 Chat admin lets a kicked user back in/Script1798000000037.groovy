// S2-KAT-18 - Chat admin lets a kicked user back in
// Owner: Alhuesin Ahmed - Module: Chat
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

Map user = App.demoUser()
Map admin = App.demoUser(App.CHAT_ADMIN)
App.openNewChannel(admin, [kick: [email: user.email]])
App.press('Let back in')
App.waitForText('//main', "${user.email} allowed back in.")
WebUI.verifyEqual(App.api('GET', "/chat/channels/${admin.channelId}/messages", user.token), [])
