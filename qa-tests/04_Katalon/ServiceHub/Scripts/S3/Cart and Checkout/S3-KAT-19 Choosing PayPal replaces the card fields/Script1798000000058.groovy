// S3-KAT-19 - Choosing PayPal replaces the card fields
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.openCartWith('Pro Plan (1 month)')
App.waitForCount(App.field('Card number'), 1)
App.click("//input[@name='method'][@value='paypal']")
App.waitFor(App.field('PayPal sandbox email'))
App.waitForCount(App.field('Card number'), 0)
