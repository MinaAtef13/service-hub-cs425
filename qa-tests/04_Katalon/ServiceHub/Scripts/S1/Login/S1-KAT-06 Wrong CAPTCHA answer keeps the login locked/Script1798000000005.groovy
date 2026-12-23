// S1-KAT-06 - Wrong CAPTCHA answer keeps the login locked
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

Map user = App.registeredUser()
3.times { App.failLogin(user.email) }
App.open('/login')
App.logIn(user.email, user.password)
App.waitForText("//*[@data-testid='captcha-question']", 'What is')
App.type("//*[@data-testid='captcha']", '999')
App.press('Log in')
App.seesMessage('CAPTCHA answer is wrong or expired')
