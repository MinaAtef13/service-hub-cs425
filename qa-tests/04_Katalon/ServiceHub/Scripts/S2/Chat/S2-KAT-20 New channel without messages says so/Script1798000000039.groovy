// S2-KAT-20 - New channel without messages says so
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

App.openNewChannel()
App.waitForText('//main', 'No messages yet. Say hello!')
