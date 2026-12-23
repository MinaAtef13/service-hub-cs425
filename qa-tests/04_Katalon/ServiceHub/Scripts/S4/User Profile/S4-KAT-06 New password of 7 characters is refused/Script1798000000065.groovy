// S4-KAT-06 - New password of 7 characters is refused
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

Map user = App.openProfile()
App.changePassword(user.password, 'Short12')
App.seesMessage('password must be 8 to 72 characters')
