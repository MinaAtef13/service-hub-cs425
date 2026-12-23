// S3-KAT-20 - PayPal email without a domain is blocked
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.openCartWith('Pro Plan (1 month)')
App.click("//input[@name='method'][@value='paypal']")
App.type(App.field('PayPal sandbox email'), 'buyer@')
App.click("//button[starts-with(normalize-space(),'Pay ')]")
App.isBlocked('PayPal sandbox email')
