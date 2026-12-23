// S4-KAT-11 - New post is the first post of the page
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

App.useSession(App.demoUser())
App.open('/community')
String text = App.unique('First')
App.type(App.field('What is new?'), text)
App.press('Publish')
App.waitForText("(//section[@data-testid='post'])[1]", text)
