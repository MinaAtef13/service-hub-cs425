// S3-KAT-11 - Empty cart removes every product
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.openCartWith('Pro Plan (1 month)', 'Team Plan (1 month)')
App.press('Empty cart')
App.waitForText("//*[@data-testid='empty-cart']", 'Your cart is empty.')
