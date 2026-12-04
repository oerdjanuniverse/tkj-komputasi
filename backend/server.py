import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from models.auth import MessageResponse
from routers import admin, auth, chat, learning, teacher


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
from lib.db import client, db, ensure_indexes
from seed import seed_data


# Startup runs before the yield, shutdown after it. Add your own setup/teardown here.
@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.index_task = asyncio.create_task(ensure_indexes())  # background: a big index build must not block boot
    try:
        await seed_data()  # insert-only: guarantees a fresh (production) database has the Super Admin, classes and materials
    except Exception:
        logging.getLogger(__name__).exception("Seed gagal dijalankan")
    yield
    app.state.index_task.cancel()  # stop a build still running before its client closes
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()


# Create the main app without a prefix
app = FastAPI(lifespan=lifespan)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


class RootResponse(MessageResponse):
    pass


@api_router.get("/")
async def root() -> RootResponse:
    return RootResponse(message="KKA TKJ API siap digunakan")


api_router.include_router(auth.router)
api_router.include_router(learning.router)
api_router.include_router(teacher.router)
api_router.include_router(admin.router)
api_router.include_router(chat.router)

cors_origins = [o.strip() for o in os.environ.get('CORS_ORIGINS', '').split(',') if o.strip() and o.strip() != '*']
app.add_middleware(
    CORSMiddleware,
    # Explicit allowlist only; the app itself is same-origin through the /api proxy.
    allow_credentials=bool(cors_origins),
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Include the router last so every endpoint stays under /api.
app.include_router(api_router)
