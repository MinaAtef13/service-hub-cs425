// S4-KAT-05 - New password without a digit is refused
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

Map user = App.openProfile()
App.changePassword(user.password, 'OnlyLetters')
App.seesMessage('at least one letter and one digit')
