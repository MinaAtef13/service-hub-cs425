// S4-KAT-12 - Empty post is blocked
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

App.useSession(App.demoUser())
App.open('/community')
App.waitFor(App.field('What is new?'))
App.press('Publish')
App.isBlocked('What is new?')
