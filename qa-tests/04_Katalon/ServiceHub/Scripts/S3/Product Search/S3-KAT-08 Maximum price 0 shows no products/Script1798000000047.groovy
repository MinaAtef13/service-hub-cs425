// S3-KAT-08 - Maximum price 0 shows no products
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.type(App.field('Max price (\$)'), '0')
App.press('Search')
App.waitForText("//*[@data-testid='no-results']", 'No products match your search.')
