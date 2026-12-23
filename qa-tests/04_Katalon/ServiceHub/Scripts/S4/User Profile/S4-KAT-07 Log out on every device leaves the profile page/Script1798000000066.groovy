// S4-KAT-07 - Log out on every device leaves the profile page
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

App.openProfile()
App.press('Log out on every device')
App.seesMessage('You are logged out on every device.')
App.waitForCount("//button[normalize-space()='Save profile']", 0)
