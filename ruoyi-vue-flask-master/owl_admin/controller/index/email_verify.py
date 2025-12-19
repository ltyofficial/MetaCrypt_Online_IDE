# -*- coding: utf-8 -*-
"""Email verification endpoints."""
import datetime
import uuid
from typing import Optional
from flask import request
from typing_extensions import Annotated
from pydantic import Field

from owl_common.base.model import AjaxResponse, VoModel
from owl_common.descriptor.serializer import JsonSerializer
from owl_common.descriptor.validator import BodyValidator
from owl_common.owl.config import CONFIG_CACHE
from owl_common.domain.entity import SysUser
from owl_system.service import SysUserService
from owl_admin.utils.email_sender import send_verification_email
from ... import reg


class ResendBody(VoModel):
    username: Annotated[str, Field(...)]
    email: Annotated[str, Field(...)]


def _token_ttl_minutes() -> int:
    try:
        return int(CONFIG_CACHE.get('mail.verify_token_ttl_minutes') or 30)
    except Exception:
        return 30


def _verify_base_url() -> str:
    return (CONFIG_CACHE.get('mail.verify_base_url') or '').rstrip('/')


def _require_base_url() -> str:
    base = _verify_base_url()
    if not base:
        raise RuntimeError('Email verification base URL not configured')
    return base


def _build_link(token: str) -> str:
    base = _require_base_url()
    return f"{base}/verify?token={token}"


@reg.api.route('/verify', methods=['GET'])
@JsonSerializer()
def verify_email():
    token = request.args.get('token', '').strip()
    if not token:
        return AjaxResponse.from_error(msg='token is required')
    user = SysUserService.select_user_by_email_token(token)
    if not user:
        return AjaxResponse.from_error(msg='invalid token')
    if user.email_token_expire and user.email_token_expire < datetime.datetime.utcnow():
        return AjaxResponse.from_error(msg='token expired')
    SysUserService.mark_email_verified(user.user_id)
    return AjaxResponse.from_success(msg='email verified')


@reg.api.route('/verify/resend', methods=['POST'])
@BodyValidator()
@JsonSerializer()
def resend_verify(dto: ResendBody):
    user = SysUserService.select_user_by_user_name(dto.username)
    if not user or user.email != dto.email:
        return AjaxResponse.from_error(msg='user/email mismatch')
    if getattr(user, 'email_verified', False):
        return AjaxResponse.from_success(msg='already verified')
    token = uuid.uuid4().hex
    expire_at = datetime.datetime.utcnow() + datetime.timedelta(minutes=_token_ttl_minutes())
    SysUserService.refresh_email_token(user.user_id, token, expire_at)
    link = _build_link(token)
    try:
        send_verification_email(dto.email, dto.username, link)
    except Exception as e:
        return AjaxResponse.from_error(msg=f'failed to send email: {e}')
    return AjaxResponse.from_success(msg='verification email sent')
