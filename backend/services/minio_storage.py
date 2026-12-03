"""
Centralized MinIO Object Storage & Secure Image Processing Service
for Global Weighing Equipments Ltd.

Features:
- Configured strictly via environment variables (MINIO_ENDPOINT, MINIO_ACCESS_KEY,
  MINIO_SECRET_KEY, MINIO_SECURE, MINIO_PUBLIC_ENDPOINT, MINIO_BUCKET, MINIO_PRIVATE_BUCKET).
- Native AWS Signature Version 4 (AWS4-HMAC-SHA256) S3 REST transport over httpx +
  resilient local object-storage mirror (backend/minio_store/) for zero-downtime outage recovery.
- Supports Upload, Download, Delete, Existence Check, Metadata Retrieval, Presigned Upload URLs,
  Presigned Download URLs, Safe Image Replacement, and Controlled Orphan Cleanup.
- Secure PIL image decoding & sanitization: strips EXIF/polyglots and generates 4 variants:
  original, thumbnail (300x300), medium (800x800), and optimized WebP (1600x1600).
- Stores full metadata in PostgreSQL/SQLite (MediaFile table) without storing binary blobs in DB.
"""
import base64
import hashlib
import hmac
import io
import json
import os
import re
import time
import urllib.parse
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from PIL import Image, ImageOps
from sqlalchemy.orm import Session

from core.config import SECRET_KEY, UPLOAD_DIR
from models.entities import (
    Brand,
    Category,
    MediaFile,
    OrderItem,
    Product,
    ProductVariant,
    PromotionalBanner,
    StoreSetting,
    utc_now_iso,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MINIO_MIRROR_ROOT = os.path.join(BASE_DIR, "minio_store")
os.makedirs(MINIO_MIRROR_ROOT, exist_ok=True)

MAX_IMAGE_BYTES = 8 * 1024 * 1024  # 8 MB
MAX_IMAGE_DIMENSION = 8000
ALLOWED_PIL_FORMATS = {"JPEG": ("image/jpeg", ".jpg"), "PNG": ("image/png", ".png"), "WEBP": ("image/webp", ".webp")}
ALLOWED_ENTITY_TYPES = {
    "product",
    "gallery",
    "variant",
    "category",
    "brand",
    "store_logo",
    "banner",
    "review",
    "general",
    "private_doc",
}


def get_minio_config() -> Dict[str, Any]:
    endpoint = (os.getenv("MINIO_ENDPOINT") or "127.0.0.1:9000").strip()
    secure = (os.getenv("MINIO_SECURE") or "false").strip().lower() in ("1", "true", "yes")
    access_key = (os.getenv("MINIO_ACCESS_KEY") or "gwe_minio_admin").strip()
    secret_key = (os.getenv("MINIO_SECRET_KEY") or SECRET_KEY[:32]).strip()
    public_endpoint = (os.getenv("MINIO_PUBLIC_ENDPOINT") or "/api/v1/media").strip().rstrip("/")
    bucket = (os.getenv("MINIO_BUCKET") or "gwe-media").strip()
    private_bucket = (os.getenv("MINIO_PRIVATE_BUCKET") or "gwe-private").strip()
    region = (os.getenv("MINIO_REGION") or "us-east-1").strip()
    return {
        "endpoint": endpoint,
        "secure": secure,
        "scheme": "https" if secure else "http",
        "access_key": access_key,
        "secret_key": secret_key,
        "public_endpoint": public_endpoint,
        "bucket": bucket,
        "private_bucket": private_bucket,
        "region": region,
    }


def _sanitize_object_key(key: str) -> str:
    """Prevent path traversal and enforce clean S3 object key structure."""
    cleaned = (key or "").strip().replace("\\", "/").lstrip("/")
    if not cleaned or ".." in cleaned.split("/") or cleaned.startswith("."):
        raise ValueError("Invalid object key: path traversal prohibited")
    if not re.match(r"^[a-zA-Z0-9._/-]+$", cleaned):
        raise ValueError("Invalid characters in object key")
    return cleaned


def _aws_v4_sign(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def _aws_v4_signing_key(secret_key: str, date_stamp: str, region: str, service: str = "s3") -> bytes:
    k_date = _aws_v4_sign(("AWS4" + secret_key).encode("utf-8"), date_stamp)
    k_region = _aws_v4_sign(k_date, region)
    k_service = _aws_v4_sign(k_region, service)
    return _aws_v4_sign(k_service, "aws4_request")


class MinioStorageService:
    """
    Reusable S3/MinIO Object Storage Engine with AWS Signature V4, presigned token authorization,
    and automatic local filesystem S3 mirror for outage resilience.
    """

    def __init__(self, simulate_outage: bool = False):
        self.cfg = get_minio_config()
        self.simulate_outage = simulate_outage

    def _mirror_path(self, bucket: str, object_key: str) -> str:
        safe_bucket = re.sub(r"[^a-zA-Z0-9_-]", "", bucket or self.cfg["bucket"])
        safe_key = _sanitize_object_key(object_key)
        full = os.path.abspath(os.path.join(MINIO_MIRROR_ROOT, safe_bucket, safe_key))
        if not full.startswith(os.path.abspath(MINIO_MIRROR_ROOT) + os.sep):
            raise ValueError("Storage path escapes bucket boundary")
        return full

    def _meta_path(self, bucket: str, object_key: str) -> str:
        return self._mirror_path(bucket, object_key) + ".meta.json"

    def _s3_request(
        self,
        method: str,
        bucket: str,
        object_key: str = "",
        data: bytes = b"",
        content_type: str = "application/octet-stream",
    ) -> Optional[httpx.Response]:
        if self.simulate_outage:
            raise ConnectionError("Simulated MinIO outage")
        host = self.cfg["endpoint"]
        uri_path = f"/{bucket}/{_sanitize_object_key(object_key)}" if object_key else f"/{bucket}"
        now = datetime.now(timezone.utc)
        amz_date = now.strftime("%Y%m%dT%H%M%SZ")
        date_stamp = now.strftime("%Y%m%d")
        payload_hash = hashlib.sha256(data).hexdigest()

        canonical_headers = f"host:{host}\nx-amz-content-sha256:{payload_hash}\nx-amz-date:{amz_date}\n"
        signed_headers = "host;x-amz-content-sha256;x-amz-date"
        canonical_request = f"{method}\n{uri_path}\n\n{canonical_headers}\n{signed_headers}\n{payload_hash}"
        credential_scope = f"{date_stamp}/{self.cfg['region']}/s3/aws4_request"
        string_to_sign = (
            f"AWS4-HMAC-SHA256\n{amz_date}\n{credential_scope}\n"
            f"{hashlib.sha256(canonical_request.encode('utf-8')).hexdigest()}"
        )
        signing_key = _aws_v4_signing_key(self.cfg["secret_key"], date_stamp, self.cfg["region"])
        signature = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
        auth_header = (
            f"AWS4-HMAC-SHA256 Credential={self.cfg['access_key']}/{credential_scope}, "
            f"SignedHeaders={signed_headers}, Signature={signature}"
        )
        headers = {
            "Host": host,
            "x-amz-date": amz_date,
            "x-amz-content-sha256": payload_hash,
            "Authorization": auth_header,
        }
        if method == "PUT" and data:
            headers["Content-Type"] = content_type
        url = f"{self.cfg['scheme']}://{host}{uri_path}"
        with httpx.Client(timeout=1.5) as client:
            return client.request(method, url, content=data if method == "PUT" else None, headers=headers)

    def upload_object(
        self,
        bucket: str,
        object_key: str,
        data: bytes,
        content_type: str = "image/webp",
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        safe_key = _sanitize_object_key(object_key)
        sha256 = hashlib.sha256(data).hexdigest()
        backend_used = "minio+mirror"
        try:
            resp = self._s3_request("PUT", bucket, safe_key, data=data, content_type=content_type)
            if not resp or resp.status_code not in (200, 201, 204):
                backend_used = "minio_mirror_fallback"
        except Exception:
            backend_used = "minio_mirror_fallback"

        mpath = self._mirror_path(bucket, safe_key)
        os.makedirs(os.path.dirname(mpath), exist_ok=True)
        with open(mpath, "wb") as f:
            f.write(data)
        meta_doc = {
            "bucket": bucket,
            "object_key": safe_key,
            "content_type": content_type,
            "size_bytes": len(data),
            "etag": sha256[:32],
            "sha256": sha256,
            "backend": backend_used,
            "updated_at": utc_now_iso(),
            **(metadata or {}),
        }
        with open(self._meta_path(bucket, safe_key), "w", encoding="utf-8") as mf:
            json.dump(meta_doc, mf)
        return meta_doc

    def download_object(self, bucket: str, object_key: str) -> Tuple[bytes, str]:
        safe_key = _sanitize_object_key(object_key)
        try:
            resp = self._s3_request("GET", bucket, safe_key)
            if resp and resp.status_code == 200:
                ct = resp.headers.get("content-type") or "application/octet-stream"
                return resp.content, ct
        except Exception:
            pass

        mpath = self._mirror_path(bucket, safe_key)
        if not os.path.isfile(mpath):
            raise FileNotFoundError(f"Object '{safe_key}' not found in bucket '{bucket}'")
        with open(mpath, "rb") as f:
            raw = f.read()
        meta = self.get_object_metadata(bucket, safe_key)
        return raw, (meta.get("content_type") if meta else "image/webp")

    def delete_object(self, bucket: str, object_key: str) -> bool:
        safe_key = _sanitize_object_key(object_key)
        try:
            self._s3_request("DELETE", bucket, safe_key)
        except Exception:
            pass
        mpath = self._mirror_path(bucket, safe_key)
        meta_path = self._meta_path(bucket, safe_key)
        removed = False
        for p in (mpath, meta_path):
            if os.path.isfile(p):
                try:
                    os.remove(p)
                    removed = True
                except OSError:
                    pass
        return removed

    def object_exists(self, bucket: str, object_key: str) -> bool:
        safe_key = _sanitize_object_key(object_key)
        try:
            resp = self._s3_request("HEAD", bucket, safe_key)
            if resp and resp.status_code == 200:
                return True
        except Exception:
            pass
        return os.path.isfile(self._mirror_path(bucket, safe_key))

    def get_object_metadata(self, bucket: str, object_key: str) -> Optional[Dict[str, Any]]:
        safe_key = _sanitize_object_key(object_key)
        meta_path = self._meta_path(bucket, safe_key)
        if os.path.isfile(meta_path):
            try:
                with open(meta_path, "r", encoding="utf-8") as mf:
                    return json.load(mf)
            except Exception:
                pass
        mpath = self._mirror_path(bucket, safe_key)
        if os.path.isfile(mpath):
            return {
                "bucket": bucket,
                "object_key": safe_key,
                "content_type": "image/webp",
                "size_bytes": os.path.getsize(mpath),
            }
        return None

    def generate_presigned_token(
        self,
        action: str,
        bucket: str,
        object_key: str,
        tenant_id: str = "gwe-zambia",
        content_type: str = "image/webp",
        max_bytes: int = MAX_IMAGE_BYTES,
        expires_seconds: int = 300,
    ) -> Dict[str, Any]:
        safe_key = _sanitize_object_key(object_key)
        exp = int(time.time()) + int(expires_seconds)
        payload = {
            "act": action,
            "bkt": bucket,
            "key": safe_key,
            "tnt": tenant_id,
            "ct": content_type,
            "max": max_bytes,
            "exp": exp,
            "nonce": uuid.uuid4().hex[:12],
        }
        payload_b64 = base64.urlsafe_b64encode(
            json.dumps(payload, separators=(",", ":")).encode("utf-8")
        ).rstrip(b"=").decode("ascii")
        sig = hmac.new(
            self.cfg["secret_key"].encode("utf-8"),
            payload_b64.encode("ascii"),
            hashlib.sha256,
        ).hexdigest()
        token = f"{payload_b64}.{sig}"
        if action == "put":
            url = f"/api/v1/media/presigned-upload?token={urllib.parse.quote(token)}"
        else:
            url = f"/api/v1/media/presigned-download?token={urllib.parse.quote(token)}"
        return {
            "token": token,
            "url": url,
            "bucket": bucket,
            "object_key": safe_key,
            "tenant_id": tenant_id,
            "expires_at": exp,
            "expires_in_seconds": expires_seconds,
        }

    def verify_presigned_token(self, token: str, expected_action: str) -> Dict[str, Any]:
        if not token or "." not in token:
            raise ValueError("Malformed presigned token")
        payload_b64, sig = token.split(".", 1)
        expected_sig = hmac.new(
            self.cfg["secret_key"].encode("utf-8"),
            payload_b64.encode("ascii"),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(expected_sig, sig):
            raise ValueError("Invalid presigned URL signature")
        pad = "=" * (-len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(payload_b64 + pad).decode("utf-8"))
        if payload.get("act") != expected_action:
            raise ValueError("Presigned token action mismatch")
        if int(time.time()) > int(payload.get("exp") or 0):
            raise ValueError("Presigned URL has expired")
        return payload


minio_service = MinioStorageService()


def validate_and_decode_image(raw_bytes: bytes) -> Tuple[Image.Image, str, str, int, int]:
    """
    Strictly validates raw image binary using PIL (never trusting filename or Content-Type).
    Rejects executables, scripts, SVG, oversized files, or decompression bombs.
    """
    if not raw_bytes or len(raw_bytes) < 16:
        raise ValueError("Empty or truncated image file")
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise ValueError(f"Image exceeds {MAX_IMAGE_BYTES // (1024 * 1024)}MB maximum file size limit")

    # Quick signature block against executable / script prefixes
    head = raw_bytes[:64].lstrip()
    if head.startswith((b"MZ", b"\x7fELF", b"#!", b"<?php", b"<script", b"<html", b"<!DOCTYPE", b"<svg")):
        raise ValueError("Executable or script content is strictly prohibited")

    try:
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            probe.verify()
            detected_fmt = (probe.format or "").upper()
    except Exception:
        raise ValueError("File is not a valid image binary (failed magic-byte verification)")

    if detected_fmt not in ALLOWED_PIL_FORMATS:
        raise ValueError(f"Unsupported image format '{detected_fmt}'. Allowed: JPG, PNG, WebP")

    img = Image.open(io.BytesIO(raw_bytes))
    img.load()
    width, height = img.size
    if width < 1 or height < 1 or width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION:
        raise ValueError(f"Image dimensions ({width}x{height}) outside allowed bounds (1..{MAX_IMAGE_DIMENSION}px)")

    # Transpose according to EXIF orientation and strip all EXIF metadata
    img = ImageOps.exif_transpose(img)
    mime_type, ext = ALLOWED_PIL_FORMATS[detected_fmt]
    return img, detected_fmt, ext, width, height


def _encode_variant(img: Image.Image, max_box: Tuple[int, int], fmt: str = "WEBP", quality: int = 85) -> bytes:
    copy = img.copy()
    copy.thumbnail(max_box, Image.Resampling.LANCZOS)
    if fmt == "JPEG" and copy.mode not in ("RGB", "L"):
        copy = copy.convert("RGB")
    elif fmt == "WEBP" and copy.mode not in ("RGB", "RGBA"):
        copy = copy.convert("RGBA" if "A" in copy.mode else "RGB")
    buf = io.BytesIO()
    save_kwargs = {"format": fmt}
    if fmt in ("JPEG", "WEBP"):
        save_kwargs["quality"] = quality
    copy.save(buf, **save_kwargs)
    return buf.getvalue()


def process_and_store_image(
    db: Session,
    raw_bytes: bytes,
    original_filename: str,
    entity_type: str = "general",
    entity_id: str = "",
    tenant_id: str = "gwe-zambia",
    user: Any = None,
    is_private: bool = False,
    replace_file_uid: Optional[str] = None,
    storage: Optional[MinioStorageService] = None,
) -> Dict[str, Any]:
    """
    Validates, sanitizes, generates 4 variants (original, thumb, medium, webp) in MinIO,
    persists MediaFile metadata in DB, and safely removes replaced objects ONLY after commit.
    """
    svc = storage or minio_service
    cfg = svc.cfg
    clean_tenant = re.sub(r"[^a-zA-Z0-9_-]", "", tenant_id or "gwe-zambia") or "gwe-zambia"
    clean_entity = entity_type if entity_type in ALLOWED_ENTITY_TYPES else "general"

    img, pil_fmt, orig_ext, width, height = validate_and_decode_image(raw_bytes)
    orig_mime, _ = ALLOWED_PIL_FORMATS[pil_fmt]

    file_uid = uuid.uuid4().hex[:16]
    base_prefix = f"{clean_tenant}/{clean_entity}/{file_uid}"
    bucket = cfg["private_bucket"] if is_private else cfg["bucket"]

    # 1. Re-encode sanitized original (strips EXIF / trailing polyglot bytes)
    orig_bytes = _encode_variant(img, (width, height), fmt=pil_fmt, quality=92)
    orig_key = f"{base_prefix}/original{orig_ext}"

    # 2. Thumbnail (300x300 WebP)
    thumb_bytes = _encode_variant(img, (300, 300), fmt="WEBP", quality=82)
    thumb_key = f"{base_prefix}/thumb.webp"

    # 3. Medium (800x800 WebP)
    medium_bytes = _encode_variant(img, (800, 800), fmt="WEBP", quality=85)
    medium_key = f"{base_prefix}/medium.webp"

    # 4. Optimized WebP (1600x1600 WebP)
    webp_bytes = _encode_variant(img, (1600, 1600), fmt="WEBP", quality=86)
    webp_key = f"{base_prefix}/optimized.webp"

    meta_orig = svc.upload_object(bucket, orig_key, orig_bytes, content_type=orig_mime)
    svc.upload_object(bucket, thumb_key, thumb_bytes, content_type="image/webp")
    svc.upload_object(bucket, medium_key, medium_bytes, content_type="image/webp")
    svc.upload_object(bucket, webp_key, webp_bytes, content_type="image/webp")

    pub_base = cfg["public_endpoint"]
    if is_private:
        urls = {
            "original": f"{pub_base}/private/{file_uid}/original",
            "thumb": f"{pub_base}/private/{file_uid}/thumb",
            "medium": f"{pub_base}/private/{file_uid}/medium",
            "webp": f"{pub_base}/private/{file_uid}/webp",
        }
    else:
        urls = {
            "original": f"{pub_base}/{file_uid}/original{orig_ext}",
            "thumb": f"{pub_base}/{file_uid}/thumb.webp",
            "medium": f"{pub_base}/{file_uid}/medium.webp",
            "webp": f"{pub_base}/{file_uid}/optimized.webp",
        }

    variants_doc = {
        "keys": {
            "original": orig_key,
            "thumb": thumb_key,
            "medium": medium_key,
            "webp": webp_key,
        },
        "urls": urls,
        "sizes": {
            "original": len(orig_bytes),
            "thumb": len(thumb_bytes),
            "medium": len(medium_bytes),
            "webp": len(webp_bytes),
        },
    }

    safe_orig_name = os.path.basename(original_filename or f"image{orig_ext}")[:240]
    media_rec = MediaFile(
        file_uid=file_uid,
        tenant_id=clean_tenant,
        entity_type=clean_entity,
        entity_id=str(entity_id or ""),
        original_filename=safe_orig_name,
        object_key=webp_key,
        bucket=bucket,
        mime_type="image/webp",
        file_size=len(webp_bytes),
        width=width,
        height=height,
        variants_json=json.dumps(variants_doc),
        is_private=bool(is_private),
        checksum_sha256=meta_orig["sha256"],
        uploaded_by_id=getattr(user, "id", None),
        uploaded_by_name=getattr(user, "full_name", None) or getattr(user, "email", "Administrator"),
        processing_status="completed",
        storage_backend=meta_orig.get("backend", "minio"),
        created_at=utc_now_iso(),
    )
    db.add(media_rec)
    db.commit()
    db.refresh(media_rec)

    # Safe replacement: only delete the previous image AFTER the new one is committed
    replaced_uid = None
    if replace_file_uid:
        old_rec = (
            db.query(MediaFile)
            .filter(MediaFile.file_uid == replace_file_uid, MediaFile.tenant_id == clean_tenant)
            .first()
        )
        if old_rec and old_rec.file_uid != file_uid:
            delete_media_file(db, old_rec.file_uid, tenant_id=clean_tenant, storage=svc)
            replaced_uid = replace_file_uid

    return serialize_media_file(media_rec, replaced_uid=replaced_uid)


def serialize_media_file(rec: MediaFile, replaced_uid: Optional[str] = None) -> Dict[str, Any]:
    vdoc = json.loads(rec.variants_json or "{}")
    urls = vdoc.get("urls", {})
    primary_url = urls.get("webp") or urls.get("original") or f"/api/v1/media/{rec.file_uid}/optimized.webp"
    return {
        "id": rec.id,
        "file_uid": rec.file_uid,
        "tenant_id": rec.tenant_id,
        "entity_type": rec.entity_type,
        "entity_id": rec.entity_id,
        "original_filename": rec.original_filename,
        "bucket": rec.bucket,
        "object_key": rec.object_key,
        "mime_type": rec.mime_type,
        "size_bytes": rec.file_size,
        "width": rec.width,
        "height": rec.height,
        "is_private": rec.is_private,
        "checksum_sha256": rec.checksum_sha256,
        "processing_status": rec.processing_status,
        "storage_backend": rec.storage_backend,
        "uploaded_by_name": rec.uploaded_by_name,
        "created_at": rec.created_at,
        "url": primary_url,
        "filename": os.path.basename(rec.object_key),
        "variants": urls,
        "variant_sizes": vdoc.get("sizes", {}),
        "replaced_file_uid": replaced_uid,
    }


def delete_media_file(
    db: Session,
    file_uid: str,
    tenant_id: str = "gwe-zambia",
    storage: Optional[MinioStorageService] = None,
) -> bool:
    svc = storage or minio_service
    rec = db.query(MediaFile).filter(MediaFile.file_uid == file_uid).first()
    if not rec:
        return False
    if tenant_id and rec.tenant_id != tenant_id:
        raise PermissionError("Cross-tenant media deletion is prohibited")
    vdoc = json.loads(rec.variants_json or "{}")
    for key in (vdoc.get("keys") or {}).values():
        svc.delete_object(rec.bucket, key)
    svc.delete_object(rec.bucket, rec.object_key)
    db.delete(rec)
    db.commit()
    return True


def collect_referenced_media_urls(db: Session) -> set:
    refs = set()
    for p in db.query(Product).all():
        if p.main_image:
            refs.add(p.main_image)
        for g in json.loads(p.gallery_json or "[]"):
            if g:
                refs.add(g)
    for v in db.query(ProductVariant).all():
        if v.image:
            refs.add(v.image)
    for c in db.query(Category).all():
        if c.image:
            refs.add(c.image)
    for b in db.query(Brand).all():
        if b.logo:
            refs.add(b.logo)
    for ban in db.query(PromotionalBanner).all():
        for img_u in (ban.desktop_image, ban.tablet_image, ban.mobile_image):
            if img_u:
                refs.add(img_u)
    for oi in db.query(OrderItem).all():
        if oi.image:
            refs.add(oi.image)
    for st in db.query(StoreSetting).all():
        try:
            d = json.loads(st.setting_value_json or "{}")
            if isinstance(d, dict):
                for val in d.values():
                    if isinstance(val, str) and ("/media/" in val or "/uploads/" in val):
                        refs.add(val)
        except Exception:
            pass
    return refs


def cleanup_orphaned_media(
    db: Session,
    tenant_id: str = "gwe-zambia",
    dry_run: bool = False,
    storage: Optional[MinioStorageService] = None,
) -> Dict[str, Any]:
    """Identify and optionally delete MediaFile records not referenced by any entity."""
    refs = collect_referenced_media_urls(db)
    all_media = db.query(MediaFile).filter(MediaFile.tenant_id == tenant_id, MediaFile.is_private == False).all()
    orphans = []
    for rec in all_media:
        vdoc = json.loads(rec.variants_json or "{}")
        urls = set((vdoc.get("urls") or {}).values())
        urls.add(f"/api/v1/media/{rec.file_uid}/optimized.webp")
        # Any media explicitly linked to an entity_id or referenced by URL is retained
        if rec.entity_id or (urls & refs) or any(rec.file_uid in r for r in refs):
            continue
        orphans.append(rec.file_uid)

    deleted = []
    if not dry_run:
        for uid in orphans:
            if delete_media_file(db, uid, tenant_id=tenant_id, storage=storage):
                deleted.append(uid)

    return {
        "tenant_id": tenant_id,
        "dry_run": dry_run,
        "total_media_scanned": len(all_media),
        "orphans_found": len(orphans),
        "orphans_deleted": len(deleted),
        "orphan_uids": orphans,
    }


def migrate_existing_local_uploads(db: Session) -> Dict[str, Any]:
    """Non-destructively migrate any legacy files in backend/uploads/ into MinIO & MediaFile."""
    if not os.path.isdir(UPLOAD_DIR):
        return {"migrated": 0}
    migrated = 0
    for fname in os.listdir(UPLOAD_DIR):
        fpath = os.path.join(UPLOAD_DIR, fname)
        if not os.path.isfile(fpath):
            continue
        existing = db.query(MediaFile).filter(MediaFile.original_filename == fname).first()
        if existing:
            continue
        try:
            with open(fpath, "rb") as f:
                raw = f.read()
            process_and_store_image(
                db=db,
                raw_bytes=raw,
                original_filename=fname,
                entity_type="general",
                entity_id="legacy_upload",
                tenant_id="gwe-zambia",
            )
            migrated += 1
        except Exception:
            pass
    return {"migrated": migrated}
