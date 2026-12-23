// S4-KAT-19 - Post search without a match shows no posts
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

Map user = App.demoUser()
App.api('POST', '/social/posts', user.token, [body: 'Any post'])
App.useSession(user)
App.open('/community')
App.waitFor("(//section[@data-testid='post'])[1]")
App.type(App.field('Search posts'), 'zzzz-no-post')
App.press('Search posts')
App.waitForCount("//section[@data-testid='post']", 0)
