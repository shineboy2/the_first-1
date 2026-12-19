#!/usr/bin/env python3
"""
Retry Failed Import Files
-------------------------
این اسکریپت فایل‌هایی که با خطا متوقف شدن رو برای اجرای دوباره آماده می‌کنه:
1. رکوردهای FAILED/PROCESSING در file_import_state رو حذف میکنه
2. فایل‌های .failed روی FTP رو به اسم اصلی برمیگردونه

Usage:
    python retry_failed_imports.py              # نمایش فایل‌های fail شده
    python retry_failed_imports.py --reset      # reset کردن برای retry
    python retry_failed_imports.py --reset --resource-type requests  # فقط یه نوع
"""
import sys
import os
import ftplib
import argparse

# Add app to path
sys.path.insert(0, '/app')

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from core.config import settings
from models.file_import_state import FileImportState
from models.settings import Settings
from sqlalchemy import select

def get_db():
    engine = create_engine(
        str(settings.DATABASE_URL).replace('postgresql+asyncpg', 'postgresql'),
        pool_pre_ping=True
    )
    Session = sessionmaker(bind=engine)
    return Session()

def get_ftp_config(db, resource_type="requests"):
    """Get FTP config from DB settings."""
    # Try resource-specific config first
    key = "request_import_config" if resource_type == "requests" else "import_config"
    result = db.execute(select(Settings).where(Settings.key == key))
    setting = result.scalar_one_or_none()
    
    if not setting:
        result = db.execute(select(Settings).where(Settings.key == "import_config"))
        setting = result.scalar_one_or_none()
    
    if not setting or not setting.value:
        return None
    return setting.value

def list_failed(db, resource_type=None):
    """نمایش فایل‌های fail شده در DB."""
    query = db.query(FileImportState).filter(
        FileImportState.status.in_(["FAILED", "PROCESSING"])
    )
    if resource_type:
        query = query.filter(FileImportState.resource_type == resource_type)
    
    records = query.all()
    if not records:
        print("✅ هیچ فایل fail شده‌ای وجود نداره")
        return []
    
    print(f"\n📋 فایل‌های گیر کرده ({len(records)} مورد):")
    print(f"{'ID':<5} {'Filename':<50} {'Status':<12} {'Resource':<12} {'Lease Until'}")
    print("-" * 100)
    for r in records:
        print(f"{r.id:<5} {r.filename:<50} {r.status:<12} {r.resource_type:<12} {r.lease_until}")
    return records

def reset_failed_in_db(db, resource_type=None):
    """حذف رکوردهای FAILED/PROCESSING از DB."""
    query = db.query(FileImportState).filter(
        FileImportState.status.in_(["FAILED", "PROCESSING"])
    )
    if resource_type:
        query = query.filter(FileImportState.resource_type == resource_type)
    
    count = query.count()
    if count == 0:
        print("✅ هیچ رکوردی برای reset وجود نداره")
        return 0
    
    query.delete(synchronize_session=False)
    db.commit()
    print(f"🗑️  {count} رکورد از file_import_state حذف شد")
    return count

def reset_failed_on_ftp(db, resource_type="requests"):
    """فایل‌های .failed روی FTP رو به اسم اصلی برگردون."""
    config = get_ftp_config(db, resource_type)
    if not config:
        print(f"⚠️  Config برای {resource_type} پیدا نشد")
        return 0
    
    storage_type = config.get("storage_type", config.get("type", "local"))
    if storage_type != "ftp":
        print(f"ℹ️  Storage type = {storage_type} — نیازی به FTP reset نیست")
        return 0
    
    # Get FTP connection info
    host = config.get("ftp_host", config.get("host"))
    user = config.get("ftp_user", config.get("user"))
    passwd = config.get("ftp_password", config.get("password"))
    port = int(config.get("ftp_port", config.get("port", 21)))
    remote_path = config.get("ftp_path", config.get("path", f"/{resource_type}"))
    
    # Try FTP profile
    ftp_profile_id = config.get("ftp_profile_id")
    if ftp_profile_id:
        from models.ftp_profile import FTPProfile
        from sqlalchemy import select as sa_select
        profile = db.execute(
            sa_select(FTPProfile).where(FTPProfile.id == ftp_profile_id, FTPProfile.is_active == True)
        ).scalar_one_or_none()
        if profile:
            host = profile.host
            user = profile.username
            passwd = profile.password
            port = profile.port or 21
    
    if not host:
        print("⚠️  FTP host پیدا نشد")
        return 0
    
    try:
        ftp = ftplib.FTP()
        ftp.connect(host, port)
        ftp.login(user=user, passwd=passwd)
        print(f"✅ Connected to FTP {host}:{port}")
        
        try:
            ftp.cwd(remote_path)
        except:
            print(f"⚠️  نمیتونه به {remote_path} بره")
            ftp.quit()
            return 0
        
        files = ftp.nlst()
        failed_files = [f for f in files if f.endswith(".failed")]
        
        if not failed_files:
            print(f"✅ هیچ فایل .failed روی FTP در {remote_path} نیست")
            ftp.quit()
            return 0
        
        print(f"\n📁 فایل‌های .failed روی FTP ({len(failed_files)} مورد):")
        renamed = 0
        for f in failed_files:
            original = f[:-7]  # Remove .failed suffix
            try:
                ftp.rename(f, original)
                print(f"  ✅ {f}  →  {original}")
                renamed += 1
            except Exception as e:
                print(f"  ❌ {f}: {e}")
        
        ftp.quit()
        print(f"\n✅ {renamed} فایل برگردونده شد")
        return renamed
        
    except Exception as e:
        print(f"❌ FTP خطا: {e}")
        return 0

def main():
    parser = argparse.ArgumentParser(description="Retry failed import files")
    parser.add_argument("--reset", action="store_true", help="Reset failed files for retry")
    parser.add_argument("--resource-type", default=None, help="Filter by resource type (requests/results/etc)")
    args = parser.parse_args()
    
    db = get_db()
    
    if not args.reset:
        # فقط نمایش
        list_failed(db, args.resource_type)
        print("\n💡 برای reset کردن و retry: python retry_failed_imports.py --reset")
        return
    
    print("🔄 Reset فایل‌های fail شده برای retry...\n")
    
    # تعیین resource types
    resource_types = [args.resource_type] if args.resource_type else ["requests", "results", "audit_logs"]
    
    # ۱. حذف رکوردهای DB
    print("== قدم ۱: Reset رکوردهای DB ==")
    reset_failed_in_db(db, args.resource_type)
    
    # ۲. برگردوندن فایل‌های .failed روی FTP
    print("\n== قدم ۲: Reset فایل‌های FTP ==")
    for rt in resource_types:
        print(f"\n→ Resource type: {rt}")
        reset_failed_on_ftp(db, rt)
    
    print("\n✅ کار تموم شد. Worker به زودی فایل‌ها رو دوباره پردازش می‌کنه.")
    db.close()

if __name__ == "__main__":
    main()
