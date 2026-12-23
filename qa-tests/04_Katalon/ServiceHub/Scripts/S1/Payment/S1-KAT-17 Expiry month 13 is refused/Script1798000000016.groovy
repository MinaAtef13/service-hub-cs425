// S1-KAT-17 - Expiry month 13 is refused
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4242424242424242', '13')
App.seesMessage('expMonth must not be greater than 12')
