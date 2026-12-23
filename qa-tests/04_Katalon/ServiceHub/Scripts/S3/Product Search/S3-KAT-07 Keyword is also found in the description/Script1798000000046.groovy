// S3-KAT-07 - Keyword is also found in the description
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.type(App.field('Search products'), '1080p')
App.press('Search')
App.seesProducts('Meeting Webcam')
