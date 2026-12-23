// S3-KAT-10 - Product card shows category, price and description
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
String card = "//section[@data-testid='product'][h2='Wireless Mouse']"
App.waitForText(card, 'hardware')
App.waitForText(card, '\$24.99')
App.waitForText(card, 'Quiet mouse with USB receiver')
