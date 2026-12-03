import os
import re
import time
import json
import hmac
import uuid
import base64
import hashlib
import httpx

LIPILA_SANDBOX_URL = "https://api.lipila.dev"
LIPILA_PRODUCTION_URL = "https://blz.lipila.io"


def normalize_zambia_phone(phone: str) -> str:
    """Converts local Zambian phone numbers (e.g. 0972483006, +260 972 483 006) to Lipila's 260XXXXXXXXX format."""
    digits = re.sub(r"\D", "", phone or "")
    if digits.startswith("0") and len(digits) == 10:
        return "260" + digits[1:]
    if digits.startswith("260") and len(digits) >= 12:
        return digits[:12]
    if len(digits) == 9:
        return "260" + digits
    return digits or "260972483006"


def classify_lipila_failure(message: str = "", status_str: str = "") -> tuple[str, str]:
    """Maps Lipila/MNO failure messages and statuses to clear customer-facing error codes & messages."""
    raw = (message or "").strip()
    upper = f"{raw} {status_str or ''}".upper()
    if any(k in upper for k in ("LOW_BALANCE", "INSUFFICIENT", "PAYEE_LIMIT", "NOT_ALLOWED", "BALANCE")):
        return (
            "INSUFFICIENT_FUNDS",
            "Insufficient Mobile Money balance or transaction limit reached. Please top up your wallet and try again.",
        )
    if any(k in upper for k in ("DIDN'T ENTER THE PIN", "DID NOT ENTER", "TIMEOUT", "TIMED OUT", "EXPIRED")):
        return (
            "TIMEOUT",
            "Payment prompt timed out because the Mobile Money PIN was not entered in time. Please try again.",
        )
    if any(k in upper for k in ("CANCEL", "REJECT", "DECLIN", "ABORT")):
        return (
            "CANCELLED",
            "Payment was cancelled or declined on your mobile phone. Please try again when ready.",
        )
    if raw:
        return ("FAILED", f"Mobile Money payment could not be completed: {raw}")
    return ("FAILED", "Mobile Money payment failed or was not completed. Please try again.")


def detect_mno_payment_type(phone: str, payment_method: str = "") -> str:
    pm = (payment_method or "").lower()
    if "card" in pm or "visa" in pm or "mastercard" in pm:
        return "Card"
    if "airtel" in pm:
        return "AirtelMoney"
    if "mtn" in pm:
        return "MtnMoney"
    if "zamtel" in pm:
        return "ZamtelKwacha"
    num = normalize_zambia_phone(phone)
    prefix = num[3:5] if len(num) >= 5 else ""
    if prefix in ("97", "77"):
        return "AirtelMoney"
    if prefix in ("96", "76"):
        return "MtnMoney"
    if prefix in ("95", "75"):
        return "ZamtelKwacha"
    return "MtnMoney"


def mask_secret(secret: str) -> str:
    if not secret:
        return ""
    if len(secret) <= 8:
        return "•" * len(secret)
    return f"{secret[:5]}{'•' * 10}{secret[-4:]}"


def build_lipila_webhook_signature(webhook_id: str, webhook_timestamp: str, raw_body: bytes, secret_b64: str) -> str:
    """Constructs a Standard Webhooks v1 HMAC-SHA256 signature matching Lipila's signing scheme."""
    clean_secret = (secret_b64 or "").strip()
    if clean_secret.startswith("whsec_"):
        clean_secret = clean_secret[6:]
    key = base64.b64decode(clean_secret)
    signed_payload = f"{webhook_id}.{webhook_timestamp}.".encode("utf-8") + raw_body
    digest = hmac.new(key, signed_payload, hashlib.sha256).digest()
    return "v1," + base64.b64encode(digest).decode("ascii")


def verify_lipila_webhook_signature(
    raw_body: bytes,
    webhook_id: str,
    webhook_timestamp: str,
    webhook_signature: str,
    secret_b64: str,
    tolerance_seconds: int = 300,
) -> tuple[bool, str]:
    """
    Verifies Lipila outbound webhook authenticity per official Lipila Webhook Security spec:
    1. Rejects timestamps older than 5 minutes (300s) to prevent replay attacks.
    2. Computes HMAC-SHA256 over '{webhook-id}.{webhook-timestamp}.{raw_body}' using base64-decoded 32-byte secret.
    3. Compares against space-delimited v1 signatures using constant-time hmac.compare_digest (supports key rotation).
    """
    if not webhook_id or not webhook_timestamp or not webhook_signature:
        return False, "Missing required Lipila webhook headers (webhook-id, webhook-timestamp, webhook-signature)"

    try:
        ts = int(webhook_timestamp)
    except ValueError:
        return False, "Invalid webhook-timestamp header"

    age = abs(int(time.time()) - ts)
    if age > tolerance_seconds:
        return False, f"Webhook timestamp outside {tolerance_seconds}s replay tolerance window"

    if not secret_b64:
        return False, "Lipila webhook signing secret is not configured"

    try:
        expected = build_lipila_webhook_signature(webhook_id, webhook_timestamp, raw_body, secret_b64)
    except Exception as exc:
        return False, f"Invalid webhook signing secret encoding: {exc}"

    received_sigs = [s.strip() for s in webhook_signature.split(" ") if s.strip()]
    if any(hmac.compare_digest(expected, sig) for sig in received_sigs):
        return True, "Verified"
    return False, "HMAC-SHA256 webhook signature mismatch"


class LipilaClient:
    """
    Centralized Lipila Payment Gateway client supporting:
    - Sandbox (https://api.lipila.dev) and Production (https://blz.lipila.io)
    - Mobile Money Collections (MTN, Airtel, Zamtel)
    - Card Collections (Visa, Mastercard, Amex with cardRedirectionUrl)
    - Collection & Disbursement Status Checks
    - Mobile Money Disbursements (for Refunds / Payouts)
    - Real-Time Merchant Wallet Balance
    - Automatic Safe Local Sandbox Simulation when no Lsk... API key is configured yet
    """

    def __init__(self, config: dict | None = None):
        cfg = config or {}
        self.environment = (cfg.get("environment") or os.getenv("LIPILA_ENV") or "sandbox").lower()
        self.api_key = (cfg.get("api_key") or os.getenv("LIPILA_API_KEY") or "").strip()
        self.webhook_secret = (cfg.get("webhook_secret") or os.getenv("LIPILA_WEBHOOK_SECRET") or "").strip()
        self.callback_url = (
            cfg.get("callback_url")
            or os.getenv("LIPILA_CALLBACK_URL")
            or "https://globalweighingzm.com/api/v1/public/webhooks/lipila"
        ).strip()
        self.back_url = (
            cfg.get("back_url")
            or os.getenv("LIPILA_BACK_URL")
            or "https://globalweighingzm.com/shop"
        ).strip()
        self.till_number = (cfg.get("till_number") or os.getenv("LIPILA_TILL_NUMBER") or "488019").strip()
        self.base_url = LIPILA_PRODUCTION_URL if self.environment == "production" else LIPILA_SANDBOX_URL

    @property
    def is_live_configured(self) -> bool:
        return bool(self.api_key and not self.api_key.startswith("DEMO_"))

    def _headers(self, include_callback: bool = False) -> dict:
        h = {
            "accept": "application/json",
            "Content-Type": "application/json",
            "x-api-key": self.api_key,
        }
        if include_callback and self.callback_url:
            h["callbackUrl"] = self.callback_url
        return h

    def _safe_json(self, r: httpx.Response) -> dict:
        try:
            data = r.json()
            if not isinstance(data, dict):
                return {"data": data}
            if r.status_code >= 400:
                errs = data.get("errors")
                detail = ""
                if isinstance(errs, dict):
                    parts = []
                    for k, v in errs.items():
                        msg = ", ".join(str(x) for x in v) if isinstance(v, list) else str(v)
                        parts.append(f"{k}: {msg}")
                    detail = "; ".join(parts)
                elif isinstance(errs, list):
                    detail = "; ".join(str(x) for x in errs)
                elif errs:
                    detail = str(errs)
                base_msg = data.get("message") or data.get("title") or f"HTTP {r.status_code}"
                if detail:
                    data["message"] = f"{base_msg} ({detail})"
                elif not data.get("message"):
                    data["message"] = base_msg
            return data
        except Exception:
            return {"message": r.text.strip() or f"HTTP {r.status_code}"}

    def get_wallet_balance(self) -> dict:
        if not self.is_live_configured:
            return {
                "success": True,
                "mode": "sandbox_simulator",
                "environment": self.environment,
                "base_url": self.base_url,
                "message": "Simulated Lipila Sandbox balance (enter your Lsk... API key in Settings to query live Lipila balance).",
                "data": {"balance": 148520.50, "currency": "ZMW"},
            }
        try:
            with httpx.Client(timeout=12.0) as client:
                r = client.get(f"{self.base_url}/api/v1/merchants/balance", headers=self._headers())
                data = self._safe_json(r)
                if r.status_code >= 400:
                    data.setdefault("success", False)
                    data.setdefault("message", f"Lipila API error ({r.status_code})")
                    data["mode"] = "live_api_error"
                else:
                    data["mode"] = "live_api"
                data["environment"] = self.environment
                data["http_status"] = r.status_code
                return data
        except Exception as exc:
            return {
                "success": False,
                "mode": "live_api_error",
                "environment": self.environment,
                "message": f"Unable to reach Lipila API ({self.base_url}): {exc}",
                "data": {"balance": 0.0, "currency": "ZMW"},
            }

    def initiate_mobile_money_collection(
        self,
        reference_id: str,
        amount: float,
        phone: str,
        narration: str,
        email: str = "",
        reference_data: str = "",
        payment_method: str = "",
    ) -> dict:
        account_number = normalize_zambia_phone(phone)
        payload = {
            "referenceId": reference_id,
            "amount": round(float(amount), 2),
            "narration": narration[:120],
            "accountNumber": account_number,
            "currency": "ZMW",
            "email": email or "orders@globalweighing.co.zm",
            "referenceData": reference_data or reference_id,
        }

        if not self.is_live_configured:
            payment_type = detect_mno_payment_type(account_number, payment_method)
            return {
                "currency": "ZMW",
                "amount": payload["amount"],
                "accountNumber": account_number,
                "status": "Pending",
                "paymentType": payment_type,
                "cardRedirectionUrl": None,
                "referenceId": reference_id,
                "identifier": f"LPLXC-{time.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}",
                "message": "Mobile Money PIN prompt sent to customer phone (Sandbox Mode). MTN users: dial *115# if delayed.",
                "ussdFallback": f"*488*{self.till_number}*{int(round(payload['amount']))}#",
                "mode": "sandbox_simulator",
            }

        try:
            with httpx.Client(timeout=18.0) as client:
                r = client.post(
                    f"{self.base_url}/api/v1/collections/mobile-money",
                    headers=self._headers(include_callback=True),
                    json=payload,
                )
                resp = self._safe_json(r)
                resp["http_status"] = r.status_code
                if r.status_code >= 400:
                    resp["status"] = "Failed"
                    resp["mode"] = "live_api_error"
                    resp.setdefault("message", f"Lipila Mobile Money error (HTTP {r.status_code})")
                else:
                    resp["mode"] = "live_api"
                resp["ussdFallback"] = f"*488*{self.till_number}*{int(round(payload['amount']))}#"
                return resp
        except Exception as exc:
            return {
                "status": "Failed",
                "referenceId": reference_id,
                "message": f"Lipila Mobile Money request failed: {exc}",
                "mode": "live_api_error",
            }

    def initiate_card_collection(
        self,
        reference_id: str,
        amount: float,
        customer_name: str,
        phone: str,
        email: str,
        city: str,
        address: str,
        narration: str,
        reference_data: str = "",
    ) -> dict:
        parts = (customer_name or "Valued Customer").strip().split(" ", 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else parts[0]
        account_number = normalize_zambia_phone(phone)

        payload = {
            "customerInfo": {
                "firstName": first_name,
                "lastName": last_name,
                "phoneNumber": account_number,
                "city": city or "Lusaka",
                "country": "Zambia",
                "address": address or "Plot 17, Chitemene Road Northmead",
                "email": email or "orders@globalweighing.co.zm",
                "zip": "10101",
            },
            "collectionRequest": {
                "referenceId": reference_id,
                "amount": round(float(amount), 2),
                "narration": narration[:120],
                "accountNumber": account_number,
                "currency": "ZMW",
                "backUrl": self.back_url,
                "referenceData": reference_data or reference_id,
            },
        }

        if not self.is_live_configured:
            return {
                "currency": "ZMW",
                "amount": payload["collectionRequest"]["amount"],
                "accountNumber": account_number,
                "status": "Pending",
                "paymentType": "Card",
                "cardRedirectionUrl": None,
                "referenceId": reference_id,
                "identifier": f"LPLXC-{time.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}",
                "message": "Card collection initiated (Local Sandbox Simulator). Click 'Simulate Payment Success' below or configure your Lipila Lsk... API key in Admin → Payments for live 3DS card checkout.",
                "mode": "sandbox_simulator",
            }

        try:
            with httpx.Client(timeout=18.0) as client:
                r = client.post(
                    f"{self.base_url}/api/v1/collections/card",
                    headers=self._headers(include_callback=True),
                    json=payload,
                )
                resp = self._safe_json(r)
                resp["http_status"] = r.status_code
                if r.status_code >= 400:
                    resp["status"] = "Failed"
                    resp["mode"] = "live_api_error"
                    resp.setdefault("message", f"Lipila Card checkout error (HTTP {r.status_code})")
                else:
                    resp["mode"] = "live_api"
                return resp
        except Exception as exc:
            return {
                "status": "Failed",
                "referenceId": reference_id,
                "message": f"Lipila Card collection request failed: {exc}",
                "mode": "live_api_error",
            }

    def check_collection_status(self, reference_id: str) -> dict:
        if not self.is_live_configured:
            return {
                "referenceId": reference_id,
                "status": "Pending",
                "mode": "sandbox_simulator",
                "message": "Awaiting Sandbox confirmation or live Lipila API key.",
            }
        try:
            with httpx.Client(timeout=12.0) as client:
                r = client.get(
                    f"{self.base_url}/api/v1/collections/check-status",
                    params={"referenceId": reference_id},
                    headers=self._headers(),
                )
                resp = self._safe_json(r)
                resp["http_status"] = r.status_code
                resp["mode"] = "live_api_error" if r.status_code >= 400 else "live_api"
                return resp
        except Exception as exc:
            return {
                "referenceId": reference_id,
                "status": "Pending",
                "message": f"Status check failed: {exc}",
                "mode": "live_api_error",
            }

    def initiate_mobile_money_disbursement(
        self,
        reference_id: str,
        amount: float,
        phone: str,
        narration: str,
        reference_data: str = "",
    ) -> dict:
        """Disburses refund / payout funds from Lipila merchant wallet to customer Mobile Money number."""
        account_number = normalize_zambia_phone(phone)
        payload = {
            "referenceId": reference_id,
            "amount": round(float(amount), 2),
            "narration": narration[:120],
            "accountNumber": account_number,
            "currency": "ZMW",
            "referenceData": reference_data or reference_id,
        }

        if not self.is_live_configured:
            return {
                "referenceId": reference_id,
                "amount": payload["amount"],
                "currency": "ZMW",
                "accountNumber": account_number,
                "type": "Disbursement",
                "status": "Successful",
                "paymentType": detect_mno_payment_type(account_number),
                "identifier": f"LPLXD-{time.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}",
                "message": "Mobile Money refund disbursement processed (Sandbox Mode).",
                "mode": "sandbox_simulator",
            }

        try:
            with httpx.Client(timeout=18.0) as client:
                r = client.post(
                    f"{self.base_url}/api/v1/disbursements/mobile-money",
                    headers=self._headers(include_callback=True),
                    json=payload,
                )
                resp = r.json()
                resp["http_status"] = r.status_code
                resp["mode"] = "live_api"
                return resp
        except Exception as exc:
            return {
                "status": "Failed",
                "referenceId": reference_id,
                "message": f"Lipila disbursement failed: {exc}",
                "mode": "live_api_error",
            }
