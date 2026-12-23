// S4-KAT-17 - Friend can be removed
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

Map user = App.demoUser()
Map friend = App.demoUser()
App.api('POST', '/social/friends', friend.token, [email: user.email])
String id = App.api('GET', '/social/friends', user.token).incoming[0].id
App.api('POST', "/social/friends/${id}/accept", user.token)
App.useSession(user)
App.open('/community')
App.waitForText("//*[@data-testid='friend']", friend.email)
App.press('Remove friend')
App.seesMessage('Friend removed.')
App.waitForCount("//*[@data-testid='friend']", 0)
