import asyncio, sys, time
from pathlib import Path

root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
sys.path.insert(0, str(root / "backend"))

import httpx
from app.main import app

async def main():
    print("Testing ASGITransport...", flush=True)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        print("Sending GET /api/health...", flush=True)
        t0 = time.time()
        r = await client.get("/api/health")
        print(f"Status: {r.status_code}, body: {r.text}, took: {time.time()-t0:.2f}s", flush=True)

if __name__ == "__main__":
    asyncio.run(main())
