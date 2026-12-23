// S1-KAT-07 - Password is hidden while typing
// Owner: Moaz Moatasem - Module: Login
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

App.open('/login')
App.type(App.field('Password'), 'Secret123')
WebUI.verifyElementAttributeValue(App.object(App.field('Password')), 'type', 'password', App.WAIT)
