import os
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os
from app.api.routes import health
from app.api.routes import auth
from app.api.routes import me
from app.db.database import Base, engine
from app.models.user import User
from app.api.routes import health, me, transactions, reviews, settings, export, reconciliation
from app.api.routes import mismatch
from app.api.routes import mismatches
from app.api.routes import mismatch_review
from app.api.routes import smart_match
from app.api.routes import annotation 
from app.api.routes import comments
from app.api.routes import audit
from app.api.routes import mapping_templates


load_dotenv()  # Load environment variables from .env

app = FastAPI()


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    
    # Ensure JSON responses have proper content type
    if "application/json" in response.headers.get("content-type", ""):
        response.headers["Content-Type"] = "application/json; charset=utf-8"
    
    return response

# Include your health route
app.include_router(health.router, prefix="")
app.include_router(auth.router)
app.include_router(me.router)
app.include_router(transactions.router)
app.include_router(reviews.router)
app.include_router(settings.router)
app.include_router(export.router)
app.include_router(reconciliation.router)
app.include_router(mismatch.router)
app.include_router(mismatches.router)
app.include_router(mismatch_review.router)
app.include_router(smart_match.router)
app.include_router(annotation.router)
app.include_router(comments.router)
app.include_router(audit.router)
app.include_router(mapping_templates.router)

@app.get("/")
def read_root():
    return {"message": "Shadow Reconciliations API"}


# Comment out create_all since we're using Alembic for migrations
# Base.metadata.create_all(bind=engine)
