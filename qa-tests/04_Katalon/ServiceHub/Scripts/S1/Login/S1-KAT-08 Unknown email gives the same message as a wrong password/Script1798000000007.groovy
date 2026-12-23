// S1-KAT-08 - Unknown email gives the same message as a wrong password
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

App.open('/login')
App.logIn(App.newEmail(), 'Wrong0000')
App.seesMessage('Login failed. Check the email and password.')
