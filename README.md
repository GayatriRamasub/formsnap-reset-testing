# FormSnap Reset Testing

A Selenium and pytest-bdd project that verifies a form's original values are restored by its Reset Form button. It finds the first visible reset control in the page's main content, uses its enclosing form, and verifies the fields within that form.

## Coverage

| Demo | Scenario |
| --- | --- |
| FormSnap | Change Text Input, Message, and the visible native dropdowns, then reset |
| FormSnap - Input Pack 1 | Change Add Another, Amount, and the visible native dropdowns, then reset |
| FormSnap - Input Pack 2 | Change both Quantity inputs, then reset |
| PaySnap | Confirm the shopping demo loads and has no visible Reset Form control |

On each reset page, the test clicks **Reset Form** first. It records the values of visible native inputs, dropdowns, and text areas that precede the button in the enclosing form, including checked states for checkboxes and radio buttons. It changes the configured fields and editable native dropdowns using synthetic data, checks that those fields changed, clicks **Reset Form** again, and compares every recorded field against the first reset.

File uploads, hidden controls, and non-native widgets are outside the baseline. The test leaves CAPTCHA and payment fields unedited and never submits a form.

## Run locally

Use Python 3.11 and Chrome or Chromium. From the extracted project folder:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m pytest -q -s
```

In PyCharm, you can also run `tests/test_dropdown.py` directly. The file starts pytest for you.

Set `CHROMEDRIVER` to your matching driver path if Selenium cannot find a compatible driver on your machine. Set `CHROME_BINARY` if your browser binary is in a nonstandard location. The demo runs without sign-in.

On Input Pack 2, Calculated Total can be blank after the first reset and show `$0.00 USD` after the second. The reset check treats a blank Calculated Total and formatted zero as the same value. Nonzero totals and all other fields still use exact comparison.

## Project files

- `config.yml` sets the demo base URL and browser settings.
- `locators/pages.py` lists the four demo paths.
- `locators/locators.py` holds the shared form selectors.
- `locators/page_config.py` defines the editable inputs and synthetic test values.
- `common_methods/wpc_common_methods.py` contains the reusable reset check.
- `tests/test_definitions.py` and `tests/wpc_ui/wpc_formsnap_reset.feature` define the scenarios.
- `pytest.ini` points pytest to the test folder.
- `demo/demo.html` is the local dropdown sample from the template.

## Publish to GitHub

Create a new empty repository for the reset project. From this project's root, run:

```bash
bash publish_to_github.sh https://github.com/YOUR-USERNAME/formsnap-reset-testing.git
```

Use the clone URL of your new repository. The script commits the project files and pushes the main branch.
