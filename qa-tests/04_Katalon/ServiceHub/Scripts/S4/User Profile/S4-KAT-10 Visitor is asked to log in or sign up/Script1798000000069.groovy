// S4-KAT-10 - Visitor is asked to log in or sign up
// Owner: Youssef Mohamed - Module: User Profile
import servicehub.App

App.open('/profile')
App.seesMessage('Log in first.')
App.waitForCount("//main//a[@href='/login'] | //main//a[@href='/signup']", 2)
