// S3-KAT-18 - Visitor must log in to use the cart
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.open('/shop')
App.click("//section[h2='Pro Plan (1 month)']//button[normalize-space()='Add to cart']")
App.seesMessage('Log in first to use the cart.')
