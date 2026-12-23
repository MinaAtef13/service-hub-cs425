// S1-KAT-09 - Password of 5 characters is refused with the general message
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

App.open('/login')
App.logIn(App.newEmail(), 'abcde')
App.seesMessage('Login failed. Check the email and password.')
