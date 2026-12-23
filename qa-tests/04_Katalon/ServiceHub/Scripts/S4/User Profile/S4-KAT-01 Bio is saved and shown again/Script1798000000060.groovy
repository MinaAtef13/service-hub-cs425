// S4-KAT-01 - Bio is saved and shown again
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

App.openProfile()
App.type(App.field('Bio'), 'Quality engineer from Cairo')
App.press('Save profile')
App.seesMessage('Profile saved.')
App.open('/profile')
App.waitForValue(App.field('Bio'), 'Quality engineer from Cairo')
