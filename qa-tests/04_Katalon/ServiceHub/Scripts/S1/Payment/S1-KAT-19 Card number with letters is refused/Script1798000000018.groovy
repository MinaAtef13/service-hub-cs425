// S1-KAT-19 - Card number with letters is refused
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4242abcd42424242')
App.seesMessage('card number must be 13 to 19 digits')
