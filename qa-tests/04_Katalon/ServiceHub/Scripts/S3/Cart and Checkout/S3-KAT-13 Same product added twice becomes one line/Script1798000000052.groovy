// S3-KAT-13 - Same product added twice becomes one line
// Owner: Ahmed Tamer - Module: Cart and Checkout
import servicehub.App

App.useSession(App.demoUser())
App.open('/shop')
String add = "//section[h2='Pro Plan (1 month)']//button[normalize-space()='Add to cart']"
2.times {
	App.open('/shop')
	App.click(add)
	App.seesMessage('was added to your cart')
}
App.open('/cart')
App.waitForCount("//*[@data-testid='cart-line']", 1)
App.waitForText("//*[@data-testid='subtotal']", '\$98.00')
