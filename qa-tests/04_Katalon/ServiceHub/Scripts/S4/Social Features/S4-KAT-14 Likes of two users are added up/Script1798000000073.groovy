// S4-KAT-14 - Likes of two users are added up
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

Map author = App.demoUser()
String text = App.unique('Popular')
Map post = App.api('POST', '/social/posts', author.token, [body: text])
App.api('POST', "/social/posts/${post._id}/like", author.token)
App.useSession(App.demoUser())
App.open('/community')
App.waitForText("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//button[@data-testid='like']", 'Like (1)')
App.click("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//button[@data-testid='like']")
App.waitForText("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//button[@data-testid='like']", 'Unlike (2)')
