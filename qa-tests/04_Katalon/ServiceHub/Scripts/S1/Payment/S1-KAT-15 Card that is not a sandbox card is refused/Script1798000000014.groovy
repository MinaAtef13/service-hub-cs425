// S1-KAT-15 - Card that is not a sandbox card is refused
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4111111111111111')
App.seesMessage('Payment failed: Only sandbox test cards are accepted')
