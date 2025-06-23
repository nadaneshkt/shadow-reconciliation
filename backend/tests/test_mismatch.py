
from fastapi.testclient import TestClient
from app.main import app
from app.models.user import User
from app.models.mismatch import Mismatch
from app.db.database import SessionLocal
from uuid import uuid4

client = TestClient(app)

def test_resolve_mismatch():
    db = SessionLocal()
    # Create test user
    user = User(id=uuid4(), email="test@example.com", hashed_password="fakehash", full_name="Test User", role="analyst")
    db.add(user)
    db.commit()
    db.refresh(user)
    # Create test mismatch
    mismatch = Mismatch(id=uuid4(), resolved=False)
    db.add(mismatch)
    db.commit()
    db.refresh(mismatch)
    # Simulate login (mock auth, or set user in dependency override if needed)
    # For demo, assume user is authenticated and can resolve
    response = client.post(f"/api/mismatches/{mismatch.id}/resolve", json={"resolution_notes": "Test resolution."})
    assert response.status_code == 200
    data = response.json()
    assert data["resolved"] is True
    assert data["resolution_notes"] == "Test resolution."
    assert data["resolved_by"] == str(user.id)
    assert data["resolved_at"] is not None
    db.close() 