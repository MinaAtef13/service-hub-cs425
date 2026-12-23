import com.kms.katalon.core.annotation.AfterTestCase
import com.kms.katalon.core.annotation.BeforeTestCase
import com.kms.katalon.core.configuration.RunConfiguration
import com.kms.katalon.core.context.TestCaseContext
import com.kms.katalon.core.webui.keyword.WebUiBuiltInKeywords as WebUI

import internal.GlobalVariable

/** Every test case gets a new browser. A screenshot is saved when it ends, passed or failed. */
class Browser {
	@BeforeTestCase
	def openBrowser(TestCaseContext context) {
		WebUI.openBrowser(GlobalVariable.webUrl)
	}

	@AfterTestCase
	def closeBrowser(TestCaseContext context) {
		String id = (context.testCaseId =~ /S\d-KAT-\d\d/)[0]
		WebUI.takeScreenshot("${RunConfiguration.projectDir}/../Execution_Reports/screenshots/${id}.png")
		WebUI.closeBrowser()
	}
}
