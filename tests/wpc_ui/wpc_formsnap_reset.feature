Feature: Restore the FormSnap demo defaults

  Scenario Outline: Reset restores the original values
    Given I open the "<demo>" demo
    Then a second Reset Form restores the first reset values

    Examples:
      | demo                   |
      | FormSnap               |
      | FormSnap - Input Pack 1 |
      | FormSnap - Input Pack 2 |

  Scenario: PaySnap has no form-reset control
    Given I open the "PaySnap" demo
    Then the shopping demo has no Reset Form control
