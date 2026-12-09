"""Find a demo form from its reset control and verify restored values."""

from selenium.common.exceptions import StaleElementReferenceException, TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select, WebDriverWait

from locators.locators import ENCLOSING_FORM, RESET_CONTROLS


def find_reset(driver):
    return next(
        (button for button in driver.find_elements(*RESET_CONTROLS) if button.is_displayed()),
        None,
    )


def find_reset_form(driver):
    reset = find_reset(driver)
    if reset is None or not reset.is_enabled():
        return False
    return reset.find_element(*ENCLOSING_FORM), reset


def _fields_above_reset(driver, form, reset):
    fields = driver.execute_script(
        """
        const [form, reset] = arguments;
        const selector = "input:not([type=hidden],[type=file],[type=button]," +
            "[type=reset],[type=submit],[type=image]), select, textarea";
        return [...form.querySelectorAll(selector)].filter(field =>
            field.form === form &&
            Boolean(field.compareDocumentPosition(reset) & Node.DOCUMENT_POSITION_FOLLOWING)
        ).map(field => [field, field.closest(".yd-item[yd-ref]")?.getAttribute("yd-ref")]);
        """,
        form, reset,
    )
    return [(field, reference) for field, reference in fields if field.is_displayed()]


def _controls(form, fields, text_fields):
    fields_by_id = {field.id for field in fields}
    inputs = {}
    for label, (selector, _) in text_fields.items():
        matching = [
            field for field in form.find_elements(By.CSS_SELECTOR, selector)
            if field.id in fields_by_id and field.is_enabled()
            and not field.get_property("readOnly")
        ]
        if len(matching) != 1:
            return False
        inputs[label] = matching[0]
    dropdowns = [
        element for element in fields
        if element.tag_name == "select" and element.is_enabled()
    ]
    return inputs, dropdowns


def _field_value(field):
    if field.tag_name == "select":
        return tuple(
            option.get_property("value")
            for option in Select(field).all_selected_options
        )
    if field.get_property("type") in {"checkbox", "radio"}:
        return bool(field.get_property("checked"))
    return field.get_property("value")


def _values(fields):
    values = {}
    for number, (field, reference) in enumerate(fields, start=1):
        name = (
            field.get_dom_attribute("id")
            or field.get_dom_attribute("name")
            or ("Calculated Total" if reference == "calculate" else reference)
            or field.get_property("type")
            or field.tag_name
        )
        values[f"{number}. {name}"] = _field_value(field)
    return values


def _edited_values(controls):
    inputs, dropdowns = controls
    values = {label: _field_value(field) for label, field in inputs.items()}
    for index, field in enumerate(dropdowns, start=1):
        values[f"Dropdown {index}"] = _field_value(field)
    return values


def enter_test_values(controls, text_fields):
    inputs, dropdowns = controls
    for label, field in inputs.items():
        _, value = text_fields[label]
        field.clear()
        field.send_keys(value, Keys.TAB)
    for index, element in enumerate(dropdowns, start=1):
        dropdown = Select(element)
        option = next(
            (
                option for option in dropdown.options
                if option.get_property("value") and option.is_enabled()
                and not option.is_selected()
            ),
            None,
        )
        if option is None:
            raise AssertionError(f"Dropdown {index} has no enabled alternative.")
        dropdown.select_by_value(option.get_property("value"))


def read_form_values(driver, text_fields):
    pair = find_reset_form(driver)
    if not pair:
        return False
    form, reset = pair
    fields = _fields_above_reset(driver, form, reset)
    controls = _controls(form, [field for field, _ in fields], text_fields)
    if not controls or not fields:
        return False
    return _values(fields), _edited_values(controls), controls


def _reset_mismatches(defaults, actual):
    zero_formats = {"", "0", "0.00", "0.00 USD", "$0.00 USD"}
    mismatches = []
    for field in sorted(defaults.keys() | actual.keys()):
        if field in defaults and field in actual:
            before, after = defaults[field], actual[field]
            if before == after:
                continue
            if (field.endswith(". Calculated Total") and isinstance(before, str)
                    and isinstance(after, str) and before.strip() in zero_formats
                    and after.strip() in zero_formats):
                continue
        mismatches.append(field)
    return mismatches


def verify_form_reset(driver, text_fields, timeout):
    wait = WebDriverWait(
        driver, timeout, ignored_exceptions=(StaleElementReferenceException,)
    )
    wait.until(
        lambda browser: read_form_values(browser, text_fields),
        "The form's editable controls never became available.",
    )
    _, reset = wait.until(find_reset_form)
    reset.click()

    previous = None

    def stable_defaults(browser):
        nonlocal previous
        current = read_form_values(browser, text_fields)
        if not current:
            previous = None
            return False
        values, _, _ = current
        stable = values == previous
        previous = values
        return current if stable else False

    defaults, editable_defaults, controls = wait.until(
        stable_defaults, "The form did not settle after the first Reset."
    )
    enter_test_values(controls, text_fields)

    def has_changed(browser):
        current = read_form_values(browser, text_fields)
        if not current or not editable_defaults:
            return False
        _, edited, _ = current
        return edited.keys() == editable_defaults.keys() and all(
            edited[label] != editable_defaults[label] for label in editable_defaults
        )

    wait.until(has_changed, "At least one tested field did not accept its changed value.")
    _, reset = wait.until(find_reset_form)
    reset.click()

    latest = {}

    def restored(browser):
        nonlocal latest
        current = read_form_values(browser, text_fields)
        latest = current[0] if current else {}
        return not _reset_mismatches(defaults, latest)

    try:
        wait.until(restored)
    except TimeoutException as exc:
        details = []
        for field in _reset_mismatches(defaults, latest):
            if field.endswith(". Calculated Total") and field in defaults and field in latest:
                details.append(
                    f"{field} (first reset: {defaults[field]!r}, second reset: {latest[field]!r})"
                )
            else:
                details.append(field)
        raise AssertionError(f"Reset did not restore: {', '.join(details)}.") from exc
    return len(defaults)
