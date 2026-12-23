// S4-KAT-16 - Rejected friend request disappears
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

Map user = App.demoUser()
App.api('POST', '/social/friends', App.demoUser().token, [email: user.email])
App.useSession(user)
App.open('/community')
App.press('Reject')
App.waitForCount("//*[@data-testid='incoming']", 0)
App.waitForCount("//*[@data-testid='friend']", 0)
