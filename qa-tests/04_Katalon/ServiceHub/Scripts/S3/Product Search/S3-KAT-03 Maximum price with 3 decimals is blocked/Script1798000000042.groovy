// S3-KAT-03 - Maximum price with 3 decimals is blocked
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.type(App.field('Max price (\$)'), '19.999')
App.press('Search')
App.isBlocked('Max price (\$)')
