// S1-KAT-20 - Second card works after a declined card
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4000000000000002')
App.seesMessage('Payment failed:')
App.payByCard('4242424242424242')
App.waitForText("//*[@data-testid='order-status']", 'paid')
