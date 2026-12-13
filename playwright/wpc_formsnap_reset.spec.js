// Playwright port of tests/wpc_ui/wpc_formsnap_reset.feature
// The base URL (https://demo.yabdab.com/) comes from playwright.config.js.
const { test, expect } = require('@playwright/test');
const { isDeepStrictEqual } = require('node:util');

// --- Config (config.yml, locators/pages.py, locators/page_config.py) ---------
const TIMEOUT_MS = 15_000; // reset_test.timeout
const POLL_MS = 500;       // Selenium WebDriverWait's default poll interval

const PAGE_PATHS = {
  'FormSnap': 'formsnap/',
  'FormSnap - Input Pack 1': 'formsnap-input-pack-1/',
  'FormSnap - Input Pack 2': 'formsnap-input-pack-2/',
  'PaySnap': 'paysnap/',
};

const TEXT_FIELDS = {
  'FormSnap': {
    'Text Input': ["input[name='input_name']", 'Reset demo'],
    'Message': ['textarea', 'Reset notes'],
  },
  'FormSnap - Input Pack 1': {
    'Add Another': ['#add_another-input-0', 'Reset demo'],
    'Amount': ['#amount-1 input', '35'],
  },
  'FormSnap - Input Pack 2': {
    'Calculate quantity': ["input[name='qty']", '4'],
    'Number Stepper quantity': ["input[name='quantity']", '3'],
  },
};

const RESET_CONTROLS =
  "main form button[type='reset'], main form input[type='reset']";
const PAY_SNAP_QUANTITY = "main input[type='number']";

// --- Browser-side helpers (run inside page.evaluate) ------------------------
// Selenium hands back element references. Here the browser tags the elements
// it found with data-pw-* attributes so Playwright locators can act on them.

function hasVisibleResetInPage(resetSelector) {
  const shown = (el) =>
    el.getClientRects().length > 0 && el.checkVisibility({ visibilityProperty: true });
  return [...document.querySelectorAll(resetSelector)].some(shown);
}

function markResetInPage(resetSelector) {
  const shown = (el) =>
    el.getClientRects().length > 0 && el.checkVisibility({ visibilityProperty: true });
  document.querySelectorAll('[data-pw-reset]').forEach((e) => e.removeAttribute('data-pw-reset'));
  const reset = [...document.querySelectorAll(resetSelector)].find(shown);
  if (!reset || reset.matches(':disabled') || !reset.closest('form')) return false;
  reset.setAttribute('data-pw-reset', '');
  return true;
}

function readFormInPage({ resetSelector, textFields }) {
  const shown = (el) =>
    el.getClientRects().length > 0 && el.checkVisibility({ visibilityProperty: true });
  const enabled = (el) => !el.matches(':disabled');
  const valueOf = (f) =>
    f.tagName === 'SELECT'
      ? [...f.selectedOptions].map((o) => o.value)
      : f.type === 'checkbox' || f.type === 'radio'
        ? f.checked
        : f.value;

  for (const el of document.querySelectorAll('[data-pw-input], [data-pw-dropdown]')) {
    el.removeAttribute('data-pw-input');
    el.removeAttribute('data-pw-dropdown');
  }

  // find_reset_form
  const reset = [...document.querySelectorAll(resetSelector)].find(shown);
  if (!reset || !enabled(reset)) return null;
  const form = reset.closest('form');
  if (!form) return null;

  // _fields_above_reset
  const fieldSelector =
    'input:not([type=hidden],[type=file],[type=button],[type=reset],[type=submit],[type=image]), select, textarea';
  const fields = [...form.querySelectorAll(fieldSelector)]
    .filter(
      (f) =>
        f.form === form &&
        Boolean(f.compareDocumentPosition(reset) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        shown(f),
    )
    .map((f) => ({ field: f, reference: f.closest('.yd-item[yd-ref]')?.getAttribute('yd-ref') }));

  // _controls
  const fieldSet = new Set(fields.map((x) => x.field));
  const inputs = [];
  for (const [label, [selector]] of Object.entries(textFields)) {
    const matching = [...form.querySelectorAll(selector)].filter(
      (f) => fieldSet.has(f) && enabled(f) && !f.readOnly,
    );
    if (matching.length !== 1) return null;
    inputs.push([label, matching[0]]);
  }
  const dropdowns = fields.map((x) => x.field).filter((f) => f.tagName === 'SELECT' && enabled(f));
  if (fields.length === 0) return null;

  // _values
  const values = {};
  fields.forEach(({ field, reference }, i) => {
    const name =
      field.getAttribute('id') ||
      field.getAttribute('name') ||
      (reference === 'calculate' ? 'Calculated Total' : reference) ||
      field.type ||
      field.tagName.toLowerCase();
    values[`${i + 1}. ${name}`] = valueOf(field);
  });

  // _edited_values (and tag the controls for enterTestValues)
  const edited = {};
  for (const [label, f] of inputs) {
    edited[label] = valueOf(f);
    f.setAttribute('data-pw-input', label);
  }
  dropdowns.forEach((f, i) => {
    edited[`Dropdown ${i + 1}`] = valueOf(f);
    f.setAttribute('data-pw-dropdown', String(i + 1));
  });

  return { values, edited, dropdownCount: dropdowns.length };
}

// --- Node-side helpers ------------------------------------------------------
class WaitTimeout extends Error {}

// Like WebDriverWait.until: poll until the condition returns something truthy.
async function waitUntil(condition, message = 'Timed out waiting for condition.') {
  const deadline = Date.now() + TIMEOUT_MS;
  let lastError;
  for (;;) {
    try {
      const result = await condition();
      if (result) return result;
    } catch (error) {
      lastError = error; // e.g. page re-rendered mid-read (Selenium's "stale element")
    }
    if (Date.now() >= deadline) throw new WaitTimeout(message, { cause: lastError });
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

const readFormValues = (page, textFields) =>
  page.evaluate(readFormInPage, { resetSelector: RESET_CONTROLS, textFields });

async function clickReset(page) {
  await waitUntil(() => page.evaluate(markResetInPage, RESET_CONTROLS));
  await page.locator('[data-pw-reset]').click();
}

async function enterTestValues(page, textFields, dropdownCount) {
  for (const [label, [, value]] of Object.entries(textFields)) {
    const field = page.locator(`[data-pw-input="${label}"]`);
    await field.clear();
    await field.pressSequentially(value); // real keystrokes, like send_keys
    await field.press('Tab');
  }
  for (let i = 1; i <= dropdownCount; i++) {
    const dropdown = page.locator(`[data-pw-dropdown="${i}"]`);
    const value = await dropdown.evaluate((select) => {
      const option = [...select.options].find(
        (o) => o.value && !o.matches(':disabled') && !o.selected,
      );
      return option ? option.value : null;
    });
    if (value === null) throw new Error(`Dropdown ${i} has no enabled alternative.`);
    await dropdown.selectOption({ value });
  }
}

const ZERO_FORMATS = new Set(['', '0', '0.00', '0.00 USD', '$0.00 USD']);

function resetMismatches(defaults, actual) {
  const keys = [...new Set([...Object.keys(defaults), ...Object.keys(actual)])].sort();
  return keys.filter((field) => {
    if (Object.hasOwn(defaults, field) && Object.hasOwn(actual, field)) {
      const before = defaults[field];
      const after = actual[field];
      if (isDeepStrictEqual(before, after)) return false;
      if (
        field.endsWith('. Calculated Total') &&
        typeof before === 'string' && typeof after === 'string' &&
        ZERO_FORMATS.has(before.trim()) && ZERO_FORMATS.has(after.trim())
      ) return false;
    }
    return true;
  });
}

async function verifyFormReset(page, textFields) {
  // 1. Wait for the form's editable controls.
  await waitUntil(
    () => readFormValues(page, textFields),
    "The form's editable controls never became available.",
  );

  // 2. First Reset, then wait until two reads in a row match.
  await clickReset(page);
  let previous = null;
  const { values: defaults, edited: editableDefaults, dropdownCount } = await waitUntil(
    async () => {
      const current = await readFormValues(page, textFields);
      if (!current) { previous = null; return false; }
      const stable = isDeepStrictEqual(current.values, previous);
      previous = current.values;
      return stable ? current : false;
    },
    'The form did not settle after the first Reset.',
  );

  // 3. Change the fields and wait until every one shows its new value.
  await enterTestValues(page, textFields, dropdownCount);
  await waitUntil(async () => {
    const current = await readFormValues(page, textFields);
    const labels = Object.keys(editableDefaults);
    if (!current || labels.length === 0) return false;
    return (
      isDeepStrictEqual(Object.keys(current.edited).sort(), [...labels].sort()) &&
      labels.every((l) => !isDeepStrictEqual(current.edited[l], editableDefaults[l]))
    );
  }, 'At least one tested field did not accept its changed value.');

  // 4. Second Reset.
  await clickReset(page);

  // 5. Assertion: every field matches the defaults saved after the first Reset.
  let latest = {};
  try {
    await waitUntil(async () => {
      const current = await readFormValues(page, textFields);
      latest = current ? current.values : {};
      return resetMismatches(defaults, latest).length === 0;
    });
  } catch (error) {
    if (!(error instanceof WaitTimeout)) throw error;
    const details = resetMismatches(defaults, latest).map((field) =>
      field.endsWith('. Calculated Total') &&
      Object.hasOwn(defaults, field) && Object.hasOwn(latest, field)
        ? `${field} (first reset: ${JSON.stringify(defaults[field])}, second reset: ${JSON.stringify(latest[field])})`
        : field,
    );
    throw new Error(`Reset did not restore: ${details.join(', ')}.`, { cause: error });
  }
  return Object.keys(defaults).length;
}

// --- Tests ------------------------------------------------------------------
test.describe('Restore the FormSnap demo defaults', () => {
  for (const demo of ['FormSnap', 'FormSnap - Input Pack 1', 'FormSnap - Input Pack 2']) {
    test(`Reset restores the original values: ${demo}`, async ({ page }) => {
      // Five waits of up to 15s each can go past Playwright's 30s default.
      test.setTimeout(120_000);

      await test.step(`Given I open the "${demo}" demo`, async () => {
        await page.goto(PAGE_PATHS[demo]);
      });

      await test.step('Then a second Reset Form restores the first reset values', async () => {
        const fieldCount = await verifyFormReset(page, TEXT_FIELDS[demo]);
        console.log(
          `${demo}: ${fieldCount} fields matched the defaults recorded after the first Reset.`,
        );
      });
    });
  }

  test('PaySnap has no form-reset control', async ({ page }) => {
    await test.step('Given I open the "PaySnap" demo', async () => {
      await page.goto(PAGE_PATHS['PaySnap']);
    });

    await test.step('Then the shopping demo has no Reset Form control', async () => {
      // Wait up to 15s for the quantity box, so the check doesn't run on a half-loaded page.
      await expect(page.locator(PAY_SNAP_QUANTITY).first()).toBeVisible({ timeout: TIMEOUT_MS });

      // Checked once, with no retrying, like the Python assert.
      const hasReset = await page.evaluate(hasVisibleResetInPage, RESET_CONTROLS);
      expect(hasReset, 'PaySnap now exposes a Reset Form control.').toBe(false);
    });
  });
});
