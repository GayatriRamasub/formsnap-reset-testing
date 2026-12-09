import os

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.service import Service

from project_config import CONFIG


@pytest.fixture
def driver():
    options = webdriver.ChromeOptions()
    if CONFIG["browser"]["headless"]:
        options.add_argument("--headless")
        options.add_argument("--window-size=1440,1000")
    if binary := os.getenv("CHROME_BINARY"):
        options.binary_location = binary

    driver_path = os.getenv("CHROMEDRIVER")
    service = Service(executable_path=driver_path) if driver_path else Service()
    browser = webdriver.Chrome(options=options, service=service)
    try:
        yield browser
    finally:
        browser.quit()
