// S1-KAT-11 - Visa sandbox card pays the order
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4242424242424242')
App.waitForText("//*[@data-testid='order-status']", 'paid')
App.waitForText("//*[@data-testid='receipt-total']", '\$33.06')
