// S3-KAT-14 - Unknown coupon is refused
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.openCartWith('Pro Plan (1 month)')
App.type(App.field('Coupon code'), 'FREE100')
App.press('Apply coupon')
App.seesMessage('This coupon code does not exist')
