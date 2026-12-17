import asyncio
import asyncpg
from passlib.context import CryptContext
import sys
import os

# Add the api directory to sys.path so we can import core.config
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def reset_password():
    conn = await asyncpg.connect(
        user=settings.RESPONSE_DB_USER,
        password=settings.RESPONSE_DB_PASSWORD,
        database=settings.RESPONSE_DB_NAME,
        host=settings.RESPONSE_DB_HOST,
        port=settings.RESPONSE_DB_PORT
    )
    
    try:
        import getpass
        print("--- Reset Admin Password ---")
        new_password = getpass.getpass("Enter new admin password: ")
        confirm_password = getpass.getpass("Confirm new password: ")
        
        if not new_password:
            print("Password cannot be empty!")
            return
            
        if new_password != confirm_password:
            print("Passwords do not match!")
            return
            
        new_password_hash = pwd_context.hash(new_password)
        
        result = await conn.execute(
            "UPDATE users SET hashed_password = $1 WHERE username = 'admin'",
            new_password_hash
        )
        
        print(f"Password reset for admin user: {result}")
        
        user = await conn.fetchrow(
            "SELECT username, email, is_active, profile_type FROM users WHERE username = 'admin'"
        )
        
        if user:
            print(f"\nAdmin user details:")
            print(f"  Username: {user['username']}")
            print(f"  Email: {user['email']}")
            print(f"  Is active: {user['is_active']}")
            print(f"  Profile type: {user['profile_type']}")
        else:
            print("\nAdmin user not found!")
        
    finally:
        await conn.close()

if __name__ == "__main__":
    asyncio.run(reset_password())
