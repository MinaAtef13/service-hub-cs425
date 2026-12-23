// S3-KAT-02 - Negative maximum price is blocked
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.type(App.field('Max price (\$)'), '-1')
App.press('Search')
App.isBlocked('Max price (\$)')
