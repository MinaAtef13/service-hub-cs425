// S1-KAT-04 - Login without a password is blocked
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

App.open('/login')
App.logIn(App.newEmail(), '')
App.isBlocked('Password')
