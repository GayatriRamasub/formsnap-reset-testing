from pytest_bdd import given, parsers, then
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

from common_methods import wpc_common_methods as wpc
from environment_config import page_url
from locators.locators import PAY_SNAP_QUANTITY
from locators.page_config import TEXT_FIELDS
from project_config import CONFIG


@given(parsers.parse('I open the "{page_name}" demo'), target_fixture="demo_page")
def open_demo(driver, page_name):
    driver.get(page_url(page_name))
    return page_name


@then("a second Reset Form restores the first reset values")
def check_reset(driver, demo_page):
    field_count = wpc.verify_form_reset(driver, TEXT_FIELDS[demo_page], CONFIG["reset_test"]["timeout"])
    print(f"{demo_page}: {field_count} fields matched the defaults recorded after the first Reset.")


@then("the shopping demo has no Reset Form control")
def check_no_reset(driver):
    WebDriverWait(driver, CONFIG["reset_test"]["timeout"]).until(
        EC.visibility_of_element_located(PAY_SNAP_QUANTITY)
    )
    assert wpc.find_reset(driver) is None, "PaySnap now exposes a Reset Form control."
