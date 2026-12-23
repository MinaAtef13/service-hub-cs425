package servicehub

import com.kms.katalon.core.annotation.Keyword
import com.kms.katalon.core.testobject.ConditionType
import com.kms.katalon.core.testobject.TestObject
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpRequest.BodyPublishers
import java.net.http.HttpResponse
import java.net.http.HttpResponse.BodyHandlers

import groovy.json.JsonOutput
import groovy.json.JsonSlurper
import internal.GlobalVariable
import org.openqa.selenium.Keys

/**
 * Shared steps of the ServiceHub test cases.
 * Elements are found by XPath built from placeholder, button text or data-testid, never by their position on the page.
 * Test data is created through the API of the application, so the browser is used only for what a case checks.
 */
class App {
	static final int WAIT = 10
	static final String CHAT_ADMIN = 'max@msa.com' // named as chat admin in the application code

	// ---------- elements ----------

	static TestObject object(String xpath) {
		new TestObject(xpath).addProperty('xpath', ConditionType.EQUALS, xpath)
	}
	static String field(String placeholder) { "//*[@placeholder=\"${placeholder}\"]" }

	// ---------- waiting and checking ----------

	/** Repeats the condition until it is true. Fails the test case after WAIT seconds. */
	static void waitUntil(String description, Closure<Boolean> condition) {
		long end = System.currentTimeMillis() + WAIT * 1000
		while (!condition()) {
			if (System.currentTimeMillis() > end) throw new AssertionError((Object) ("Waited ${WAIT} s for: " + description))
			Thread.sleep(100)
		}
	}

	static void waitFor(String xpath) {
		if (!WebUI.waitForElementVisible(object(xpath), WAIT)) throw new AssertionError((Object) ("Not visible: " + xpath))
	}

	static int count(String xpath) {
		WebUI.executeJavaScript("return document.evaluate('count(' + arguments[0] + ')', document, null, 1, null).numberValue;", [xpath]) as int
	}

	@Keyword
	static void waitForCount(String xpath, int expected) {
		waitUntil("${expected} x ${xpath}") { count(xpath) == expected }
	}

	@Keyword
	static void waitForText(String xpath, String text) {
		waitUntil("\"${text}\" in ${xpath}") {
			WebUI.executeJavaScript("const e = document.evaluate(arguments[0], document, null, 9, null).singleNodeValue; return e ? e.innerText.replace(/\\s+/g, ' ') : '';", [xpath]).contains(text)
		}
	}

	static String value(String xpath) {
		waitFor(xpath)
		WebUI.executeJavaScript('return document.evaluate(arguments[0], document, null, 9, null).singleNodeValue.value;', [xpath])
	}

	@Keyword
	static void waitForValue(String xpath, String expected) {
		waitUntil("value \"${expected}\" in ${xpath}") { value(xpath) == expected }
	}

	/** Waits until a status or alert message of the page contains the text. */
	@Keyword
	static void seesMessage(String text) {
		waitUntil("message \"${text}\"") {
			WebUI.executeJavaScript("return [...document.querySelectorAll('main [role=status], main [role=alert]')].map((e) => e.innerText).join(' | ');", []).contains(text)
		}
	}

	/** The browser refuses to send a form with an invalid field. This checks that it did. */
	@Keyword
	static void isBlocked(String placeholder) {
		boolean valid = WebUI.executeJavaScript('return document.evaluate(arguments[0], document, null, 9, null).singleNodeValue.checkValidity();', [field(placeholder)])
		WebUI.verifyEqual(valid, false)
		WebUI.verifyEqual(count("//main//*[@role='status' or @role='alert']"), 0)
	}

	@Keyword
	static void seesProducts(String... names) {
		waitUntil("products ${names}") {
			WebUI.executeJavaScript("return [...document.querySelectorAll('[data-testid=product] h2')].map((e) => e.innerText).join('|');", []) == names.join('|')
		}
	}

	// ---------- actions ----------

	/** Opens a page and waits until React handles its events. Before that, clicks do nothing. */
	@Keyword
	static void open(String page) {
		WebUI.navigateToUrl(GlobalVariable.webUrl + page)
		waitUntil("${page} ready") {
			WebUI.executeJavaScript("const e = document.querySelector('main h1'); return !!e && Object.keys(e).some((k) => k.startsWith('__react'));", [])
		}
	}

	@Keyword
	static void click(String xpath) {
		WebUI.waitForElementClickable(object(xpath), WAIT)
		WebUI.click(object(xpath))
	}

	@Keyword
	static void press(String buttonText) { click("//button[normalize-space()='${buttonText}']") }

	@Keyword
	static void type(String xpath, String text) {
		waitFor(xpath)
		WebUI.sendKeys(object(xpath), Keys.chord(Keys.CONTROL, 'a'))
		WebUI.sendKeys(object(xpath), Keys.chord(Keys.BACK_SPACE))
		if (text) WebUI.sendKeys(object(xpath), text)
	}

	@Keyword
	static void pressEnter(String placeholder) { WebUI.sendKeys(object(field(placeholder)), Keys.chord(Keys.ENTER)) }

	@Keyword
	static void choose(String label, String option) {
		click("//select[@aria-label='${label}']/option[@value='${option}' or (not(@value) and normalize-space()='${option}')]")
	}

	// ---------- test data through the API ----------

	static Object api(String method, String endpoint, String token = null, Map body = null) {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(GlobalVariable.apiUrl + endpoint))
			.header('Content-Type', 'application/json')
			.method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(JsonOutput.toJson(body)))
		if (token) request.header('Authorization', "Bearer ${token}")
		HttpResponse<String> response = HttpClient.newHttpClient().send(request.build(), BodyHandlers.ofString())
		if (response.statusCode() >= 400) {
			throw new IllegalStateException("Test data: ${method} ${endpoint} answered ${response.statusCode()} ${response.body()}")
		}
		new JsonSlurper().parseText(response.body())
	}

	static String unique(String name) { "${name} ${UUID.randomUUID().toString().take(8)}" }
	static String newEmail() { "katalon.${UUID.randomUUID().toString().take(12)}@example.com" }

	/** The demo login accepts every email that is not registered. */
	static Map demoUser(String email = newEmail()) {
		[email: email, token: api('POST', '/auth/login', null, [email: email, password: 'password']).accessToken]
	}

	static Map registeredUser(String password = 'Passw0rd1') {
		String email = newEmail()
		Map captcha = api('GET', '/auth/captcha')
		Map account = api('POST', '/auth/signup', null, [email: email, name: 'Katalon Tester', password: password, captchaId: captcha.captchaId, captchaAnswer: GlobalVariable.captchaAnswer])
		[email: email, password: password, token: account.accessToken]
	}

	/** One wrong login, which counts for the CAPTCHA limit. */
	static void failLogin(String email) {
		try { api('POST', '/auth/login', null, [email: email, password: 'Wrong0000']) } catch (IllegalStateException expected) { }
	}

	// ---------- steps used by several cases ----------

	/** Starts the browser session of a user, the same way the login page does it. */
	@Keyword
	static void useSession(Map user) {
		WebUI.executeJavaScript("localStorage.setItem('servicehub_token', arguments[0]); document.cookie = 'servicehub_token=' + encodeURIComponent(arguments[0]) + '; path=/';", [user.token])
	}

	@Keyword
	static void logIn(String email, String password) {
		type(field('Email'), email)
		type(field('Password'), password)
		press('Log in')
	}

	/** Opens the cart page of a new user with one of each product. */
	@Keyword
	static Map openCartWith(String... products) {
		Map user = demoUser()
		List catalogue = api('GET', '/shop/public/products') as List
		products.each { name -> api('POST', '/shop/cart/items', user.token, [productId: catalogue.find { it.name == name }._id, quantity: 1]) }
		useSession(user)
		open('/cart')
		waitFor("//*[@data-testid='cart-line']")
		return user
	}

	@Keyword
	static void payByCard(String number, String month = '12', String cvc = '123') {
		type(field('Card number'), number)
		type(field('MM'), month)
		type(field('YYYY'), '2030')
		type(field('CVC'), cvc)
		click("//button[starts-with(normalize-space(),'Pay ')]")
	}

	@Keyword
	static void createDocument(String title, String content) {
		type(field('Document title'), title)
		type(field('Markdown content'), content)
		press('Create document')
	}

	/** Creates a channel and opens it. `moderation` is a mute or kick that the chat admin does first. */
	@Keyword
	static Map openNewChannel(Map user = demoUser(), Map moderation = [:]) {
		user.channelName = unique('channel')
		user.channelId = api('POST', '/chat/channels', user.token, [name: user.channelName])._id
		moderation.each { action, body -> api('POST', "/chat/channels/${user.channelId}/${action}", user.token, body as Map) }
		useSession(user)
		open('/chat/live')
		click("//aside//button[normalize-space()='# ${user.channelName}']")
		waitFor("//h2[normalize-space()='# ${user.channelName}']")
		return user
	}

	@Keyword
	static Map openProfile(Map user = registeredUser()) {
		useSession(user)
		open('/profile')
		waitFor(field('Name'))
		return user
	}

	@Keyword
	static void changePassword(String current, String replacement) {
		type(field('Current password'), current)
		type(field('New password'), replacement)
		press('Change password')
	}
}
