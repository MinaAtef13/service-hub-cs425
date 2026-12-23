// S1-KAT-14 - Declined card is refused
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4000000000000002')
App.seesMessage('Payment failed: Your card was declined')
