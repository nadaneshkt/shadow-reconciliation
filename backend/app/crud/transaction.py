from typing import List
from sqlalchemy.orm import Session
from app.models.transaction import Transaction
from app.schemas.transaction import TransactionCreate
from typing import List, Optional
from datetime import date
from uuid import UUID

# Create a single transaction
def create_transaction(db: Session, transaction: TransactionCreate, user_id: UUID) -> Transaction:
    db_transaction = Transaction(**transaction.model_dump(), user_id=user_id)
    db.add(db_transaction)
    db.commit()
    db.refresh(db_transaction)
    return db_transaction

# Create multiple transactions in bulk
def create_transactions_bulk(db: Session, transactions: List[TransactionCreate], user_id: UUID) -> List[Transaction]:
    db_transactions = [Transaction(**t.model_dump(), user_id=user_id) for t in transactions]

    # Option 1: Use add_all() for ORM support (recommended if you want to return ORM objects)
    db.add_all(db_transactions)
    db.commit()
    for txn in db_transactions:
        db.refresh(txn)
    return db_transactions

    # --- Option 2 (original): Use bulk_save_objects() (faster but no ORM refresh) ---
    # db.bulk_save_objects(db_transactions)
    # db.commit()
    # return db_transactions

def get_transactions_filtered(
    db: Session,
    user_id: UUID,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    type: Optional[str] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None
) -> List[Transaction]:
    query = db.query(Transaction).filter(Transaction.user_id == user_id)
    if start_date:
        query = query.filter(Transaction.date >= start_date)
    if end_date:
        query = query.filter(Transaction.date <= end_date)
    if type:
        query = query.filter(Transaction.type.ilike(type))
    if min_amount is not None:
        query = query.filter(Transaction.amount >= min_amount)
    if max_amount is not None:
        query = query.filter(Transaction.amount <= max_amount)
    return query.order_by(Transaction.date.desc()).all()

def get_transactions_by_ids(db: Session, ids: List[UUID], user_id: UUID) -> List[Transaction]:
    if not ids:
        return []
    return db.query(Transaction).filter(Transaction.user_id == user_id, Transaction.id.in_(ids)).all()

# For now, treat 'source' as a value in the 'description' or 'reference' field (adjust as needed)
def get_transactions_by_source(db: Session, source: str, user_id: UUID) -> List[Transaction]:
    return db.query(Transaction).filter(
        Transaction.user_id == user_id,
        Transaction.source == source
    ).all()

def get_transactions_by_user_and_source(db: Session, user_id: UUID, source: str) -> List[Transaction]:
    return (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id, Transaction.source == source)
        .order_by(Transaction.date)
        .all()
    )

def delete_all_transactions_for_user(db: Session, user_id: UUID) -> int:
    deleted = db.query(Transaction).filter(Transaction.user_id == user_id).delete()
    db.commit()
    return deleted