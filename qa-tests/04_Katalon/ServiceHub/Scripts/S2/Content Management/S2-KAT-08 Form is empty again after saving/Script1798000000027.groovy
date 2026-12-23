// S2-KAT-08 - Form is empty again after saving
// Owner: Alhuesin Ahmed - Module: Content Management
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

App.useSession(App.demoUser())
App.open('/documents/live')
App.createDocument(App.unique('Clear'), 'Text')
App.seesMessage('Document saved.')
WebUI.verifyEqual(App.value(App.field('Document title')), '')
WebUI.verifyEqual(App.value(App.field('Markdown content')), '')
