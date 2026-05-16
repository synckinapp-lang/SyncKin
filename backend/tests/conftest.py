"""Shared pytest fixtures for SyncKin backend tests."""
import os
import uuid
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

# Load frontend .env to get the public backend URL
load_dotenv(Path(__file__).resolve().parents[2] / "frontend" / ".env")

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def base_url():
    return BASE_URL


@pytest.fixture(scope="session")
def api_url():
    return API


@pytest.fixture
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def maya_token():
    r = requests.post(f"{API}/auth/login",
                      json={"email": "maya@synckin.app", "password": "password123"},
                      timeout=20)
    assert r.status_code == 200, f"Maya login failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def maya_user(maya_token):
    r = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {maya_token}"}, timeout=20)
    assert r.status_code == 200
    return r.json()


@pytest.fixture(scope="session")
def jordan_token():
    r = requests.post(f"{API}/auth/login",
                      json={"email": "jordan@synckin.app", "password": "password123"},
                      timeout=20)
    assert r.status_code == 200
    return r.json()["access_token"]


def auth_h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def maya_headers(maya_token):
    return auth_h(maya_token)


@pytest.fixture
def jordan_headers(jordan_token):
    return auth_h(jordan_token)


@pytest.fixture(scope="session")
def all_always_answers():
    # Will be filled from /quiz/questions
    r = requests.get(f"{API}/quiz/questions", timeout=20)
    assert r.status_code == 200
    qs = r.json()["questions"]
    return {q["id"]: 4 for q in qs}


@pytest.fixture(scope="session")
def all_never_answers():
    r = requests.get(f"{API}/quiz/questions", timeout=20)
    assert r.status_code == 200
    qs = r.json()["questions"]
    return {q["id"]: 0 for q in qs}


@pytest.fixture
def unique_suffix():
    return uuid.uuid4().hex[:8]
