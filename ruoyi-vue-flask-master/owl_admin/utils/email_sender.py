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
        'from': CONFIG_CACHE.get('mail.from', ''),
        'from_name': CONFIG_CACHE.get('mail.from_name', 'MetaCryptoOnline')
    }

def send_verification_email(to_email: str, username: str, verify_link: str) -> None:
    cfg = _mail_config()
    if not cfg['host'] or not cfg['from']:
        raise RuntimeError('mail config is missing host/from')
    subject = 'MetaCryptoOnline - Verify your email'
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 8px;">
        <h2 style="color: #409EFF;">Welcome to MetaCryptoOnline!</h2>
        <p>Hi {username or ''},</p>
        <p>Please click the button below to verify your email. The link is valid for 30 minutes.</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{verify_link}" style="background-color: #409EFF; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; display: inline-block;">Verify Email</a>
        </div>
        <p style="color: #666; font-size: 14px;">If the button doesn't work, you can directly click or copy this link into your browser:</p>
        <p style="background: #f5f5f5; padding: 10px; border-radius: 4px; word-break: break-all; font-size: 13px; color: #333;">
            <a href="{verify_link}">{verify_link}</a>
        </p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="color: #999; font-size: 12px; text-align: center;">If you did not request this, you can safely ignore this email.</p>
    </div>
    """
    msg = MIMEText(html, 'html', 'utf-8')
    msg['Subject'] = subject
    msg['From'] = formataddr((cfg['from_name'], cfg['from']))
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
