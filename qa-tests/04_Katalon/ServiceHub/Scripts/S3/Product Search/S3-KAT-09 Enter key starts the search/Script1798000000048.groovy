// S3-KAT-09 - Enter key starts the search
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.type(App.field('Search products'), 'scrum')
App.pressEnter('Search products')
App.seesProducts('Scrum Handbook')
