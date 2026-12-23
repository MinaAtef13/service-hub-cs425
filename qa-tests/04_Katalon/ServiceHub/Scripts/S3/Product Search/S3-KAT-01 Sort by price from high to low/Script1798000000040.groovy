// S3-KAT-01 - Sort by price from high to low
// Owner: Ahmed Tamer - Module: Product Search
import servicehub.App

App.open('/shop')
App.choose('Sort by', 'price_desc')
App.press('Search')
App.seesProducts('Mechanical Keyboard', 'Meeting Webcam', 'Pro Plan (1 month)', 'Team Plan (1 month)', 'Wireless Mouse', 'Software Testing Handbook', 'Scrum Handbook', 'Limited Edition Mug')
