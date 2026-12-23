// S3-KAT-12 - Subtotal adds up two products
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.openCartWith('Pro Plan (1 month)', 'Team Plan (1 month)')
App.waitForCount("//*[@data-testid='cart-line']", 2)
App.waitForText("//*[@data-testid='subtotal']", '\$78.00')
App.waitForText("//*[@data-testid='total']", '\$88.92')
