"""Shared pytest fixtures for the backend test suite."""

import datetime
import os

import pytest
from app.database import Base, get_db
from app.main import app
from app.models.models import User
from app.utils.security import create_access_token, get_password_hash
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# By default every test runs on in-memory SQLite (fast, no services needed).
# Set TEST_DATABASE_URL to a PostgreSQL URL to run the same suite on PostgreSQL;
# CI does this so Postgres-only behaviour (Numeric, row locks, case-insensitive
# matching) is exercised too. Use a scratch database: the tables are created and
# dropped by the test run.
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "sqlite:///:memory:")
if TEST_DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        TEST_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
else:
    engine = create_engine(TEST_DATABASE_URL)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

import app.database as app_db
import app.main as app_main
from app.config import settings
from app.services.ai_engine import clear_reply_cache

# Tests must never reach a real model: no start-up warm-up call.
settings.OLLAMA_WARMUP = False


@pytest.fixture(autouse=True)
def _fresh_ai_reply_cache():
    """Identical prompts across tests must not be served from the reply cache."""
    clear_reply_cache()
    yield
    clear_reply_cache()


@pytest.fixture(autouse=True)
def _fresh_rate_limiters():
    """Throttle counters are process-wide; every test starts with a clean slate."""
    from app.utils.rate_limit import ALL_LIMITERS

    for limiter in ALL_LIMITERS:
        limiter.clear()
    yield
    for limiter in ALL_LIMITERS:
        limiter.clear()


app_db.engine = engine
app_main.engine = engine


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


def _wipe_committed_rows():
    """
    Tests call session.commit(), which really commits on PostgreSQL, so rows would
    leak into the next test. Empty every table between tests there. (SQLite keeps
    its single in-memory transaction, which the rollback above discards.)
    """
    if engine.dialect.name == "sqlite":
        return
    from sqlalchemy import text

    names = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))


@pytest.fixture
def db():
    connection = engine.connect()
    transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)

    yield session

    session.close()
    transaction.rollback()
    connection.close()
    _wipe_committed_rows()


@pytest.fixture
def client(db):
    def override_get_db():
        yield db

    # Start from the real dependencies: an override left behind by another module
    # (e.g. "every request is user 1") would silently switch authentication off.
    app.dependency_overrides.clear()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def student_user(db):
    user = db.query(User).filter(User.email == "student_fixt@test.com").first()
    if not user:
        user = User(
            full_name="Student Fixture",
            email="student_fixt@test.com",
            password_hash=get_password_hash("password123"),
            role="student",
            created_at=datetime.datetime.utcnow(),
            updated_at=datetime.datetime.utcnow(),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


@pytest.fixture
def student_token(student_user):
    return create_access_token(
        data={
            "sub": student_user.email,
            "role": student_user.role,
            "user_id": student_user.user_id,
        }
    )
