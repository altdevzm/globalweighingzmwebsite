import os
import json
import time
import uuid
import hmac
import hashlib
import base64
import secrets
from datetime import datetime, timezone
import bcrypt
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_MODE = (os.getenv("ENV") or "development").strip().lower()
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{os.path.join(BASE_DIR, 'globalweighing_enterprise.db')}",
)

_WEAK_DEFAULT_SECRETS = {
    "",
    "gwe-zambia-enterprise-jwt-secret-key-2026-prod",
    "gwe-zambia-enterprise-secret-key-2026",
    "changeme",
    "secret",
}
_env_jwt_secret = (os.getenv("JWT_SECRET_KEY") or "").strip()
if ENV_MODE == "production":
    if _env_jwt_secret in _WEAK_DEFAULT_SECRETS or len(_env_jwt_secret) < 32:
        raise RuntimeError(
            "CRITICAL SECURITY ERROR: JWT_SECRET_KEY must be set to a strong secret (>=32 chars) in production."
        )
    SECRET_KEY = _env_jwt_secret
else:
    SECRET_KEY = _env_jwt_secret if (_env_jwt_secret and _env_jwt_secret not in _WEAK_DEFAULT_SECRETS) else secrets.token_hex(32)

UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ---- Redis / Shared SQLite Cache & Task Coordinator Abstraction ----
class CacheManager:
    def __init__(self):
        self._store = {}
        self._redis = None
        self._sqlite_path = os.path.join(BASE_DIR, "cache_store.db")
        redis_url = os.getenv("REDIS_URL")
        if redis_url:
            try:
                import redis
                client = redis.from_url(redis_url, socket_connect_timeout=1)
                client.ping()
                self._redis = client
            except Exception:
                self._redis = None
        if not self._redis:
            self._init_sqlite_cache()

    def _init_sqlite_cache(self):
        import sqlite3
        try:
            with sqlite3.connect(self._sqlite_path, timeout=5.0) as conn:
                conn.execute("PRAGMA journal_mode=WAL;")
                conn.execute(
                    "CREATE TABLE IF NOT EXISTS kv_cache ("
                    "k TEXT PRIMARY KEY, v TEXT NOT NULL, expires_at REAL)"
                )
                conn.commit()
        except Exception:
            pass

    def get(self, key: str):
        if self._redis:
            try:
                raw = self._redis.get(key)
                return json.loads(raw) if raw else None
            except Exception:
                pass
        import sqlite3
        try:
            with sqlite3.connect(self._sqlite_path, timeout=5.0) as conn:
                row = conn.execute("SELECT v, expires_at FROM kv_cache WHERE k = ?", (key,)).fetchone()
                if row:
                    val_json, expires_at = row
                    if expires_at and time.time() > expires_at:
                        conn.execute("DELETE FROM kv_cache WHERE k = ?", (key,))
                        conn.commit()
                        return None
                    return json.loads(val_json)
        except Exception:
            pass
        entry = self._store.get(key)
        if not entry:
            return None
        val, expires_at = entry
        if expires_at and time.time() > expires_at:
            self._store.pop(key, None)
            return None
        return val

    def set(self, key: str, value, ttl: int = 300):
        if self._redis:
            try:
                self._redis.setex(key, ttl, json.dumps(value))
                return
            except Exception:
                pass
        expires_at = (time.time() + ttl) if ttl else None
        import sqlite3
        try:
            with sqlite3.connect(self._sqlite_path, timeout=5.0) as conn:
                conn.execute(
                    "INSERT INTO kv_cache (k, v, expires_at) VALUES (?, ?, ?) "
                    "ON CONFLICT(k) DO UPDATE SET v = excluded.v, expires_at = excluded.expires_at",
                    (key, json.dumps(value), expires_at),
                )
                conn.commit()
                return
        except Exception:
            pass
        self._store[key] = (value, expires_at)

    def delete(self, key: str):
        if self._redis:
            try:
                self._redis.delete(key)
            except Exception:
                pass
        import sqlite3
        try:
            with sqlite3.connect(self._sqlite_path, timeout=5.0) as conn:
                conn.execute("DELETE FROM kv_cache WHERE k = ?", (key,))
                conn.commit()
        except Exception:
            pass
        self._store.pop(key, None)


cache = CacheManager()


# ---- Password Hashing (bcrypt) ----
def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except Exception:
        return False


# ---- RFC 7519 JWT (HS256) Implementation ----
def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(s: str) -> bytes:
    padding = "=" * (-len(s) % 4)
    return base64.urlsafe_b64decode(s + padding)


def create_jwt_token(payload: dict, expires_in_seconds: int = 86400) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    now = int(time.time())
    body = {
        "jti": uuid.uuid4().hex,
        **payload,
        "iat": now,
        "exp": now + expires_in_seconds,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    body_b64 = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{body_b64}".encode("ascii")
    signature = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
    sig_b64 = _b64url_encode(signature)
    return f"{header_b64}.{body_b64}.{sig_b64}"


def decode_jwt_token(token: str) -> dict | None:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, body_b64, sig_b64 = parts
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        if not isinstance(header, dict) or header.get("alg") != "HS256" or header.get("typ") != "JWT":
            return None
        signing_input = f"{header_b64}.{body_b64}".encode("ascii")
        expected_sig = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        payload = json.loads(_b64url_decode(body_b64).decode("utf-8"))
        if not isinstance(payload, dict) or not payload.get("exp"):
            return None
        if int(time.time()) > int(payload["exp"]):
            return None
        return payload
    except Exception:
        return None


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
