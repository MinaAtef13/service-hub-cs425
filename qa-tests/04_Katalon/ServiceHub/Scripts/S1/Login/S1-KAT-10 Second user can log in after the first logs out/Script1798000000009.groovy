// S1-KAT-10 - Second user can log in after the first logs out
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

App.useSession(App.demoUser())
App.open('/login')
App.press('Log out')
App.seesMessage('Logged out.')
String second = App.newEmail()
App.logIn(second, 'password')
App.waitForText("//header//a[contains(@class,'login')]", second)
