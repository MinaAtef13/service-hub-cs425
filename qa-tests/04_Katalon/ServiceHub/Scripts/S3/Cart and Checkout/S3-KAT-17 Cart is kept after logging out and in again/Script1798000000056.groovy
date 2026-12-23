// S3-KAT-17 - Cart is kept after logging out and in again
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

Map user = App.openCartWith('Pro Plan (1 month)')
App.open('/login')
App.press('Log out')
App.seesMessage('Logged out.')
App.logIn(user.email, 'password')
App.seesMessage('Logged in.')
App.open('/cart')
App.waitForText("//*[@data-testid='cart-line']", 'Pro Plan (1 month)')
