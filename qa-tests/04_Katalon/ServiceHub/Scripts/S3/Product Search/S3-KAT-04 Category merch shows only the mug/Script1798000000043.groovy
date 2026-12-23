// S3-KAT-04 - Category merch shows only the mug
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.choose('Category', 'merch')
App.press('Search')
App.seesProducts('Limited Edition Mug')
