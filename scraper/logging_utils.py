import json
import logging

logger = logging.getLogger("scut_scraper")


def log_error(event: str, error: Exception, **context: str) -> None:
    logger.error(
        "%s",
        json.dumps(
            {"event": event, "error_type": type(error).__name__, **context},
            ensure_ascii=False,
        ),
    )
