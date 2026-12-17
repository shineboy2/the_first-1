import sys
sys.path.append('/app/api')
import asyncio
from core.database import async_session
from models.request import Request
from sqlalchemy import select

async def main():
    async with async_session() as session:
        result = await session.execute(select(Request))
        reqs = result.scalars().all()
        print('Requests in Request Network DB:')
        for r in reqs:
            print(f'ID: {r.id}, type: {r.request_type_name}, status: {r.status}')

asyncio.run(main())
