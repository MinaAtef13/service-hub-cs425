// S4-KAT-15 - Post author deletes a comment of another user
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

Map author = App.demoUser()
String text = App.unique('Moderated')
Map post = App.api('POST', '/social/posts', author.token, [body: text])
App.api('POST', "/social/posts/${post._id}/comments", App.demoUser().token, [body: 'Off topic'])
App.useSession(author)
App.open('/community')
App.waitForText("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//div[@data-testid='comment']", 'Off topic')
App.click("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//button[normalize-space()='Delete comment']")
App.waitForCount("//section[@data-testid='post'][p[normalize-space()='${text}']]" + "//div[@data-testid='comment']", 0)
