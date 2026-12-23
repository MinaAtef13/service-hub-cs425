// S2-KAT-12 - HTML in a message is shown as text
// Owner: Alhuesin Ahmed - Module: Chat
import servicehub.App

Map user = App.openNewChannel()
App.type(App.field('Message'), '<img src=x onerror=alert(1)>')
App.press('Send')
App.waitFor("//div[@class='item'][b='${user.email}']/div[.='<img src=x onerror=alert(1)>']")
App.waitForCount("//main//img[@src='x']", 0)
