// S4-KAT-02 - Phone number can be removed
// Owner: Youssef Mohamed - Module: User Profile
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

Map user = App.registeredUser()
App.api('PATCH', '/auth/profile', user.token, [phone: '01001234567'])
App.openProfile(user)
App.waitForValue(App.field('Phone'), '01001234567')
App.type(App.field('Phone'), '')
App.press('Save profile')
App.seesMessage('Profile saved.')
WebUI.verifyEqual(App.api('GET', '/auth/profile', user.token).phone, '')
