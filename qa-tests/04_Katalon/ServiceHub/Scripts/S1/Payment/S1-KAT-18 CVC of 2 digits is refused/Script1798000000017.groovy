// S1-KAT-18 - CVC of 2 digits is refused
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('4242424242424242', '12', '12')
App.seesMessage('CVC must be 3 or 4 digits')
