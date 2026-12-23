// S1-KAT-13 - Card without enough money is refused
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4000000000009995')
App.seesMessage('Payment failed: Your card has insufficient funds')
