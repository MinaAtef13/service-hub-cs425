// S2-KAT-07 - Document is linked to a project id
// Owner: Alhuesin Ahmed - Module: Content Management
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

Map user = App.demoUser()
App.useSession(user)
App.open('/documents/live')
String title = App.unique('Project document')
App.type(App.field('Project id (optional)'), 'project-42')
App.createDocument(title, 'Text')
App.waitForText("//div[@class='item'][b[normalize-space()='${title}']]", title)
WebUI.verifyEqual(App.api('GET', '/documents', user.token).find { it.title == title }.projectId, 'project-42')
