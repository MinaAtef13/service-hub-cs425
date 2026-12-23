// S4-KAT-09 - Deleted account cannot log in
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

Map user = App.openProfile()
App.type(App.field('Password to confirm'), user.password)
App.press('Delete my account')
App.seesMessage('Your account was deleted.')
App.open('/login')
App.logIn(user.email, user.password)
App.seesMessage('Login failed. Check the email and password.')
