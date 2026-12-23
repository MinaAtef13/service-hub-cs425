// S2-KAT-03 - HTML in the content stays plain text
// Owner: Alhuesin Ahmed - Module: Content Management
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import servicehub.App

Map user = App.demoUser()
String title = App.unique('Html')
App.api('POST', '/documents', user.token, [title: title, content: '<b>bold</b><script>alert(1)</script>'])
App.useSession(user)
App.open('/documents/live')
App.click("//div[@class='item'][b[normalize-space()='${title}']]" + "//button[normalize-space()='Edit']")
App.waitFor("//button[normalize-space()='Save changes']")
WebUI.verifyEqual(App.value(App.field('Markdown content')), '<b>bold</b><script>alert(1)</script>')
