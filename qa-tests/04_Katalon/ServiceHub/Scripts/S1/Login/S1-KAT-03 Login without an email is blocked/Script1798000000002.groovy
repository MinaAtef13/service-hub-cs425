// S1-KAT-03 - Login without an email is blocked
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

App.open('/login')
App.logIn('', 'password')
App.isBlocked('Email')
