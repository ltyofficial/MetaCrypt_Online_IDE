# -*- coding: utf-8 -*-
"""Simple SMTP sender for verification emails."""
import smtplib
import ssl
from email.mime.text import MIMEText
from email.utils import formataddr
from typing import Optional
from owl_common.owl.config import CONFIG_CACHE


def _mail_config():
    return {
        'host': CONFIG_CACHE.get('mail.host', ''),
        'port': int(CONFIG_CACHE.get('mail.port', 0) or 0),
        'user': CONFIG_CACHE.get('mail.user', ''),
        'password': CONFIG_CACHE.get('mail.password', ''),
        'use_ssl': str(CONFIG_CACHE.get('mail.use_ssl', 'true')).lower() == 'true',
        'from': CONFIG_CACHE.get('mail.from', '')
    }


def send_verification_email(to_email: str, username: str, verify_link: str) -> None:
    cfg = _mail_config()
    if not cfg['host'] or not cfg['from']:
        raise RuntimeError('mail config is missing host/from')
    subject = 'Verify your email'
    html = f"""
    <p>Hi {username or ''},</p>
    <p>Please click the link below to verify your email. The link is valid for 30 minutes.</p>
    <p><a href="{verify_link}" target="_blank">Verify Email</a></p>
    <p>If you did not request this, you can ignore this email.</p>
    """
    msg = MIMEText(html, 'html', 'utf-8')
    msg['Subject'] = subject
    msg['From'] = formataddr(('Metacrypto', cfg['from']))
    msg['To'] = to_email

    if cfg['use_ssl']:
        context = ssl.create_default_context()
        with smtplib.SMTP_SSL(cfg['host'], cfg['port'] or 465, context=context) as server:
            if cfg['user']:
                server.login(cfg['user'], cfg['password'])
            server.sendmail(cfg['from'], [to_email], msg.as_string())
    else:
        with smtplib.SMTP(cfg['host'], cfg['port'] or 25) as server:
            server.starttls()
            if cfg['user']:
                server.login(cfg['user'], cfg['password'])
            server.sendmail(cfg['from'], [to_email], msg.as_string())
