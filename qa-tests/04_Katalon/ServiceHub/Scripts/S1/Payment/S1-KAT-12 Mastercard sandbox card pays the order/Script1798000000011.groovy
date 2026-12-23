// S1-KAT-12 - Mastercard sandbox card pays the order
// Owner: Moaz Moatasem - Module: Payment
import servicehub.App

App.openCartWith('Team Plan (1 month)')
App.payByCard('5555555555554444')
App.waitForText("//*[@data-testid='receipt']", 'card ending 4444')
