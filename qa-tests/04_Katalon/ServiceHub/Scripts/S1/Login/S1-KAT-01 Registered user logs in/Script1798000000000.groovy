// S1-KAT-01 - Registered user logs in
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

Map user = App.registeredUser()
App.open('/login')
App.logIn(user.email, user.password)
App.seesMessage('Logged in.')
