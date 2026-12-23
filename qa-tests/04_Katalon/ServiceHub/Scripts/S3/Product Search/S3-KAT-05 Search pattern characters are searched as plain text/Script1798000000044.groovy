// S3-KAT-05 - Search pattern characters are searched as plain text
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.type(App.field('Search products'), '.*')
App.press('Search')
App.waitForText("//*[@data-testid='no-results']", 'No products match your search.')
