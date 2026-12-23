// S4-KAT-18 - Second friend request to the same user is refused
// Owner: Youssef Mohamed - Module: Social Features
import servicehub.App

Map user = App.demoUser()
Map friend = App.demoUser()
App.api('POST', '/social/friends', user.token, [email: friend.email])
App.useSession(user)
App.open('/community')
App.type(App.field("Friend's email"), friend.email)
App.press('Send request')
App.seesMessage('You are already friends or a request is pending')
