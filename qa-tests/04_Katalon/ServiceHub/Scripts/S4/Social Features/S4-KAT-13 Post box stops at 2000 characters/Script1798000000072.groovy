// S4-KAT-13 - Post box stops at 2000 characters
// Owner: Youssef Mohamed - Module: Social Features
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

App.useSession(App.demoUser())
App.open('/community')
App.type(App.field('What is new?'), 'p' * 2001)
WebUI.verifyEqual(App.value(App.field('What is new?')).length(), 2000)
