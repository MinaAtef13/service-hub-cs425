// S3-KAT-16 - Coupon in small letters is accepted
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.openCartWith('Pro Plan (1 month)')
App.type(App.field('Coupon code'), 'welcome5')
App.press('Apply coupon')
App.waitForText("//*[@data-testid='discount']", '-\$5.00')
