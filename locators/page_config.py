"""Synthetic input values for the editable fields exercised in each demo."""

TEXT_FIELDS = {
    "FormSnap": {
        "Text Input": ("input[name='input_name']", "Reset demo"),
        "Message": ("textarea", "Reset notes"),
    },
    "FormSnap - Input Pack 1": {
        "Add Another": ("#add_another-input-0", "Reset demo"),
        "Amount": ("#amount-1 input", "35"),
    },
    "FormSnap - Input Pack 2": {
        "Calculate quantity": ("input[name='qty']", "4"),
        "Number Stepper quantity": ("input[name='quantity']", "3"),
    },
}
