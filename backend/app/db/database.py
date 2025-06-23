import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv
from sqlalchemy.ext.declarative import declarative_base
import os
from pathlib import Path
from app.db.base import Base  # or wherever your Base is declared
from app.models import user  # and any other models

# Ensure .env is loaded

env_path = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(dotenv_path=env_path)
DATABASE_URL = os.getenv("DATABASE_URL")

engine = create_engine(DATABASE_URL, echo=True, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine) 

# ✅ This is the function FastAPI depends on
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

