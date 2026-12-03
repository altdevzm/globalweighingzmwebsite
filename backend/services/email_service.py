"""
Outbound Email & Transactional Receipt Service for Global Weighing Equipments Ltd.
Supports:
  - Order Confirmation emails (Order Number, Tracking Number, Items, ZMW Totals)
  - Payment Receipt emails (Lipila Mobile Money / Card / Manual Verified Payments)
  - Order Status / Dispatch notifications
  - Admin & Worker Password Reset codes
  - SMTP configuration from Admin Settings (StoreSetting: email_smtp) or .env
"""

import os
import json
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.application import MIMEApplication
from html import escape

from sqlalchemy.orm import Session
from models.entities import StoreSetting, EmailLog


def get_smtp_config(db: Session, use_security_smtp: bool = False) -> dict:
    row = db.query(StoreSetting).filter(StoreSetting.setting_key == "email_smtp").first()
    saved = json.loads(row.setting_value_json or "{}") if row else {}
    general_row = db.query(StoreSetting).filter(StoreSetting.setting_key == "general").first()
    general = json.loads(general_row.setting_value_json or "{}") if general_row else {}

    if use_security_smtp:
        sec_host = (saved.get("security_smtp_host") or os.getenv("SECURITY_SMTP_HOST") or "").strip()
        sec_user = (saved.get("security_smtp_user") or os.getenv("SECURITY_SMTP_USER") or "").strip()
        sec_pass = (saved.get("security_smtp_password") or os.getenv("SECURITY_SMTP_PASSWORD") or "").strip()
        if sec_host and sec_user and sec_pass:
            sec_port = int(saved.get("security_smtp_port") or os.getenv("SECURITY_SMTP_PORT") or 465)
            sec_from = (saved.get("security_from_email") or os.getenv("SECURITY_SMTP_FROM_EMAIL") or sec_user).strip()
            sec_name = (saved.get("security_from_name") or "Global Weighing Security").strip()
            return {
                "smtp_host": sec_host,
                "smtp_port": sec_port,
                "smtp_user": sec_user,
                "smtp_password": sec_pass,
                "smtp_from_email": sec_from,
                "smtp_from_name": sec_name,
                "use_ssl": bool(saved.get("security_use_ssl", sec_port == 465)),
                "auto_send_order_email": bool(saved.get("auto_send_order_email", True)),
                "auto_send_receipt_email": bool(saved.get("auto_send_receipt_email", True)),
                "configured": True,
            }

    host = (saved.get("smtp_host") or os.getenv("SMTP_HOST") or "").strip()
    port = int(saved.get("smtp_port") or os.getenv("SMTP_PORT") or 587)
    user = (saved.get("smtp_user") or os.getenv("SMTP_USER") or "").strip()
    password = (saved.get("smtp_password") or os.getenv("SMTP_PASSWORD") or "").strip()
    from_email = (saved.get("smtp_from_email") or os.getenv("SMTP_FROM_EMAIL") or user or "sales@globalweighingzm.com").strip()
    from_name = (saved.get("smtp_from_name") or general.get("store_name") or "Global Weighing Equipments Ltd").strip()

    return {
        "smtp_host": host,
        "smtp_port": port,
        "smtp_user": user,
        "smtp_password": password,
        "smtp_from_email": from_email,
        "smtp_from_name": from_name,
        "use_ssl": bool(saved.get("use_ssl", port == 465)),
        "auto_send_order_email": bool(saved.get("auto_send_order_email", True)),
        "auto_send_receipt_email": bool(saved.get("auto_send_receipt_email", True)),
        "configured": bool(host and user and password),
    }


def _wrap_branded_email(title: str, subtitle: str, body_html: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>{escape(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
          <tr>
            <td style="background:#0f172a;padding:20px 24px;border-bottom:4px solid #dc2626;">
              <div style="font-size:18px;font-weight:700;color:#ffffff;">Global Weighing Equipments Ltd</div>
              <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">{escape(subtitle)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              {body_html}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:16px 24px;border-top:1px solid #e5e7eb;font-size:12px;color:#64748b;">
              <div><strong>Global Weighing Equipments Ltd</strong> • Plot 17, Chitemene Road, Northmead, Lusaka, Zambia</div>
              <div style="margin-top:4px;">Support: +260 972 483 006 • info@globalweighing.co.zm • https://www.globalweighing.co.zm</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def send_email(
    db: Session,
    *,
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str = "",
    category: str = "general",
    reference: str = "",
    attachment_bytes: bytes = None,
    attachment_filename: str = "",
    use_security_smtp: bool = False,
) -> dict:
    to_clean = (to_email or "").strip()
    if not to_clean or "@" not in to_clean:
        return {"sent": False, "mode": "skipped_invalid_email", "error": "Invalid recipient email"}

    cfg = get_smtp_config(db, use_security_smtp=use_security_smtp)
    if not cfg["configured"]:
        log = EmailLog(
            to_email=to_clean,
            subject=subject[:260],
            category=category,
            reference=reference[:120],
            status="queued_no_smtp",
            error_message="SMTP credentials not configured yet (set SMTP_HOST/USER/PASSWORD in .env or Admin Settings).",
        )
        db.add(log)
        db.commit()
        return {"sent": False, "mode": "queued_no_smtp", "log_id": log.id}

    msg = MIMEMultipart("mixed")
    msg["Subject"] = subject
    msg["From"] = f"{cfg['smtp_from_name']} <{cfg['smtp_from_email']}>"
    msg["To"] = to_clean

    alt = MIMEMultipart("alternative")
    if text_body:
        alt.attach(MIMEText(text_body, "plain", "utf-8"))
    alt.attach(MIMEText(html_body, "html", "utf-8"))
    msg.attach(alt)

    if attachment_bytes and attachment_filename:
        part = MIMEApplication(attachment_bytes, _subtype="pdf")
        part.add_header("Content-Disposition", "attachment", filename=attachment_filename)
        msg.attach(part)

    try:
        if cfg["use_ssl"] or cfg["smtp_port"] == 465:
            with smtplib.SMTP_SSL(cfg["smtp_host"], cfg["smtp_port"], timeout=12) as server:
                server.login(cfg["smtp_user"], cfg["smtp_password"])
                server.send_message(msg)
        else:
            with smtplib.SMTP(cfg["smtp_host"], cfg["smtp_port"], timeout=12) as server:
                server.ehlo()
                server.starttls()
                server.login(cfg["smtp_user"], cfg["smtp_password"])
                server.send_message(msg)
        log = EmailLog(
            to_email=to_clean,
            subject=subject[:260],
            category=category,
            reference=reference[:120],
            status="sent",
        )
        db.add(log)
        db.commit()
        return {"sent": True, "mode": "smtp_live", "log_id": log.id}
    except Exception as exc:
        log = EmailLog(
            to_email=to_clean,
            subject=subject[:260],
            category=category,
            reference=reference[:120],
            status="failed",
            error_message=str(exc)[:500],
        )
        db.add(log)
        db.commit()
        return {"sent": False, "mode": "failed", "error": str(exc), "log_id": log.id}


def _render_order_items_html(order) -> str:
    rows = []
    for it in getattr(order, "items", []) or []:
        qty = int(getattr(it, "quantity", 1) or 1)
        unit = float(getattr(it, "unit_price", 0) or 0)
        sub = float(getattr(it, "subtotal", qty * unit) or (qty * unit))
        rows.append(
            f"<tr>"
            f"<td style='padding:8px;border-bottom:1px solid #e5e7eb;'>{escape(getattr(it, 'product_name', 'Item'))}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;'>{qty}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;'>ZMW {unit:,.2f}</td>"
            f"<td style='padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;'>ZMW {sub:,.2f}</td>"
            f"</tr>"
        )
    return "\n".join(rows)


def send_order_confirmation_email(db: Session, order) -> dict:
    cfg = get_smtp_config(db)
    if not cfg["auto_send_order_email"]:
        return {"sent": False, "mode": "disabled"}
    items_html = _render_order_items_html(order)
    body_html = f"""
    <h2 style="margin:0 0 8px;font-size:18px;">Order Confirmation — {escape(order.order_number)}</h2>
    <p style="margin:0 0 16px;color:#475569;">Thank you, <strong>{escape(order.customer_name or 'Valued Customer')}</strong>. Your order has been recorded with Global Weighing Equipments Ltd.</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin-bottom:18px;">
      <div><strong>Order Number:</strong> {escape(order.order_number)}</div>
      <div><strong>Tracking Number:</strong> {escape(order.tracking_number or 'Pending Dispatch')}</div>
      <div><strong>Order Status:</strong> {escape(order.order_status)}</div>
      <div><strong>Payment Method:</strong> {escape(order.payment_method)} ({escape(order.payment_status)})</div>
      <div><strong>Delivery Destination:</strong> {escape(getattr(order, 'delivery_city', None) or getattr(order, 'shipping_city', None) or 'Lusaka')}, {escape(getattr(order, 'delivery_province', None) or getattr(order, 'shipping_province', None) or 'Lusaka')}</div>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="padding:8px;text-align:left;">Item</th>
          <th style="padding:8px;text-align:center;">Qty</th>
          <th style="padding:8px;text-align:right;">Unit</th>
          <th style="padding:8px;text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>{items_html}</tbody>
    </table>
    <div style="text-align:right;font-size:14px;">
      <div>Shipping: ZMW {float(getattr(order, 'shipping_fee', getattr(order, 'shipping_cost', 0)) or 0):,.2f}</div>
      <div style="font-size:17px;font-weight:700;color:#dc2626;margin-top:4px;">Total: ZMW {float(order.total_amount or 0):,.2f}</div>
    </div>
    <p style="margin-top:18px;font-size:13px;color:#475569;">Track your order anytime at <a href="https://www.globalweighing.co.zm/shop" style="color:#dc2626;">globalweighing.co.zm/shop</a> using <strong>{escape(order.tracking_number or order.order_number)}</strong>.</p>
    """
    html = _wrap_branded_email(f"Order {order.order_number}", "Order Confirmation & Tracking Reference", body_html)
    text = f"Order {order.order_number} confirmed. Tracking: {order.tracking_number}. Total: ZMW {float(order.total_amount or 0):,.2f}."
    return send_email(
        db,
        to_email=order.customer_email,
        subject=f"Order Confirmation {order.order_number} — Global Weighing Equipments Ltd",
        html_body=html,
        text_body=text,
        category="order_confirmation",
        reference=order.order_number,
    )


def send_payment_receipt_email(
    db: Session,
    order,
    payment_reference: str = "",
    external_id: str = "",
    payment_method: str = "",
    force: bool = False,
) -> dict:
    cfg = get_smtp_config(db)
    if not force and not cfg["auto_send_receipt_email"]:
        return {"sent": False, "mode": "disabled"}
    items_html = _render_order_items_html(order)
    ref_display = payment_reference or getattr(order, "payment_reference", "") or order.order_number
    method_display = payment_method or getattr(order, "payment_method", "Lipila")
    body_html = f"""
    <h2 style="margin:0 0 8px;font-size:18px;color:#15803d;">Official Payment Receipt — {escape(order.order_number)}</h2>
    <p style="margin:0 0 16px;color:#475569;">Dear <strong>{escape(order.customer_name or 'Valued Customer')}</strong>, we confirm receipt of your payment.</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:14px;margin-bottom:18px;">
      <div><strong>Receipt / Order Number:</strong> {escape(order.order_number)}</div>
      <div><strong>Tracking Number:</strong> {escape(order.tracking_number or 'Pending Dispatch')}</div>
      <div><strong>Payment Method:</strong> {escape(method_display)}</div>
      <div><strong>Payment Reference:</strong> {escape(ref_display)}</div>
      {f'<div><strong>Gateway Transaction ID:</strong> {escape(external_id)}</div>' if external_id else ''}
      <div><strong>Amount Paid:</strong> <strong style="color:#15803d;">ZMW {float(order.total_amount or 0):,.2f}</strong></div>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="padding:8px;text-align:left;">Item</th>
          <th style="padding:8px;text-align:center;">Qty</th>
          <th style="padding:8px;text-align:right;">Unit</th>
          <th style="padding:8px;text-align:right;">Subtotal</th>
        </tr>
      </thead>
      <tbody>{items_html}</tbody>
    </table>
    <p style="margin-top:16px;font-size:13px;color:#475569;"><strong>Attachment:</strong> Your official PDF Payment Receipt (with company logo and itemized VAT breakdown) is attached to this email for your ZRA tax records and warranty support.</p>
    """
    html = _wrap_branded_email(f"Receipt {order.order_number}", "Official Payment Receipt", body_html)
    text = f"Payment Receipt for {order.order_number}. Amount Paid: ZMW {float(order.total_amount or 0):,.2f}. Ref: {ref_display}. Tracking: {order.tracking_number}. Your official PDF receipt is attached."
    pdf_bytes = None
    pdf_filename = ""
    try:
        from services.receipt_pdf import generate_official_receipt_pdf
        pdf_bytes = generate_official_receipt_pdf(
            order,
            payment_reference=ref_display,
            external_id=external_id,
            payment_method=method_display,
        )
        pdf_filename = f"Official-Receipt-{order.order_number}.pdf"
    except Exception:
        pdf_bytes = None
        pdf_filename = ""
    return send_email(
        db,
        to_email=order.customer_email,
        subject=f"Official Payment Receipt {order.order_number} — Global Weighing Equipments Ltd",
        html_body=html,
        text_body=text,
        category="payment_receipt",
        reference=order.order_number,
        attachment_bytes=pdf_bytes,
        attachment_filename=pdf_filename,
    )


def send_payment_failed_email(
    db: Session,
    order,
    reason: str = "",
    force: bool = False,
) -> dict:
    cfg = get_smtp_config(db)
    if not force and not cfg["auto_send_order_email"]:
        return {"sent": False, "mode": "disabled"}
    reason_display = reason or "Your payment could not be completed (insufficient funds, cancelled, or timed out)."
    body_html = f"""
    <h2 style="margin:0 0 8px;font-size:18px;color:#dc2626;">Payment Not Completed — {escape(order.order_number)}</h2>
    <p style="margin:0 0 14px;color:#475569;">Dear <strong>{escape(order.customer_name or 'Valued Customer')}</strong>,</p>
    <p style="margin:0 0 14px;color:#334155;">We could not complete your payment of <strong>ZMW {float(order.total_amount or 0):,.2f}</strong> via <strong>{escape(order.payment_method or 'Lipila')}</strong>.</p>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:14px;margin-bottom:16px;color:#991b1b;">
      <strong>Reason:</strong> {escape(reason_display)}
    </div>
    <p style="margin:0 0 16px;font-size:13px;color:#475569;">No funds have been captured for this order and any reserved stock has been released. You may return to our online store anytime to retry your payment or select another payment method.</p>
    <a href="https://globalweighingzm.com/shop" style="display:inline-block;background:#dc2626;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:700;font-size:13px;">Return to Store &amp; Retry Payment</a>
    """
    html = _wrap_branded_email(f"Payment Declined — {order.order_number}", "Payment Status Notification", body_html)
    text = f"Payment for Order {order.order_number} (ZMW {float(order.total_amount or 0):,.2f}) was not completed. Reason: {reason_display}"
    return send_email(
        db,
        to_email=order.customer_email,
        subject=f"Payment Not Completed for {order.order_number} — Global Weighing Equipments Ltd",
        html_body=html,
        text_body=text,
        category="payment_failed",
        reference=order.order_number,
    )


def send_order_status_email(db: Session, order, new_status: str) -> dict:
    body_html = f"""
    <h2 style="margin:0 0 8px;font-size:18px;">Order Status Update — {escape(order.order_number)}</h2>
    <p style="margin:0 0 14px;color:#475569;">Hello <strong>{escape(order.customer_name or 'Customer')}</strong>, your order status has been updated.</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;">
      <div><strong>Order Number:</strong> {escape(order.order_number)}</div>
      <div><strong>Tracking Number:</strong> {escape(order.tracking_number or 'N/A')}</div>
      <div><strong>Current Status:</strong> <strong style="color:#dc2626;">{escape(new_status)}</strong></div>
    </div>
    """
    html = _wrap_branded_email(f"Order {order.order_number} Update", "Dispatch & Fulfilment Notification", body_html)
    text = f"Order {order.order_number} status is now {new_status}. Tracking: {order.tracking_number}."
    return send_email(
        db,
        to_email=order.customer_email,
        subject=f"Order {order.order_number} Update: {new_status}",
        html_body=html,
        text_body=text,
        category="order_status",
        reference=order.order_number,
    )


def send_password_reset_email(db: Session, user, reset_code: str, portal_url: str = "https://globalweighingzm.com/globalzmadmin/") -> dict:
    body_html = f"""
    <h2 style="margin:0 0 8px;font-size:18px;">Admin &amp; Staff Password Reset</h2>
    <p style="margin:0 0 14px;color:#475569;">Hello <strong>{escape(user.full_name or user.email)}</strong>, a password reset was requested for your Global Weighing staff account.</p>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:16px;text-align:center;margin-bottom:16px;">
      <div style="font-size:12px;color:#7f1d1d;text-transform:uppercase;letter-spacing:1px;">Your 6-Digit Reset Code</div>
      <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#dc2626;margin-top:6px;">{escape(reset_code)}</div>
      <div style="font-size:12px;color:#64748b;margin-top:6px;">Valid for 15 minutes</div>
    </div>
    <p style="font-size:13px;color:#475569;">Enter this code on the <a href="{escape(portal_url)}" style="color:#dc2626;">Admin Portal</a> reset screen to set a new password. If you did not request this, please notify your Super Administrator immediately.</p>
    """
    html = _wrap_branded_email("Password Reset Code", "Staff Account Security", body_html)
    text = f"Your Global Weighing staff password reset code is {reset_code}. It expires in 15 minutes."
    return send_email(
        db,
        to_email=user.email,
        subject="Staff Password Reset Code — Global Weighing Equipments Ltd",
        html_body=html,
        text_body=text,
        category="password_reset",
        reference=user.email,
        use_security_smtp=True,
    )


def send_staff_invite_email(
    db: Session,
    *,
    to_email: str,
    role_name: str,
    role_description: str,
    branch: str,
    invited_by: str,
    invite_url: str,
) -> dict:
    body_html = f"""
    <h2 style="margin:0 0 8px;font-size:18px;">You Are Invited to Join Global Weighing Staff Portal</h2>
    <p style="margin:0 0 14px;color:#475569;">
      <strong>{escape(invited_by)}</strong> has invited you to manage your assigned department on the Global Weighing Equipments Ltd Admin Portal.
    </p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin-bottom:18px;">
      <div><strong>Email:</strong> {escape(to_email)}</div>
      <div><strong>Assigned Role:</strong> <strong style="color:#dc2626;">{escape(role_name)}</strong></div>
      <div><strong>Branch:</strong> {escape(branch)}</div>
      {f'<div style="margin-top:6px;font-size:12px;color:#475569;">{escape(role_description)}</div>' if role_description else ''}
    </div>
    <div style="text-align:center;margin:20px 0;">
      <a href="{escape(invite_url)}" style="display:inline-block;background:#dc2626;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:8px;">
        Accept Invite &amp; Set Your Password
      </a>
    </div>
    <p style="font-size:12px;color:#64748b;">
      Or copy and open this link in your browser (expires in 48 hours):<br/>
      <a href="{escape(invite_url)}" style="color:#dc2626;word-break:break-all;">{escape(invite_url)}</a>
    </p>
    """
    html = _wrap_branded_email("Staff Portal Invitation", f"Role Assignment: {role_name}", body_html)
    text = f"You have been invited by {invited_by} as {role_name} ({branch}). Open this link to set your name and password: {invite_url}"
    return send_email(
        db,
        to_email=to_email,
        subject=f"Staff Invitation ({role_name}) — Global Weighing Equipments Ltd",
        html_body=html,
        text_body=text,
        category="staff_invite",
        reference=to_email,
        use_security_smtp=True,
    )
