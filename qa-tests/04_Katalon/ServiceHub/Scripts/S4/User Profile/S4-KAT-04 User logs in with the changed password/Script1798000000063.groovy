// S4-KAT-04 - User logs in with the changed password
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

Map user = App.openProfile()
App.changePassword(user.password, 'Changed123')
App.seesMessage('Password changed.')
App.open('/login')
App.press('Log out')
App.logIn(user.email, 'Changed123')
App.seesMessage('Logged in.')
