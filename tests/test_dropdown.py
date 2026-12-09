"""Run the FormSnap scenarios through pytest, including from a Python run configuration."""

if __name__ == "__main__":
    import sys
    from pathlib import Path

    import pytest

    test_file = Path(__file__).resolve()
    sys.path.insert(0, str(test_file.parents[1]))
    raise SystemExit(pytest.main([str(test_file), *sys.argv[1:]]))
else:
    from pytest_bdd import scenarios

    from tests import test_definitions

    pytest_plugins = (test_definitions.__name__,)
    scenarios("wpc_ui/wpc_formsnap_reset.feature")





