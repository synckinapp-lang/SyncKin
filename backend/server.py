"""SyncKin backend — private, verified neurodivergent community."""
from __future__ import annotations

import logging
import os
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from motor.motor_asyncio import AsyncIOMotorClient
from pwdlib import PasswordHash
from pydantic import BaseModel, EmailStr, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ.get("JWT_SECRET", "synckin-dev-secret-change-me")
JWT_ALG = "HS256"
TOKEN_TTL_HOURS = 24 * 30  # 30 days

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

pwd = PasswordHash.recommended()
bearer = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("synckin")

# ---------------------------------------------------------------------------
# Quiz definition (30 questions across 7 categories)
# ---------------------------------------------------------------------------
QUIZ_CATEGORIES = [
    "Social Communication",
    "Attention & Focus",
    "Sensory Processing",
    "Executive Function",
    "Patterns & Routines",
    "Emotional Regulation",
    "Learning & Processing",
]

QUIZ_QUESTIONS: list[dict] = [
    # Social Communication (5)
    {"id": "sc1", "category": "Social Communication", "text": "Small talk feels exhausting or confusing to me."},
    {"id": "sc2", "category": "Social Communication", "text": "I find it hard to tell when people are joking or being sarcastic."},
    {"id": "sc3", "category": "Social Communication", "text": "I prefer texting or written communication over phone calls."},
    {"id": "sc4", "category": "Social Communication", "text": "I rehearse conversations in my head before or after they happen."},
    {"id": "sc5", "category": "Social Communication", "text": "Group social settings drain my energy quickly."},
    # Attention & Focus (4)
    {"id": "af1", "category": "Attention & Focus", "text": "My mind jumps between thoughts even when I'm trying to focus."},
    {"id": "af2", "category": "Attention & Focus", "text": "I can hyperfocus on something I love for hours and lose track of time."},
    {"id": "af3", "category": "Attention & Focus", "text": "I get distracted by background noise or movement."},
    {"id": "af4", "category": "Attention & Focus", "text": "Starting a task is much harder for me than finishing one."},
    # Sensory Processing (5)
    {"id": "sp1", "category": "Sensory Processing", "text": "Certain fabrics, tags, or clothing textures bother me."},
    {"id": "sp2", "category": "Sensory Processing", "text": "Bright lights, loud sounds, or strong smells overwhelm me."},
    {"id": "sp3", "category": "Sensory Processing", "text": "I seek out specific textures, pressure, or movement to feel calm."},
    {"id": "sp4", "category": "Sensory Processing", "text": "Crowded or busy environments make me feel overstimulated."},
    {"id": "sp5", "category": "Sensory Processing", "text": "I notice small details others miss."},
    # Executive Function (4)
    {"id": "ef1", "category": "Executive Function", "text": "I struggle to start tasks even when I want to do them."},
    {"id": "ef2", "category": "Executive Function", "text": "I lose track of time easily."},
    {"id": "ef3", "category": "Executive Function", "text": "Switching between tasks feels difficult."},
    {"id": "ef4", "category": "Executive Function", "text": "I forget steps in multi-step instructions."},
    # Patterns & Routines (4)
    {"id": "pr1", "category": "Patterns & Routines", "text": "Unexpected changes to my plans throw me off significantly."},
    {"id": "pr2", "category": "Patterns & Routines", "text": "I have specific routines that feel important to follow."},
    {"id": "pr3", "category": "Patterns & Routines", "text": "I have deep, intense interests I can talk about for hours."},
    {"id": "pr4", "category": "Patterns & Routines", "text": "I notice patterns in things — numbers, words, behaviour."},
    # Emotional Regulation (4)
    {"id": "er1", "category": "Emotional Regulation", "text": "My emotions feel bigger or more intense than other people's."},
    {"id": "er2", "category": "Emotional Regulation", "text": "I have trouble identifying what I'm feeling in the moment."},
    {"id": "er3", "category": "Emotional Regulation", "text": "Rejection or criticism affects me deeply, even when it's small."},
    {"id": "er4", "category": "Emotional Regulation", "text": "I need time alone to recover after social or emotional events."},
    # Learning & Processing (4)
    {"id": "lp1", "category": "Learning & Processing", "text": "I learn best by doing or seeing rather than listening."},
    {"id": "lp2", "category": "Learning & Processing", "text": "I think in pictures, patterns, or systems."},
    {"id": "lp3", "category": "Learning & Processing", "text": "I need extra time to process verbal instructions."},
    {"id": "lp4", "category": "Learning & Processing", "text": "I'm great at some things and surprisingly struggle with others."},
]

QUALIFY_THRESHOLD_PERCENT = 35.0


def score_quiz(answers: dict[str, int]) -> dict:
    """Score a quiz response. answers: {question_id: 0..4}.
    Returns per-category percentages and a qualified flag (any category >= 35%)."""
    by_cat: dict[str, list[int]] = {c: [] for c in QUIZ_CATEGORIES}
    for q in QUIZ_QUESTIONS:
        v = answers.get(q["id"])
        if v is None:
            continue
        v = max(0, min(4, int(v)))
        by_cat[q["category"]].append(v)
    cats = {}
    qualified = False
    for cat, vals in by_cat.items():
        if not vals:
            cats[cat] = 0.0
            continue
        pct = round((sum(vals) / (len(vals) * 4)) * 100, 1)
        cats[cat] = pct
        if pct >= QUALIFY_THRESHOLD_PERCENT:
            qualified = True
    return {"categories": cats, "qualified": qualified, "threshold": QUALIFY_THRESHOLD_PERCENT}


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class QuizSubmit(BaseModel):
    answers: dict[str, int]


class WaitlistJoin(BaseModel):
    email: EmailStr
    quiz_scores: Optional[dict] = None


class SignupRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=60)
    username: str = Field(min_length=2, max_length=30)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    quiz_scores: dict
    bio: Optional[str] = ""


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class UserUpdate(BaseModel):
    display_name: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None
    paypal_url: Optional[str] = None
    fundraiser_enabled: Optional[bool] = None
    fundraiser_goal: Optional[float] = None
    fundraiser_raised: Optional[float] = None
    fundraiser_paypal_url: Optional[str] = None
    progress_enabled: Optional[bool] = None
    progress_percent: Optional[float] = None


class PostCreate(BaseModel):
    type: Literal["text", "image", "video"]
    caption: str = ""
    hashtags: list[str] = Field(default_factory=list)
    media_url: Optional[str] = None


class CommentCreate(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class GroupCreate(BaseModel):
    name: str = Field(min_length=2, max_length=50)
    description: str = ""
    rules: list[str] = Field(default_factory=list)


class GroupPostCreate(BaseModel):
    type: Literal["text", "image", "video"]
    title: str = ""
    body: str = ""
    media_url: Optional[str] = None


class StoreCreate(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    bio: str = ""
    banner_url: Optional[str] = None
    paypal_url: Optional[str] = None


class StoreUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    banner_url: Optional[str] = None
    paypal_url: Optional[str] = None


class ProductCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = ""
    price: float = Field(ge=0)
    photos: list[str] = Field(default_factory=list)


class ProductUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    photos: Optional[list[str]] = None


class EventCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = ""
    starts_at: str  # ISO datetime string
    format: Literal["in_person", "online"]
    location_address: Optional[str] = None
    location_url: Optional[str] = None
    cost_type: Literal["free", "paid"] = "free"
    cost_amount: float = 0
    paypal_url: Optional[str] = None
    cover_url: Optional[str] = None


class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    starts_at: Optional[str] = None
    format: Optional[Literal["in_person", "online"]] = None
    location_address: Optional[str] = None
    location_url: Optional[str] = None
    cost_type: Optional[Literal["free", "paid"]] = None
    cost_amount: Optional[float] = None
    paypal_url: Optional[str] = None
    cover_url: Optional[str] = None


# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------
def create_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(hours=TOKEN_TTL_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def public_user(doc: dict) -> dict:
    return {
        "id": doc["id"],
        "display_name": doc["display_name"],
        "username": doc["username"],
        "email": doc.get("email"),
        "bio": doc.get("bio", ""),
        "avatar_url": doc.get("avatar_url"),
        "paypal_url": doc.get("paypal_url"),
        "fundraiser_enabled": doc.get("fundraiser_enabled", False),
        "fundraiser_goal": doc.get("fundraiser_goal", 0),
        "fundraiser_raised": doc.get("fundraiser_raised", 0),
        "fundraiser_paypal_url": doc.get("fundraiser_paypal_url") or doc.get("paypal_url"),
        "progress_enabled": doc.get("progress_enabled", False),
        "progress_percent": doc.get("progress_percent", 0),
        "created_at": doc.get("created_at"),
    }


async def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer)) -> dict:
    if not creds:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        uid = payload.get("sub")
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    user = await db.users.find_one({"id": uid}, {"_id": 0})
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    return user


async def optional_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer)) -> Optional[dict]:
    if not creds:
        return None
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        return await db.users.find_one({"id": payload.get("sub")}, {"_id": 0})
    except jwt.PyJWTError:
        return None


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(title="SyncKin")
api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"app": "SyncKin", "status": "ok"}


# ----- Quiz -----
@api.get("/quiz/questions")
async def get_quiz():
    return {
        "categories": QUIZ_CATEGORIES,
        "questions": QUIZ_QUESTIONS,
        "options": [
            {"label": "Never", "value": 0},
            {"label": "Rarely", "value": 1},
            {"label": "Sometimes", "value": 2},
            {"label": "Often", "value": 3},
            {"label": "Always", "value": 4},
        ],
        "threshold_percent": QUALIFY_THRESHOLD_PERCENT,
    }


@api.post("/quiz/score")
async def post_quiz(payload: QuizSubmit):
    return score_quiz(payload.answers)


# ----- Auth -----
@api.post("/auth/waitlist")
async def waitlist(payload: WaitlistJoin):
    existing = await db.waitlist.find_one({"email": payload.email}, {"_id": 0})
    if existing:
        return {"ok": True, "already": True}
    await db.waitlist.insert_one({
        "id": str(uuid.uuid4()),
        "email": payload.email,
        "quiz_scores": payload.quiz_scores or {},
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"ok": True, "already": False}


@api.post("/auth/signup", response_model=TokenResponse)
async def signup(payload: SignupRequest):
    # Must qualify
    if not payload.quiz_scores.get("qualified"):
        raise HTTPException(403, "Quiz qualification required to sign up.")
    uname = payload.username.lower().lstrip("@")
    if not uname.replace("_", "").replace(".", "").isalnum():
        raise HTTPException(400, "Username can only contain letters, numbers, _ and .")
    if await db.users.find_one({"email": payload.email.lower()}, {"_id": 0}):
        raise HTTPException(400, "Email already registered.")
    if await db.users.find_one({"username": uname}, {"_id": 0}):
        raise HTTPException(400, "Username taken.")

    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "display_name": payload.display_name.strip(),
        "username": uname,
        "email": payload.email.lower(),
        "hashed_password": pwd.hash(payload.password),
        "bio": payload.bio or "",
        "avatar_url": None,
        "quiz_scores": payload.quiz_scores,
        "fundraiser_enabled": False,
        "fundraiser_goal": 0,
        "fundraiser_raised": 0,
        "fundraiser_paypal_url": None,
        "progress_enabled": False,
        "progress_percent": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    return TokenResponse(access_token=create_token(uid), user=public_user(doc))


@api.post("/auth/login", response_model=TokenResponse)
async def login(payload: LoginRequest):
    user = await db.users.find_one({"email": payload.email.lower()}, {"_id": 0})
    if not user or not pwd.verify(payload.password, user["hashed_password"]):
        raise HTTPException(401, "Incorrect email or password.")
    return TokenResponse(access_token=create_token(user["id"]), user=public_user(user))


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return public_user(user)


@api.put("/auth/me")
async def update_me(payload: UserUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if updates:
        await db.users.update_one({"id": user["id"]}, {"$set": updates})
    fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    return public_user(fresh)


# ----- Users / Profiles -----
@api.get("/users/{username}")
async def get_user(username: str, viewer: Optional[dict] = Depends(optional_user)):
    u = await db.users.find_one({"username": username.lower().lstrip("@")}, {"_id": 0})
    if not u:
        raise HTTPException(404, "User not found")
    data = public_user(u)
    if viewer:
        data["is_following"] = bool(await db.follows.find_one({"follower": viewer["id"], "followee": u["id"]}, {"_id": 0}))
        data["is_friend"] = bool(await db.friends.find_one(
            {"$or": [{"a": viewer["id"], "b": u["id"]}, {"a": u["id"], "b": viewer["id"]}], "status": "accepted"},
            {"_id": 0},
        ))
        data["is_self"] = viewer["id"] == u["id"]
    return data


@api.post("/users/{username}/follow")
async def toggle_follow(username: str, viewer: dict = Depends(get_current_user)):
    target = await db.users.find_one({"username": username.lower().lstrip("@")}, {"_id": 0})
    if not target:
        raise HTTPException(404, "User not found")
    if target["id"] == viewer["id"]:
        raise HTTPException(400, "Cannot follow yourself.")
    existing = await db.follows.find_one({"follower": viewer["id"], "followee": target["id"]}, {"_id": 0})
    if existing:
        await db.follows.delete_one({"follower": viewer["id"], "followee": target["id"]})
        return {"following": False}
    await db.follows.insert_one({"follower": viewer["id"], "followee": target["id"], "created_at": datetime.now(timezone.utc).isoformat()})
    return {"following": True}


@api.post("/users/{username}/friend")
async def toggle_friend(username: str, viewer: dict = Depends(get_current_user)):
    target = await db.users.find_one({"username": username.lower().lstrip("@")}, {"_id": 0})
    if not target:
        raise HTTPException(404, "User not found")
    if target["id"] == viewer["id"]:
        raise HTTPException(400, "Cannot friend yourself.")
    existing = await db.friends.find_one(
        {"$or": [{"a": viewer["id"], "b": target["id"]}, {"a": target["id"], "b": viewer["id"]}]},
        {"_id": 0},
    )
    if existing:
        await db.friends.delete_one({"$or": [{"a": viewer["id"], "b": target["id"]}, {"a": target["id"], "b": viewer["id"]}]})
        return {"friend": False}
    await db.friends.insert_one({
        "a": viewer["id"], "b": target["id"], "status": "accepted",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"friend": True}


# ----- Posts (For You feed) -----
async def hydrate_post(post: dict, viewer_id: Optional[str]) -> dict:
    author = await db.users.find_one({"id": post["user_id"]}, {"_id": 0})
    post["author"] = {
        "id": author["id"],
        "username": author["username"],
        "display_name": author["display_name"],
        "avatar_url": author.get("avatar_url"),
    } if author else None
    if viewer_id:
        post["liked"] = bool(await db.likes.find_one({"post_id": post["id"], "user_id": viewer_id}, {"_id": 0}))
        post["saved"] = bool(await db.saves.find_one({"post_id": post["id"], "user_id": viewer_id}, {"_id": 0}))
    else:
        post["liked"] = False
        post["saved"] = False
    return post


@api.post("/posts")
async def create_post(payload: PostCreate, user: dict = Depends(get_current_user)):
    post = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "type": payload.type,
        "caption": payload.caption,
        "hashtags": [h.lower().lstrip("#") for h in payload.hashtags if h.strip()],
        "media_url": payload.media_url,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.posts.insert_one(post)
    return await hydrate_post({k: v for k, v in post.items() if k != "_id"}, user["id"])


@api.get("/posts/feed")
async def feed(viewer: Optional[dict] = Depends(optional_user), limit: int = 30):
    cursor = db.posts.find({}, {"_id": 0}).sort("created_at", -1).limit(limit)
    posts = await cursor.to_list(length=limit)
    return [await hydrate_post(p, viewer["id"] if viewer else None) for p in posts]


@api.get("/posts/by/{username}")
async def posts_by_user(username: str, viewer: Optional[dict] = Depends(optional_user)):
    u = await db.users.find_one({"username": username.lower().lstrip("@")}, {"_id": 0})
    if not u:
        raise HTTPException(404, "User not found")
    cursor = db.posts.find({"user_id": u["id"]}, {"_id": 0}).sort("created_at", -1).limit(60)
    posts = await cursor.to_list(length=60)
    return [await hydrate_post(p, viewer["id"] if viewer else None) for p in posts]


@api.post("/posts/{post_id}/like")
async def toggle_like(post_id: str, user: dict = Depends(get_current_user)):
    existing = await db.likes.find_one({"post_id": post_id, "user_id": user["id"]}, {"_id": 0})
    if existing:
        await db.likes.delete_one({"post_id": post_id, "user_id": user["id"]})
        return {"liked": False}
    await db.likes.insert_one({"post_id": post_id, "user_id": user["id"], "created_at": datetime.now(timezone.utc).isoformat()})
    return {"liked": True}


@api.post("/posts/{post_id}/save")
async def toggle_save(post_id: str, user: dict = Depends(get_current_user)):
    existing = await db.saves.find_one({"post_id": post_id, "user_id": user["id"]}, {"_id": 0})
    if existing:
        await db.saves.delete_one({"post_id": post_id, "user_id": user["id"]})
        return {"saved": False}
    await db.saves.insert_one({"post_id": post_id, "user_id": user["id"], "created_at": datetime.now(timezone.utc).isoformat()})
    return {"saved": True}


@api.get("/posts/{post_id}/comments")
async def list_comments(post_id: str):
    cursor = db.comments.find({"post_id": post_id}, {"_id": 0}).sort("created_at", 1).limit(200)
    items = await cursor.to_list(length=200)
    for c in items:
        author = await db.users.find_one({"id": c["user_id"]}, {"_id": 0})
        c["author"] = {
            "username": author["username"],
            "display_name": author["display_name"],
            "avatar_url": author.get("avatar_url"),
        } if author else None
    return items


@api.post("/posts/{post_id}/comments")
async def add_comment(post_id: str, payload: CommentCreate, user: dict = Depends(get_current_user)):
    if not await db.posts.find_one({"id": post_id}, {"_id": 0}):
        raise HTTPException(404, "Post not found")
    c = {
        "id": str(uuid.uuid4()),
        "post_id": post_id,
        "user_id": user["id"],
        "text": payload.text,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.comments.insert_one(c)
    c["author"] = {
        "username": user["username"],
        "display_name": user["display_name"],
        "avatar_url": user.get("avatar_url"),
    }
    return {k: v for k, v in c.items() if k != "_id"}


# ----- Groups -----
@api.post("/groups")
async def create_group(payload: GroupCreate, user: dict = Depends(get_current_user)):
    name = payload.name.strip()
    if await db.groups.find_one({"name_lower": name.lower()}, {"_id": 0}):
        raise HTTPException(400, "Group name already exists.")
    g = {
        "id": str(uuid.uuid4()),
        "name": name,
        "name_lower": name.lower(),
        "description": payload.description,
        "rules": payload.rules,
        "creator_id": user["id"],
        "moderators": [user["id"]],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.groups.insert_one(g)
    await db.group_members.insert_one({"group_id": g["id"], "user_id": user["id"], "joined_at": datetime.now(timezone.utc).isoformat()})
    return {k: v for k, v in g.items() if k != "_id"}


@api.get("/groups")
async def list_groups(q: str = "", viewer: Optional[dict] = Depends(optional_user)):
    flt = {}
    if q:
        flt = {"name_lower": {"$regex": q.lower(), "$options": "i"}}
    cursor = db.groups.find(flt, {"_id": 0}).sort("created_at", -1).limit(100)
    groups = await cursor.to_list(length=100)
    if viewer:
        joined_ids = {m["group_id"] async for m in db.group_members.find({"user_id": viewer["id"]}, {"_id": 0})}
        for g in groups:
            g["joined"] = g["id"] in joined_ids
    return groups


@api.get("/groups/{group_id}")
async def get_group(group_id: str, viewer: Optional[dict] = Depends(optional_user)):
    g = await db.groups.find_one({"id": group_id}, {"_id": 0})
    if not g:
        raise HTTPException(404, "Group not found")
    if viewer:
        g["joined"] = bool(await db.group_members.find_one({"group_id": group_id, "user_id": viewer["id"]}, {"_id": 0}))
    return g


@api.post("/groups/{group_id}/join")
async def join_group(group_id: str, user: dict = Depends(get_current_user)):
    if not await db.groups.find_one({"id": group_id}, {"_id": 0}):
        raise HTTPException(404, "Group not found")
    existing = await db.group_members.find_one({"group_id": group_id, "user_id": user["id"]}, {"_id": 0})
    if existing:
        await db.group_members.delete_one({"group_id": group_id, "user_id": user["id"]})
        return {"joined": False}
    await db.group_members.insert_one({"group_id": group_id, "user_id": user["id"], "joined_at": datetime.now(timezone.utc).isoformat()})
    return {"joined": True}


@api.get("/groups/{group_id}/posts")
async def group_posts(group_id: str, viewer: Optional[dict] = Depends(optional_user)):
    cursor = db.group_posts.find({"group_id": group_id}, {"_id": 0}).sort("created_at", -1).limit(100)
    posts = await cursor.to_list(length=100)
    for p in posts:
        author = await db.users.find_one({"id": p["user_id"]}, {"_id": 0})
        p["author"] = {
            "username": author["username"],
            "display_name": author["display_name"],
            "avatar_url": author.get("avatar_url"),
        } if author else None
        if viewer:
            p["liked"] = bool(await db.likes.find_one({"post_id": p["id"], "user_id": viewer["id"]}, {"_id": 0}))
        else:
            p["liked"] = False
    return posts


@api.post("/groups/{group_id}/posts")
async def add_group_post(group_id: str, payload: GroupPostCreate, user: dict = Depends(get_current_user)):
    if not await db.groups.find_one({"id": group_id}, {"_id": 0}):
        raise HTTPException(404, "Group not found")
    p = {
        "id": str(uuid.uuid4()),
        "group_id": group_id,
        "user_id": user["id"],
        "type": payload.type,
        "title": payload.title,
        "body": payload.body,
        "media_url": payload.media_url,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.group_posts.insert_one(p)
    return {k: v for k, v in p.items() if k != "_id"}


# ----- Marketplace: stores + products -----
async def _store_with_owner(store: dict) -> dict:
    owner = await db.users.find_one({"id": store["owner_id"]}, {"_id": 0})
    store = {k: v for k, v in store.items() if k != "_id"}
    store["owner"] = {
        "id": owner["id"],
        "username": owner["username"],
        "display_name": owner["display_name"],
        "avatar_url": owner.get("avatar_url"),
    } if owner else None
    return store


@api.get("/stores")
async def list_stores(q: str = ""):
    flt = {}
    if q:
        flt = {"name_lower": {"$regex": q.lower(), "$options": "i"}}
    cursor = db.stores.find(flt, {"_id": 0}).sort("created_at", -1).limit(100)
    stores = await cursor.to_list(length=100)
    out = []
    for s in stores:
        s = await _store_with_owner(s)
        s["product_count"] = await db.products.count_documents({"store_id": s["id"]})
        out.append(s)
    return out


@api.get("/stores/mine")
async def my_store(user: dict = Depends(get_current_user)):
    s = await db.stores.find_one({"owner_id": user["id"]}, {"_id": 0})
    return await _store_with_owner(s) if s else None


@api.get("/stores/by-user/{username}")
async def store_by_user(username: str):
    u = await db.users.find_one({"username": username.lower().lstrip("@")}, {"_id": 0})
    if not u:
        raise HTTPException(404, "User not found")
    s = await db.stores.find_one({"owner_id": u["id"]}, {"_id": 0})
    if not s:
        return None
    return await _store_with_owner(s)


@api.get("/stores/{store_id}")
async def get_store(store_id: str):
    s = await db.stores.find_one({"id": store_id}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Store not found")
    return await _store_with_owner(s)


@api.post("/stores")
async def create_store(payload: StoreCreate, user: dict = Depends(get_current_user)):
    if await db.stores.find_one({"owner_id": user["id"]}, {"_id": 0}):
        raise HTTPException(400, "You already have a store. Edit it instead.")
    sid = str(uuid.uuid4())
    doc = {
        "id": sid,
        "owner_id": user["id"],
        "name": payload.name.strip(),
        "name_lower": payload.name.strip().lower(),
        "bio": payload.bio,
        "banner_url": payload.banner_url,
        "paypal_url": payload.paypal_url,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.stores.insert_one(doc)
    return await _store_with_owner(doc)


@api.put("/stores/{store_id}")
async def update_store(store_id: str, payload: StoreUpdate, user: dict = Depends(get_current_user)):
    s = await db.stores.find_one({"id": store_id}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Store not found")
    if s["owner_id"] != user["id"]:
        raise HTTPException(403, "Not your store.")
    updates = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if "name" in updates:
        updates["name_lower"] = updates["name"].strip().lower()
        updates["name"] = updates["name"].strip()
    if updates:
        await db.stores.update_one({"id": store_id}, {"$set": updates})
    fresh = await db.stores.find_one({"id": store_id}, {"_id": 0})
    return await _store_with_owner(fresh)


@api.get("/stores/{store_id}/products")
async def list_products(store_id: str):
    cursor = db.products.find({"store_id": store_id}, {"_id": 0}).sort("created_at", -1).limit(200)
    return await cursor.to_list(length=200)


@api.post("/stores/{store_id}/products")
async def add_product(store_id: str, payload: ProductCreate, user: dict = Depends(get_current_user)):
    s = await db.stores.find_one({"id": store_id}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Store not found")
    if s["owner_id"] != user["id"]:
        raise HTTPException(403, "Not your store.")
    p = {
        "id": str(uuid.uuid4()),
        "store_id": store_id,
        "owner_id": user["id"],
        "title": payload.title.strip(),
        "description": payload.description,
        "price": float(payload.price),
        "photos": payload.photos,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.products.insert_one(p)
    return {k: v for k, v in p.items() if k != "_id"}


@api.get("/products/{product_id}")
async def get_product(product_id: str):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    store = await db.stores.find_one({"id": p["store_id"]}, {"_id": 0})
    p["store"] = await _store_with_owner(store) if store else None
    return p


@api.put("/products/{product_id}")
async def update_product(product_id: str, payload: ProductUpdate, user: dict = Depends(get_current_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    if p["owner_id"] != user["id"]:
        raise HTTPException(403, "Not your product.")
    updates = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if updates:
        await db.products.update_one({"id": product_id}, {"$set": updates})
    return await db.products.find_one({"id": product_id}, {"_id": 0})


@api.delete("/products/{product_id}")
async def delete_product(product_id: str, user: dict = Depends(get_current_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    if p["owner_id"] != user["id"]:
        raise HTTPException(403, "Not your product.")
    await db.products.delete_one({"id": product_id})
    return {"deleted": True}


# ----- Events -----
async def _event_with_host(event: dict, viewer_id: Optional[str] = None) -> dict:
    host = await db.users.find_one({"id": event["host_id"]}, {"_id": 0})
    event = {k: v for k, v in event.items() if k != "_id"}
    event["host"] = {
        "id": host["id"],
        "username": host["username"],
        "display_name": host["display_name"],
        "avatar_url": host.get("avatar_url"),
    } if host else None
    event["rsvped"] = bool(
        viewer_id and await db.event_rsvps.find_one({"event_id": event["id"], "user_id": viewer_id}, {"_id": 0})
    )
    return event


@api.get("/events")
async def list_events(
    when: Literal["upcoming", "past", "all"] = "upcoming",
    fmt: Optional[Literal["in_person", "online"]] = None,
    cost: Optional[Literal["free", "paid"]] = None,
    viewer: Optional[dict] = Depends(optional_user),
):
    now_iso = datetime.now(timezone.utc).isoformat()
    flt: dict = {}
    if when == "upcoming":
        flt["starts_at"] = {"$gte": now_iso}
    elif when == "past":
        flt["starts_at"] = {"$lt": now_iso}
    if fmt:
        flt["format"] = fmt
    if cost:
        flt["cost_type"] = cost
    sort_dir = 1 if when != "past" else -1
    cursor = db.events.find(flt, {"_id": 0}).sort("starts_at", sort_dir).limit(100)
    items = await cursor.to_list(length=100)
    return [await _event_with_host(e, viewer["id"] if viewer else None) for e in items]


@api.get("/events/by/{username}")
async def events_by_user(username: str, viewer: Optional[dict] = Depends(optional_user)):
    u = await db.users.find_one({"username": username.lower().lstrip("@")}, {"_id": 0})
    if not u:
        raise HTTPException(404, "User not found")
    cursor = db.events.find({"host_id": u["id"]}, {"_id": 0}).sort("starts_at", -1).limit(60)
    items = await cursor.to_list(length=60)
    return [await _event_with_host(e, viewer["id"] if viewer else None) for e in items]


@api.get("/events/{event_id}")
async def get_event(event_id: str, viewer: Optional[dict] = Depends(optional_user)):
    e = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not e:
        raise HTTPException(404, "Event not found")
    return await _event_with_host(e, viewer["id"] if viewer else None)


@api.post("/events")
async def create_event(payload: EventCreate, user: dict = Depends(get_current_user)):
    if payload.format == "in_person" and not (payload.location_address or "").strip():
        raise HTTPException(400, "Please add a location address for in-person events.")
    if payload.format == "online" and not (payload.location_url or "").strip():
        raise HTTPException(400, "Please add a meeting link for online events.")
    if payload.cost_type == "paid":
        if payload.cost_amount <= 0:
            raise HTTPException(400, "Set a price greater than 0 for paid events.")
        if not (payload.paypal_url or user.get("paypal_url") or "").strip():
            raise HTTPException(400, "Paid events need a PayPal link.")
    doc = {
        "id": str(uuid.uuid4()),
        "host_id": user["id"],
        "title": payload.title.strip(),
        "description": payload.description,
        "starts_at": payload.starts_at,
        "format": payload.format,
        "location_address": payload.location_address,
        "location_url": payload.location_url,
        "cost_type": payload.cost_type,
        "cost_amount": float(payload.cost_amount or 0),
        "paypal_url": payload.paypal_url or (user.get("paypal_url") if payload.cost_type == "paid" else None),
        "cover_url": payload.cover_url,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.events.insert_one(doc)
    return await _event_with_host(doc, user["id"])


@api.put("/events/{event_id}")
async def update_event(event_id: str, payload: EventUpdate, user: dict = Depends(get_current_user)):
    e = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not e:
        raise HTTPException(404, "Event not found")
    if e["host_id"] != user["id"]:
        raise HTTPException(403, "Only the host can edit this event.")
    updates = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if updates:
        await db.events.update_one({"id": event_id}, {"$set": updates})
    fresh = await db.events.find_one({"id": event_id}, {"_id": 0})
    return await _event_with_host(fresh, user["id"])


@api.delete("/events/{event_id}")
async def delete_event(event_id: str, user: dict = Depends(get_current_user)):
    e = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not e:
        raise HTTPException(404, "Event not found")
    if e["host_id"] != user["id"]:
        raise HTTPException(403, "Only the host can delete this event.")
    await db.events.delete_one({"id": event_id})
    await db.event_rsvps.delete_many({"event_id": event_id})
    return {"deleted": True}


@api.post("/events/{event_id}/rsvp")
async def toggle_rsvp(event_id: str, user: dict = Depends(get_current_user)):
    e = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not e:
        raise HTTPException(404, "Event not found")
    existing = await db.event_rsvps.find_one({"event_id": event_id, "user_id": user["id"]}, {"_id": 0})
    if existing:
        await db.event_rsvps.delete_one({"event_id": event_id, "user_id": user["id"]})
        return {"rsvped": False}
    await db.event_rsvps.insert_one({
        "event_id": event_id,
        "user_id": user["id"],
        "status": "going",
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return {"rsvped": True}


@api.get("/events/{event_id}/rsvps")
async def list_rsvps(event_id: str):
    cursor = db.event_rsvps.find({"event_id": event_id}, {"_id": 0}).sort("created_at", 1).limit(500)
    rsvps = await cursor.to_list(length=500)
    out = []
    for r in rsvps:
        u = await db.users.find_one({"id": r["user_id"]}, {"_id": 0})
        if u:
            out.append({
                "username": u["username"],
                "display_name": u["display_name"],
                "avatar_url": u.get("avatar_url"),
            })
    return out


# ---------------------------------------------------------------------------
# Seed
# ---------------------------------------------------------------------------
SEED_AVATARS = [
    "https://images.unsplash.com/photo-1521146764736-56c929d59c83?w=400&q=80",
    "https://images.unsplash.com/photo-1607503873903-c5e95f80d7b9?w=400&q=80",
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&q=80",
    "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80",
]

SEED_POST_IMAGES = [
    "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1080&q=80",
    "https://images.unsplash.com/photo-1499914485622-a88fac536970?w=1080&q=80",
    "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=1080&q=80",
    "https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=1080&q=80",
    "https://images.unsplash.com/photo-1526045431048-f857369baa09?w=1080&q=80",
    "https://images.unsplash.com/photo-1518562180175-34a163b1a9a6?w=1080&q=80",
]


async def seed_database():
    if await db.users.find_one({"username": "maya"}, {"_id": 0}):
        return
    logger.info("Seeding SyncKin demo data…")
    users_data = [
        {"display_name": "Maya Chen", "username": "maya", "email": "maya@synckin.app", "bio": "Pattern-noticer. Quiet observer. Tea connoisseur.", "avatar_url": SEED_AVATARS[0]},
        {"display_name": "Jordan Reyes", "username": "jordan", "email": "jordan@synckin.app", "bio": "ADHD brain, hyperfocus mode 24/7. Building things.", "avatar_url": SEED_AVATARS[1]},
        {"display_name": "Sam Patel", "username": "sam", "email": "sam@synckin.app", "bio": "Sensory-seeker. Lover of soft textures and loud music.", "avatar_url": SEED_AVATARS[2]},
        {"display_name": "Aria Nakamura", "username": "aria", "email": "aria@synckin.app", "bio": "Autistic + AuDHD. Writing about late-diagnosed life.", "avatar_url": SEED_AVATARS[3]},
    ]
    user_ids = []
    for u in users_data:
        uid = str(uuid.uuid4())
        user_ids.append(uid)
        await db.users.insert_one({
            "id": uid,
            **u,
            "hashed_password": pwd.hash("password123"),
            "quiz_scores": {"qualified": True, "categories": {}, "threshold": 35},
            "fundraiser_enabled": u["username"] == "aria",
            "fundraiser_goal": 2000 if u["username"] == "aria" else 0,
            "fundraiser_raised": 740 if u["username"] == "aria" else 0,
            "fundraiser_paypal_url": "https://paypal.me/aria" if u["username"] == "aria" else None,
            "progress_enabled": u["username"] == "jordan",
            "progress_percent": 62 if u["username"] == "jordan" else 0,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    # Posts
    seed_posts = [
        (0, "image", "Morning quiet time before the world wakes up ☕", ["calm", "neurodivergent", "morning"], SEED_POST_IMAGES[0]),
        (1, "text", "Hyperfocused on a side project for 6 hours and forgot to eat. Anyone else?", ["adhd", "hyperfocus"], None),
        (2, "image", "Found this texture today. Could not stop touching it.", ["sensory", "stimming"], SEED_POST_IMAGES[1]),
        (3, "text", "Late diagnosis at 32. My whole life finally makes sense.", ["latediagnosed", "autistic"], None),
        (0, "image", "Pattern-noticing in nature today.", ["patterns", "nature"], SEED_POST_IMAGES[2]),
        (1, "image", "My desk setup that helps me focus.", ["adhd", "workspace"], SEED_POST_IMAGES[3]),
        (2, "image", "Stim toys haul!", ["stimming", "sensory"], SEED_POST_IMAGES[4]),
        (3, "image", "Solo cafe day. Recharging.", ["solitude", "recharge"], SEED_POST_IMAGES[5]),
    ]
    for idx, ptype, caption, tags, media in seed_posts:
        await db.posts.insert_one({
            "id": str(uuid.uuid4()),
            "user_id": user_ids[idx],
            "type": ptype,
            "caption": caption,
            "hashtags": tags,
            "media_url": media,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    # Groups
    groups_data = [
        {"name": "Late-Diagnosed Adults", "description": "A space for those who found out later in life. Welcome home.", "rules": ["Be kind to your past self.", "No medical advice.", "Confidentiality matters."]},
        {"name": "AuDHD Energy", "description": "Where autism and ADHD overlap and sparks fly.", "rules": ["Share experiences, not diagnoses.", "Tag content warnings."]},
        {"name": "Sensory Survivors", "description": "Tips, gear, and rants about sensory overload.", "rules": ["Be specific about triggers.", "Affiliate links allowed only in marketplace."]},
        {"name": "Creative Brains", "description": "Artists, writers, makers — share your work.", "rules": ["Credit collaborators.", "Constructive feedback only."]},
        {"name": "Quiet Hours", "description": "Low-energy hangouts. No pressure to respond.", "rules": ["No urgency tags.", "Lurking encouraged."]},
    ]
    for i, g in enumerate(groups_data):
        gid = str(uuid.uuid4())
        await db.groups.insert_one({
            "id": gid,
            "name": g["name"],
            "name_lower": g["name"].lower(),
            "description": g["description"],
            "rules": g["rules"],
            "creator_id": user_ids[i % len(user_ids)],
            "moderators": [user_ids[i % len(user_ids)]],
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        for uid in user_ids:
            await db.group_members.insert_one({"group_id": gid, "user_id": uid, "joined_at": datetime.now(timezone.utc).isoformat()})

    # Stores + products (marketplace seed)
    stores_data = [
        {
            "owner_username": "aria",
            "name": "Aria's Words",
            "bio": "Hand-stitched zines and prints about late-diagnosed life.",
            "banner_url": "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=1200&q=80",
            "paypal_url": "https://paypal.me/aria",
            "products": [
                {"title": "Late Diagnosis Zine — Vol. 1", "description": "32-page hand-stitched zine. Essays on finding out at 32.", "price": 14.0,
                 "photos": ["https://images.unsplash.com/photo-1519682337058-a94d519337bc?w=900&q=80"]},
                {"title": "Pattern Print — Set of 3", "description": "A3 risograph prints in chartreuse and rust.", "price": 28.0,
                 "photos": ["https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=900&q=80"]},
            ],
        },
        {
            "owner_username": "sam",
            "name": "Sam's Sensory Lab",
            "bio": "Stim gear, weighted things, and tactile treasures.",
            "banner_url": "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1200&q=80",
            "paypal_url": "https://paypal.me/sam",
            "products": [
                {"title": "Marble Fidget — Bronze", "description": "Cool to the touch, palm-sized.", "price": 22.0,
                 "photos": ["https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=900&q=80"]},
                {"title": "Weighted Eye Pillow", "description": "Lavender + flax. 1.2 lb.", "price": 18.0,
                 "photos": ["https://images.unsplash.com/photo-1583947582886-f40ec3522a4f?w=900&q=80"]},
                {"title": "Textured Worry Stone", "description": "River-tumbled, smooth on one side, ridged on the other.", "price": 9.0,
                 "photos": ["https://images.unsplash.com/photo-1519183071298-a2962feb14f4?w=900&q=80"]},
            ],
        },
        {
            "owner_username": "jordan",
            "name": "Jordan Builds",
            "bio": "Side-project software, dev kits, and the occasional sticker pack.",
            "banner_url": "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1200&q=80",
            "paypal_url": "https://paypal.me/jordan",
            "products": [
                {"title": "ADHD Focus Timer (PDF + Notion)", "description": "A 25/5 timer template + companion ritual deck.", "price": 7.0,
                 "photos": ["https://images.unsplash.com/photo-1495364141860-b0d03eccd065?w=900&q=80"]},
                {"title": "Hyperfocus Sticker Pack", "description": "Vinyl, weatherproof, 6 pieces.", "price": 12.0,
                 "photos": ["https://images.unsplash.com/photo-1611162616305-c69b3fa7fbe0?w=900&q=80"]},
            ],
        },
    ]
    uname_to_id = {u["username"]: uid for u, uid in zip(users_data, user_ids)}
    for sd in stores_data:
        sid = str(uuid.uuid4())
        await db.stores.insert_one({
            "id": sid,
            "owner_id": uname_to_id[sd["owner_username"]],
            "name": sd["name"],
            "name_lower": sd["name"].lower(),
            "bio": sd["bio"],
            "banner_url": sd["banner_url"],
            "paypal_url": sd["paypal_url"],
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        for prod in sd["products"]:
            await db.products.insert_one({
                "id": str(uuid.uuid4()),
                "store_id": sid,
                "owner_id": uname_to_id[sd["owner_username"]],
                "title": prod["title"],
                "description": prod["description"],
                "price": prod["price"],
                "photos": prod["photos"],
                "created_at": datetime.now(timezone.utc).isoformat(),
            })

    # Events seed
    events_data = [
        {"host": "aria", "title": "Late-Diagnosis Reading Circle", "description": "Bring a passage that moved you. We'll read aloud, share, and have tea. Camera-optional.", "days": 3, "fmt": "online", "url": "https://meet.example.com/late-dx", "cost_type": "free"},
        {"host": "sam", "title": "Sensory Sunday Brunch", "description": "Low-light cafe. Quiet music. We'll keep the table small.", "days": 6, "fmt": "in_person", "addr": "Three Elms Cafe, Brooklyn, NY", "cost_type": "paid", "amount": 12, "paypal": "https://paypal.me/sam"},
        {"host": "jordan", "title": "Hyperfocus Co-working", "description": "3-hour virtual co-working sprint with a 25/5 timer. Cameras off welcome.", "days": 1, "fmt": "online", "url": "https://meet.example.com/coworking", "cost_type": "free"},
        {"host": "maya", "title": "Pattern Walks in the Park", "description": "Slow walk noticing patterns in nature. We barely talk. It's perfect.", "days": 9, "fmt": "in_person", "addr": "Prospect Park, Grand Army entrance", "cost_type": "free"},
        {"host": "aria", "title": "Zine-Making Workshop", "description": "Hand-stitched 8-page zines. Materials provided. Cap: 8 people.", "days": 14, "fmt": "in_person", "addr": "Tilden Library, Community Room A", "cost_type": "paid", "amount": 25, "paypal": "https://paypal.me/aria"},
    ]
    event_covers = [
        "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=1200&q=80",
        "https://images.unsplash.com/photo-1559329007-40df8a9345d8?w=1200&q=80",
        "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200&q=80",
        "https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&q=80",
        "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=1200&q=80",
    ]
    now = datetime.now(timezone.utc)
    for i, e in enumerate(events_data):
        starts = (now + timedelta(days=e["days"], hours=18)).replace(microsecond=0)
        await db.events.insert_one({
            "id": str(uuid.uuid4()),
            "host_id": uname_to_id[e["host"]],
            "title": e["title"],
            "description": e["description"],
            "starts_at": starts.isoformat(),
            "format": e["fmt"],
            "location_address": e.get("addr"),
            "location_url": e.get("url"),
            "cost_type": e["cost_type"],
            "cost_amount": e.get("amount", 0),
            "paypal_url": e.get("paypal"),
            "cover_url": event_covers[i % len(event_covers)],
            "created_at": now.isoformat(),
        })

    logger.info("Seed complete.")


# ---------------------------------------------------------------------------
# Mount + middleware
# ---------------------------------------------------------------------------
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("username", unique=True)
    await db.users.create_index("email", unique=True)
    await db.groups.create_index("name_lower", unique=True)
    await db.stores.create_index("owner_id", unique=True)
    await seed_database()


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
