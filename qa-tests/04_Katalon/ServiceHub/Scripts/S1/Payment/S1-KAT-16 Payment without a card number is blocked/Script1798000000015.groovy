// S1-KAT-16 - Payment without a card number is blocked
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('')
App.isBlocked('Card number')
