// S4-KAT-20 - Empty comment is blocked
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

Map user = App.demoUser()
String text = App.unique('No comment')
App.api('POST', '/social/posts', user.token, [body: text])
App.useSession(user)
App.open('/community')
App.click("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//button[normalize-space()='Comment']")
App.isBlocked('Write a comment')
App.waitForCount("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//div[@data-testid='comment']", 0)
