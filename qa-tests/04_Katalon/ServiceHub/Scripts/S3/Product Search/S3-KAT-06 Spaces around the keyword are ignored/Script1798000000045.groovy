// S3-KAT-06 - Spaces around the keyword are ignored
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.type(App.field('Search products'), '  webcam  ')
App.press('Search')
App.seesProducts('Meeting Webcam')
