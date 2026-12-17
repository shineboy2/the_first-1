# 🔐 سند اصلاحی امنیتی - Request Network

**تاریخ تنظیم:** 2026-09-02  
**روش کشف:** Black-box Penetration Testing  
**وضعیت:** در انتظار اجرا در فرصت مناسب

---

## خلاصه یافته‌ها

| شناسه | شدت | عنوان | فایل مربوطه | وضعیت |
|--------|------|--------|-------------|--------|
| SEC-01 | 🔴 Critical | IP Whitelist اجباری برای `/auth/token` | `request-network/api/routers/auth_router.py` | ⏳ باز |
| SEC-02 | 🔴 Critical | مخفی‌سازی پسورد FTP در API Response | `request-network/api/routers/admin_imports.py` | ⏳ باز |
| SEC-03 | 🔴 فوری | حذف `print` statement حساس در production | `request-network/api/models/user.py:106` | ⏳ باز |
| SEC-04 | 🟠 High | محدود کردن ۳ endpoint کاربران به ادمین | `request-network/api/routers/users.py` | ⏳ باز |
| SEC-05 | 🟠 High | Rate Limit مستقل روی `/auth/token` | `request-network/api/routers/auth_router.py` | ⏳ باز |
| SEC-06 | 🟠 High | IP-based counter برای جلوگیری از DoS | `request-network/api/routers/auth_router.py` | ⏳ باز |
| SEC-07 | 🟡 Medium | UUID validation برای رفع خطای 500 | `request-network/api/routers/users.py` | ⏳ باز |
| SEC-08 | 🟡 Medium | جایگزینی FTP با SFTP یا FTPS | `request-network/api/storage/ftp.py` | ⏳ باز |
| SEC-09 | 🔵 Low | مبهم‌سازی `server` header | `request-network/api/main.py` | ⏳ باز |

---

## SEC-01: 🔴 IP Whitelist اجباری برای M2M Token Endpoint

### مشکل
اندپوینت `/api/v1/auth/token` برای اتصال ماشین-به-ماشین طراحی شده و captcha ندارد.
بدون IP whitelist، هر کسی می‌تواند بدون هیچ مانعی brute-force کند.

### نحوه ثبت IP مجاز
در **Response Network Admin Panel** → Users → Edit User → فیلد "Allowed IPs"
از طریق sync (FTP → users_importer) به Request Network منتقل می‌شود.
تغییر مستقیم در Request Network توسط sync بعدی overwrite می‌شود.

### راه‌حل
در `request-network/api/routers/auth_router.py`، تابع `machine_login`:

```python
# بعد از گرفتن user از DB، قبل از بررسی lockout:
if not user.allowed_ips:
    await create_audit_log(
        db, "LOGIN_BLOCKED", request,
        meta={"reason": "machine_login_requires_ip_whitelist", "ip": client_ip, "source": "machine"}
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Machine login requires IP whitelist. Configure allowed IPs in Response Network admin panel.",
    )
```

> ⚠️ **قبل از اجرا:** مطمئن شو که تمام سامانه‌های M2M فعلی IP whitelist دارند.

---

## SEC-02: 🔴 مخفی‌سازی پسورد FTP در API Response

### مشکل
در `request-network/api/routers/admin_imports.py`، تابع `format_response` (خط ۱۹۳):
```python
"ftp_password": value.get("ftp_password"),  # ❌ PLAINTEXT در response!
```

### راه‌حل
```python
def format_response(operation_type: str, value: dict, schedule: str = None) -> dict:
    has_password = bool(value.get("ftp_password"))
    return {
        # ... بقیه فیلدها ...
        "ftp_password": "***" if has_password else None,  # ✅ MASKED
        "ftp_password_configured": has_password,
        # ...
    }
```
همچنین در endpoint ذخیره: اگر مقدار دریافتی `"***"` بود، پسورد قبلی را overwrite نکن.

---

## SEC-03: 🔴 حذف Debug Print در Production (فوری)

### مشکل
در `request-network/api/models/user.py`، **خط ۱۰۶**:
```python
print(f"VERIFY_PASSWORD CALL: len={len(password)} res={res}", flush=True)  # ❌ حذف!
```
این `print` اطلاعات احراز هویت را در container logs می‌نویسد.

### راه‌حل
حذف کامل این خط.

---

## SEC-04: 🟠 محدود کردن ۳ Endpoint به ادمین

### مشکل
در `request-network/api/routers/users.py`، سه endpoint برای همه کاربران لاگین‌شده باز است:
- `GET /users` — لیست همه کاربران
- `GET /users/{user_id}` — جزئیات هر کاربر
- `GET /users/username/{username}` — user enumeration

### راه‌حل
```python
# تغییر در هر سه تابع:
# قبل:
current_user: User = Depends(get_current_active_user)
# بعد:
current_user: User = Depends(require_admin)
```
> `GET /users/me` دست‌نخورده باقی می‌ماند.

---

## SEC-05: 🟠 Rate Limit مستقل روی `/auth/token`

### راه‌حل
در ابتدای `machine_login` در `auth_router.py`:
```python
machine_rl_key = f"machine_login_rl:{client_ip}"
attempts = redis_client.incr(machine_rl_key)
if attempts == 1:
    redis_client.expire(machine_rl_key, 900)
if attempts > 10:
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail="Too many machine login attempts from this IP.",
        headers={"Retry-After": "900"}
    )
```

---

## SEC-06: 🟠 جلوگیری از Account Lockout DoS

### مشکل
مهاجم با ۵ تلاش ناموفق می‌تواند حساب هر کاربری را قفل کند.

### راه‌حل
```python
# اضافه کردن در هر دو تابع login:
ip_fail_key = f"login_failed_ip:{client_ip}"
ip_fails = redis_client.incr(ip_fail_key)
if ip_fails == 1:
    redis_client.expire(ip_fail_key, 900)
if ip_fails > 20:
    raise HTTPException(429, "Too many failed attempts from this IP.", headers={"Retry-After": "900"})
```
همچنین: `MAX_FAILED_ATTEMPTS` را از `5` به `10` افزایش بده.

---

## SEC-07: 🟡 UUID Validation برای رفع خطای 500

### مشکل
ارسال integer به `/users/{user_id}` باعث `500 Internal Server Error` می‌شود.

### راه‌حل
```python
# در users.py:
from uuid import UUID
async def get_user(user_id: UUID, ...):  # به جای str — FastAPI خودش 422 برمی‌گرداند
```

---

## SEC-08: 🟡 جایگزینی FTP با SFTP یا FTPS

### سرور FTP: Windows Server

#### گزینه A — SFTP با OpenSSH (توصیه شده)
بررسی وجود OpenSSH:
```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```
فعال‌سازی (Windows Server 2019+):
```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'
```

تغییر در کد Python — نصب `paramiko`:
```
pip install paramiko
```
```python
import paramiko

class SFTPStorageHandler(StorageHandler):
    def _get_connection(self):
        transport = paramiko.Transport((self.host, self.port or 22))
        transport.connect(username=self.username, password=self.password)
        return paramiko.SFTPClient.from_transport(transport)
```

#### گزینه B — FTPS با IIS (بدون نصب چیز جدید اگر IIS دارید)
- فعال‌سازی FTP + SSL در IIS Manager
- تغییر `ftp_use_tls: true` در config (کد از قبل پشتیبانی می‌کند)

---

## SEC-09: 🔵 مبهم‌سازی Server Header

در `request-network/api/main.py`:
```python
@app.middleware("http")
async def remove_server_header(request: Request, call_next):
    response = await call_next(request)
    response.headers["server"] = "webserver"
    return response
```

---

## اولویت‌بندی اجرا

### فوری (همین الان)
1. **SEC-03** — حذف `print` در `user.py:106` ← ۵ دقیقه

### مرحله اول (اولین فرصت پس از استقرار)
2. **SEC-02** — مخفی‌سازی FTP password ← ۲۰ دقیقه
3. **SEC-04** — محدود کردن endpoints به ادمین ← ۱۵ دقیقه
4. **SEC-05** — Rate limit برای `/token` ← ۳۰ دقیقه
5. **SEC-06** — IP-based DoS prevention ← ۳۰ دقیقه
6. **SEC-07** — UUID validation ← ۲۰ دقیقه
7. **SEC-09** — Server header ← ۱۰ دقیقه

### مرحله دوم (نیاز به هماهنگی با Windows Server)
8. **SEC-01** — IP whitelist اجباری (ابتدا IP سامانه‌های M2M را ثبت کن)
9. **SEC-08** — FTP → SFTP/FTPS migration ← چند ساعت

---

*این سند بر اساس تست نفوذ black-box تنظیم شده.*
*تست grey-box ممکن است یافته‌های اضافی داشته باشد که به این سند اضافه خواهند شد.*

---

## یافته‌های تست Grey-box

---

## SEC-G1: 🔴 JWT Secret Key ضعیف و یکسان در هر دو شبکه

**CWE-321** - Use of Hard-coded Cryptographic Key

### مشکل
مقدار فعلی:
```
SECRET_KEY=supersecretkey_simulation_12345
```
دو مشکل هم‌زمان:
1. **کلید ضعیف و قابل حدس** — از pattern مشخص تشکیل شده
2. **یکسان در هر دو شبکه** — مهاجم با دانستن کلید می‌تواند token برای Request Network **و** Response Network جعل کند

### تأثیر تأیید شده (PoC)
```python
import jwt

SECRET = 'supersecretkey_simulation_12345'

# جعل token برای admin در Request Network ✅ تأیید شد
forged_req = jwt.encode({
    'sub': 'admin',
    'user_id': 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    'scopes': ['admin'],
    'exp': 9999999999  # هرگز expire نمی‌شود!
}, SECRET, algorithm='HS256')

# جعل token برای admin در Response Network ✅ تأیید شد
forged_resp = jwt.encode({
    'user_id': '838e981a-e516-47ec-9fd7-f27b288fc48a',
    'scopes': ['admin'],
    'exp': 9999999999
}, SECRET, algorithm='HS256')
```

**نتیجه:** با token جعلی، دسترسی کامل admin به هر دو شبکه بدون نیاز به پسورد.

### راه‌حل
**دو کلید کاملاً جداگانه و قوی** برای هر شبکه:

```bash
# تولید کلید قوی (32+ بایت تصادفی):
python3 -c "import secrets; print(secrets.token_hex(32))"

# Request Network .env:
SECRET_KEY=<کلید تصادفی ۶۴ کاراکتری>

# Response Network .env:
SECRET_KEY=<کلید تصادفی ۶۴ کاراکتری دیگر - کاملاً متفاوت>
```

> ⚠️ **پس از تغییر کلید:** تمام session‌های فعال invalidate می‌شوند. کاربران باید مجدد login کنند.

---

## SEC-G2: 🔴 Credentials حساس در فایل `deployment-config.env`

**CWE-312** - Cleartext Storage of Sensitive Information

### مشکل
فایل `deployment-config.env` در root کدبیس شامل اطلاعات حساس plaintext است:

```env
RESPONSE_PASS=1         # ← پسورد SSH سرور!
REQUEST_PASS=1          # ← پسورد SSH سرور!
FTP_PASSWORD=agpass123  # ← پسورد FTP
DB_PASSWORD=...         # (در env کانتینرها)
```

اگر این فایل در git باشد، در تمام تاریخچه commit‌ها قابل بازیابی است.

### راه‌حل

**۱. بررسی وجود در git history:**
```bash
git log --all --full-history -- deployment-config.env
git grep "agpass123" $(git rev-list --all)
```

**۲. اضافه کردن به `.gitignore`:**
```
deployment-config.env
*.env
!.env.example
```

**۳. تغییر فوری همه پسوردهای لو رفته** (SSH, FTP, DB)

**۴. استفاده از secrets management:**
- محیط توسعه: فایل `.env` که در `.gitignore` باشد
- محیط production: environment variables از طریق سیستم‌عامل یا secret manager

---

## SEC-G3: 🟠 پسوردهای ضعیف در Infrastructure

### مشکل
- SSH server passwords: `1` (یک کاراکتر!)
- FTP password: `agpass123` (قابل حدس)
- DB passwords: `request_pass`, `response_pass` (قابل حدس)
- Container Redis password: `redis_secure_pass` (در نام، "secure" هست!)

### راه‌حل
- حداقل ۱۶ کاراکتر تصادفی برای همه پسوردها
- استفاده از SSH key authentication به جای password برای SSH
- تمام پسوردهای فعلی باید تغییر کنند

---

*یافته‌های تست White-box در صورت وجود به این سند اضافه خواهند شد.*

---

## یافته‌های تست White-box

---

## SEC-W1: 🔴 FTP Sync Injection — تزریق کاربر مخرب از طریق FTP

**CWE-494** - Download of Code Without Integrity Check

### مشکل
در `request-network/api/workers/tasks/users_importer.py` (خط‌های ۱۲۳–۱۶۶)، داده‌های وارد شده از FTP **بدون هیچ اعتبارسنجی** مستقیم به DB نوشته می‌شوند:

```python
existing_user.hashed_password = user_data.get("hashed_password")  # ❌ بدون validation
existing_user.profile_type = user_data.get("profile_type", "user")  # ❌ می‌تواند "admin" باشد
existing_user.allowed_request_types = user_data.get("allowed_request_types", [])  # ❌
```

### حمله
اگر مهاجم به FTP دسترسی داشته باشد یا بتواند فایل `/users/latest.json` را جعل کند:
1. یک کاربر با `profile_type: "admin"` و `hashed_password` دلخواه می‌سازد
2. بعد از sync، با پسورد خودش وارد سیستم با نقش admin می‌شود

### راه‌حل
```python
ALLOWED_PROFILE_TYPES = {"admin", "verified_user", "basic", "enterprise", "operator"}

# اعتبارسنجی قبل از نوشتن:
profile_type = user_data.get("profile_type", "basic")
if profile_type not in ALLOWED_PROFILE_TYPES:
    logger.error(f"Invalid profile_type '{profile_type}' for user {user_id}, skipping")
    continue

# هیچ‌وقت از FTP، تغییر profile_type به admin را قبول نکن
# مگر اینکه در DB قبلاً admin بوده
if profile_type == "admin" and (not existing_user or existing_user.profile_type != "admin"):
    logger.warning(f"Refusing admin promotion from FTP for {user_id}")
    continue
```

---

## SEC-W2: 🟠 Concurrent Session — DoS روی کاربر M2M

**CWE-613** - Insufficient Session Expiration

### مشکل
در `auth_router.py`، هر بار که کاربر login می‌کند، session قبلی invalidate می‌شود:

```python
old_session_key = f"active_session:{user.id}"
old_token = redis_client.get(old_session_key)
if old_token:
    blocklist_token(old_token)  # ← همیشه token قبلی را می‌کُشد
```

### تأثیر تأیید شده
```
login → T1 (valid)
login دوباره → T2 (valid) + T1 (revoked!)
```
اگر دو سامانه M2M از یک کاربر استفاده کنند، هر بار یکی دیگری را kick می‌کند.

### راه‌حل
- برای هر سامانه M2M یک کاربر جداگانه تعریف کن
- یا: به جای یک `active_session`، لیستی از session‌های مجاز نگه‌دار

---

## SEC-W3: 🟠 traceback.print_exc() در request_router.py

**CWE-209** - Information Exposure Through an Error Message

### مشکل
در `request-network/api/routers/request_router.py`، خط‌های ۱۴۲–۱۴۵:

```python
except Exception as e:
    import traceback
    traceback.print_exc()  # ❌ Full Python traceback در stdout/logs
    raise e
```

### تأثیر
هر exception در submit_request باعث چاپ traceback کامل در container logs می‌شود. در صورت دسترسی به logs، اطلاعات ساختار داخلی لو می‌رود.

### راه‌حل
```python
except Exception as e:
    logger.exception("Unexpected error in submit_request")  # Structured logging
    raise HTTPException(status_code=500, detail="An internal error occurred.")
```

---

## SEC-W4: 🟡 CORS - Wildcard Methods و Headers

### مشکل
در `main.py`:
```python
allow_methods=["*"],   # ❌ همه HTTP methods مجاز
allow_headers=["*"],   # ❌ همه headers مجاز
```

### راه‌حل
```python
allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
allow_headers=["Authorization", "Content-Type", "X-Sub-User-Id", "X-Request-ID"],
```

---

## SEC-W5: 🟡 Token Blocklist با کلید تکراری در Redis

### مشکل
در `security.py` خط ۵۱:
```python
redis_client.setex(f"blocklist:{token}", ...)
```
کلید Redis = `blocklist:` + توکن JWT کامل (~۲۵۰ کاراکتر).

اگر logout رخ ندهد ولی token expire شود، این کلیدها هنوز در Redis باقی می‌مانند تا TTL بگذرد — در scale بزرگ memory waste می‌شود.

### راه‌حل بهتر
اضافه کردن `jti` (JWT ID) به payload و استفاده از آن به عنوان کلید blocklist:
```python
# در create_access_token:
to_encode["jti"] = str(uuid.uuid4())

# در blocklist_token:
jti = jwt.decode(token, SECRET_KEY, ...)["jti"]
redis_client.setex(f"blocklist:{jti}", ...)
```

---

*پایان گزارش. مجموعاً ۱۶ یافته (۵ Critical, ۵ High, ۴ Medium, ۲ Low/Info) شناسایی شدند.*
