// S3-KAT-15 - Removed coupon brings the full price back
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.openCartWith('Pro Plan (1 month)')
App.type(App.field('Coupon code'), 'SAVE10')
App.press('Apply coupon')
App.waitForText("//*[@data-testid='total']", '\$50.27')
App.press('Remove coupon')
App.waitForText("//*[@data-testid='total']", '\$55.86')
