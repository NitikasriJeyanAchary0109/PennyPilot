"""Minimal outbound e-mail for password resets.

If SMTP is not configured nothing leaves the machine. In development the message
is written to the log so the flow can be tried locally; in production nothing is
logged (a reset code in a log file would be a credential in a log file).
"""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

from app.config import settings

logger = logging.getLogger("pennypilot.mailer")


def send_email(to: str, subject: str, body: str) -> bool:
    """Send a plain-text message. Returns True only if SMTP accepted it."""
    if not settings.SMTP_HOST:
        if settings.ENVIRONMENT != "production":
            # WARNING so it shows up under uvicorn's default logging.
            logger.warning("[dev mail] to=%s subject=%s\n%s", to, subject, body)
        else:
            logger.warning("SMTP is not configured; e-mail to a user was not sent.")
        return False

    message = EmailMessage()
    message["From"] = settings.MAIL_FROM
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as smtp:
            smtp.starttls()
            if settings.SMTP_USER:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(message)
        return True
    except (smtplib.SMTPException, OSError):
        logger.exception("Could not send e-mail")
        return False
