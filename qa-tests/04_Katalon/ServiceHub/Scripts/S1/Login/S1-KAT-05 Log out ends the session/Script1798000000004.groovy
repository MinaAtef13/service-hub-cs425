// S1-KAT-05 - Log out ends the session
// Owner: Moaz Moatasem - Module: Login
import servicehub.App

App.useSession(App.demoUser())
App.open('/login')
App.press('Log out')
App.seesMessage('Logged out.')
App.open('/orders')
App.seesMessage('Log in first.')
