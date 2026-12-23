// S4-KAT-08 - Account is not deleted with a wrong password
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

App.openProfile()
App.type(App.field('Password to confirm'), 'NotMine123')
App.press('Delete my account')
App.seesMessage('Current password is wrong')
App.waitForCount("//button[normalize-space()='Save profile']", 1)
