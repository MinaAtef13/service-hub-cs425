// S4-KAT-03 - Phone number of 21 digits is refused
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

App.openProfile()
App.type(App.field('Phone'), '1' * 21)
App.press('Save profile')
App.seesMessage('phone must be 7 to 20 digits')
