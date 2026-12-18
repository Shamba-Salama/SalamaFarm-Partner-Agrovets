"""
Shared Django settings for SalamaFarm Partner Agrovets API.
"""

from datetime import timedelta
from pathlib import Path
import os

import environ

BASE_DIR = Path(__file__).resolve().parent.parent.parent

env = environ.Env(
    DEBUG=(bool, False),
)

environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("SECRET_KEY")
DEBUG = env("DEBUG")
ALLOWED_HOSTS = env.list("ALLOWED_HOSTS", default=[])

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    # Local
    "core",
    "accounts",
    "stores",
    "catalog",
    "crm",
    "messaging",
    "payments",
    "customers",
    "visits",
    "platform_admin",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {
    "default": env.db(
        "DATABASE_URL",
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
    )
}
# django-environ treats DATABASE_URL="" as postgres://localhost — override that.
if not os.environ.get("DATABASE_URL", "").strip():
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

AUTH_USER_MODEL = "accounts.VendorUser"

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Nairobi"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    # Scoped throttles are applied per-view (customers.throttles); these rates
    # bound the unauthenticated OTP endpoints (per normalized phone number).
    "DEFAULT_THROTTLE_RATES": {
        "otp-request": env("OTP_REQUEST_THROTTLE", default="5/hour"),
        "otp-verify": env("OTP_VERIFY_THROTTLE", default="10/hour"),
        "customer-login": env("CUSTOMER_LOGIN_THROTTLE", default="20/hour"),
        "customer-register": env("CUSTOMER_REGISTER_THROTTLE", default="10/hour"),
        "customer-google": env("CUSTOMER_GOOGLE_THROTTLE", default="30/hour"),
        "customer-password-reset": env("CUSTOMER_PASSWORD_RESET_THROTTLE", default="10/hour"),
        "vendor-login": env("VENDOR_LOGIN_THROTTLE", default="20/hour"),
        "vendor-password-reset": env("VENDOR_PASSWORD_RESET_THROTTLE", default="10/hour"),
        # Per customer (or per IP when anonymous) — caps click-count inflation.
        "product-click": env("PRODUCT_CLICK_THROTTLE", default="120/hour"),
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": False,
    "AUTH_HEADER_TYPES": ("Bearer",),
    # VendorUser.USERNAME_FIELD is "email"
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
}

# Vendor password-reset links and customer reset codes.
# Console backend prints the message locally. Set SMTP vars to send real mail.
EMAIL_BACKEND = env(
    "EMAIL_BACKEND",
    default="django.core.mail.backends.console.EmailBackend",
)
EMAIL_HOST = env("EMAIL_HOST", default="")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="SalamaFarm <noreply@salamafarm.com>")
PORTAL_ORIGIN = env("PORTAL_ORIGIN", default="http://localhost:8080").rstrip("/")

# Customer phone auth (mobile app)
# Africa's Talking SMS. Leave AFRICASTALKING_API_KEY blank locally: the OTP is
# then logged to the console instead of sent (see customers.sms.deliver_otp).
AFRICASTALKING_USERNAME = env("AFRICASTALKING_USERNAME", default="sandbox")
AFRICASTALKING_API_KEY = env("AFRICASTALKING_API_KEY", default="")
AFRICASTALKING_SENDER_ID = env("AFRICASTALKING_SENDER_ID", default="")
# Force the log-only OTP path even when a key is present (handy in staging).
OTP_DEV_MODE = env.bool("OTP_DEV_MODE", default=False)
OTP_TTL_SECONDS = env.int("OTP_TTL_SECONDS", default=300)  # 5 min
OTP_MAX_ATTEMPTS = env.int("OTP_MAX_ATTEMPTS", default=5)
PASSWORD_RESET_TTL_SECONDS = env.int("PASSWORD_RESET_TTL_SECONDS", default=900)  # 15 min
PASSWORD_RESET_DEV_MODE = env.bool("PASSWORD_RESET_DEV_MODE", default=True)

# Cloudflare R2 (S3 API) — required only for POST /api/upload-url/ (see core.r2_client).
R2_ACCOUNT_ID = env("R2_ACCOUNT_ID", default="")
R2_ACCESS_KEY_ID = env("R2_ACCESS_KEY_ID", default="")
R2_SECRET_ACCESS_KEY = env("R2_SECRET_ACCESS_KEY", default="")
R2_BUCKET = env("R2_BUCKET", default="")
R2_PUBLIC_URL = env("R2_PUBLIC_URL", default="").rstrip("/")
# Browser origins allowed to PUT to R2 (see manage.py configure_r2_cors). Comma-separated in .env.
R2_CORS_ORIGINS = [
    part.strip()
    for part in env("R2_CORS_ORIGINS", default="").split(",")
    if part.strip()
]

# Comma-separated OAuth client IDs (Android, iOS, Web) accepted as Google ID token audience.
GOOGLE_OAUTH_CLIENT_IDS = [
    part.strip()
    for part in env("GOOGLE_OAUTH_CLIENT_IDS", default="").split(",")
    if part.strip()
]

# Org bootstrap accounts (used by seed_org_customer_accounts; passwords via env only)
ORG_SUPERADMIN_EMAIL = env("ORG_SUPERADMIN_EMAIL", default="info@salamafarm.com")
ORG_SUPERADMIN_PASSWORD = env("ORG_SUPERADMIN_PASSWORD", default="")
ORG_DEVELOPER_EMAIL = env("ORG_DEVELOPER_EMAIL", default="technicalofficer@salamafarm.com")
ORG_DEVELOPER_PASSWORD = env("ORG_DEVELOPER_PASSWORD", default="")
