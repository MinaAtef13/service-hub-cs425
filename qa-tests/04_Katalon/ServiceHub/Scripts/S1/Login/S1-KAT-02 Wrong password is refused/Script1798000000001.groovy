// S1-KAT-02 - Wrong password is refused
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

Map user = App.registeredUser()
App.open('/login')
App.logIn(user.email, 'Wrong0000')
App.seesMessage('Login failed. Check the email and password.')
