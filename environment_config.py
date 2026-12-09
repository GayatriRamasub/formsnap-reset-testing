from urllib.parse import urljoin

from locators.pages import PAGE_PATHS
from project_config import CONFIG


def page_url(page_name):
    return urljoin(CONFIG["base_url"].rstrip("/") + "/", PAGE_PATHS[page_name])
