"""Shared selectors for the demo pages."""

from selenium.webdriver.common.by import By


RESET_CONTROLS = (
    By.CSS_SELECTOR,
    "main form button[type='reset'], main form input[type='reset']",
)
ENCLOSING_FORM = (By.XPATH, "./ancestor::form[1]")
PAY_SNAP_QUANTITY = (By.CSS_SELECTOR, "main input[type='number']")
