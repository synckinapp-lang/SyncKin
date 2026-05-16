"""Full backend API test suite for SyncKin."""
import requests
import pytest

# ---------------- Health ----------------
class TestHealth:
    def test_root_ok(self, api_url):
        r = requests.get(f"{api_url}/", timeout=15)
        assert r.status_code == 200
        body = r.json()
        assert body.get("status") == "ok"
        assert body.get("app") == "SyncKin"


# ---------------- Quiz ----------------
class TestQuiz:
    def test_questions_shape(self, api_url):
        r = requests.get(f"{api_url}/quiz/questions", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert len(data["categories"]) == 7
        assert len(data["questions"]) == 30
        assert data["threshold_percent"] == 35.0
        opt_labels = [o["label"] for o in data["options"]]
        assert opt_labels == ["Never", "Rarely", "Sometimes", "Often", "Always"]
        # Each question has a known category
        cats = set(data["categories"])
        for q in data["questions"]:
            assert q["category"] in cats

    def test_score_all_3s_qualifies(self, api_url, all_always_answers):
        # Using 3 (=75% per cat) — qualifies
        answers = {qid: 3 for qid in all_always_answers}
        r = requests.post(f"{api_url}/quiz/score", json={"answers": answers}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["qualified"] is True
        # >=35% in every category
        for cat, pct in data["categories"].items():
            assert pct >= 35.0, f"{cat} = {pct}"

    def test_score_all_zeros_not_qualified(self, api_url, all_never_answers):
        r = requests.post(f"{api_url}/quiz/score", json={"answers": all_never_answers}, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["qualified"] is False
        assert all(v == 0.0 for v in data["categories"].values())


# ---------------- Waitlist ----------------
class TestWaitlist:
    def test_waitlist_join_idempotent(self, api_url, unique_suffix):
        email = f"TEST_wait_{unique_suffix}@example.com"
        body = {"email": email, "quiz_scores": {"qualified": False, "categories": {}}}
        r1 = requests.post(f"{api_url}/auth/waitlist", json=body, timeout=15)
        assert r1.status_code == 200
        assert r1.json() == {"ok": True, "already": False}
        r2 = requests.post(f"{api_url}/auth/waitlist", json=body, timeout=15)
        assert r2.status_code == 200
        assert r2.json() == {"ok": True, "already": True}


# ---------------- Signup ----------------
class TestSignup:
    def test_signup_requires_qualification(self, api_url, unique_suffix):
        body = {
            "display_name": "Nope",
            "username": f"test_nope_{unique_suffix}",
            "email": f"TEST_nope_{unique_suffix}@example.com",
            "password": "password123",
            "quiz_scores": {"qualified": False, "categories": {}},
        }
        r = requests.post(f"{api_url}/auth/signup", json=body, timeout=15)
        assert r.status_code == 403

    def test_signup_creates_user_and_duplicates_400(self, api_url, unique_suffix):
        uname = f"test_new_{unique_suffix}"
        email = f"TEST_new_{unique_suffix}@example.com"
        body = {
            "display_name": "Test New",
            "username": uname,
            "email": email,
            "password": "password123",
            "quiz_scores": {"qualified": True, "categories": {}, "threshold": 35},
        }
        r = requests.post(f"{api_url}/auth/signup", json=body, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "access_token" in data
        assert data["user"]["username"] == uname
        assert data["user"]["email"] == email.lower()

        # Duplicate email
        body2 = dict(body, username=f"test_other_{unique_suffix}")
        r2 = requests.post(f"{api_url}/auth/signup", json=body2, timeout=15)
        assert r2.status_code == 400

        # Duplicate username
        body3 = dict(body, email=f"TEST_other_{unique_suffix}@example.com")
        r3 = requests.post(f"{api_url}/auth/signup", json=body3, timeout=15)
        assert r3.status_code == 400


# ---------------- Login + Me ----------------
class TestLoginAndMe:
    def test_login_seeded_maya(self, api_url):
        r = requests.post(f"{api_url}/auth/login",
                          json={"email": "maya@synckin.app", "password": "password123"},
                          timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert "access_token" in data
        assert data["user"]["username"] == "maya"

    def test_login_wrong_password(self, api_url):
        r = requests.post(f"{api_url}/auth/login",
                          json={"email": "maya@synckin.app", "password": "wrong"},
                          timeout=15)
        assert r.status_code == 401

    def test_me_with_token(self, api_url, maya_headers):
        r = requests.get(f"{api_url}/auth/me", headers=maya_headers, timeout=15)
        assert r.status_code == 200
        assert r.json()["username"] == "maya"

    def test_me_without_token(self, api_url):
        r = requests.get(f"{api_url}/auth/me", timeout=15)
        assert r.status_code == 401

    def test_update_me(self, api_url, maya_headers):
        new_bio = "Updated bio for testing"
        r = requests.put(f"{api_url}/auth/me",
                         json={"bio": new_bio, "fundraiser_enabled": True, "fundraiser_goal": 1000, "fundraiser_raised": 250},
                         headers=maya_headers, timeout=15)
        assert r.status_code == 200
        body = r.json()
        assert body["bio"] == new_bio
        assert body["fundraiser_enabled"] is True
        assert body["fundraiser_goal"] == 1000
        assert body["fundraiser_raised"] == 250
        # Reset
        requests.put(f"{api_url}/auth/me",
                     json={"bio": "Pattern-noticer. Quiet observer. Tea connoisseur.",
                           "fundraiser_enabled": False, "fundraiser_goal": 0, "fundraiser_raised": 0},
                     headers=maya_headers, timeout=15)


# ---------------- Posts feed ----------------
class TestPosts:
    def test_feed_unauth(self, api_url):
        r = requests.get(f"{api_url}/posts/feed", timeout=15)
        assert r.status_code == 200
        posts = r.json()
        assert isinstance(posts, list)
        assert len(posts) >= 8  # seeded 8
        p = posts[0]
        assert "author" in p and p["author"] is not None
        assert p["liked"] is False
        assert p["saved"] is False

    def test_create_text_post(self, api_url, maya_headers):
        body = {"type": "text", "caption": "TEST_hello world", "hashtags": ["test", "#hello"]}
        r = requests.post(f"{api_url}/posts", json=body, headers=maya_headers, timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data["caption"] == "TEST_hello world"
        assert "hello" in data["hashtags"] and "test" in data["hashtags"]
        assert data["author"]["username"] == "maya"
        return data

    def test_like_toggle(self, api_url, maya_headers):
        feed = requests.get(f"{api_url}/posts/feed", timeout=15).json()
        pid = feed[0]["id"]
        r1 = requests.post(f"{api_url}/posts/{pid}/like", headers=maya_headers, timeout=15)
        assert r1.status_code == 200
        first = r1.json()["liked"]
        r2 = requests.post(f"{api_url}/posts/{pid}/like", headers=maya_headers, timeout=15)
        assert r2.status_code == 200
        assert r2.json()["liked"] != first

    def test_save_toggle(self, api_url, maya_headers):
        feed = requests.get(f"{api_url}/posts/feed", timeout=15).json()
        pid = feed[1]["id"]
        r1 = requests.post(f"{api_url}/posts/{pid}/save", headers=maya_headers, timeout=15)
        assert r1.status_code == 200
        first = r1.json()["saved"]
        r2 = requests.post(f"{api_url}/posts/{pid}/save", headers=maya_headers, timeout=15)
        assert r2.status_code == 200
        assert r2.json()["saved"] != first

    def test_comments(self, api_url, maya_headers):
        feed = requests.get(f"{api_url}/posts/feed", timeout=15).json()
        pid = feed[2]["id"]
        r = requests.post(f"{api_url}/posts/{pid}/comments",
                         json={"text": "TEST_nice post"}, headers=maya_headers, timeout=15)
        assert r.status_code == 200
        assert r.json()["text"] == "TEST_nice post"
        rl = requests.get(f"{api_url}/posts/{pid}/comments", timeout=15)
        assert rl.status_code == 200
        items = rl.json()
        assert any(c["text"] == "TEST_nice post" for c in items)


# ---------------- Groups ----------------
class TestGroups:
    def test_list_groups(self, api_url):
        r = requests.get(f"{api_url}/groups", timeout=15)
        assert r.status_code == 200
        groups = r.json()
        assert len(groups) >= 5
        names = {g["name"] for g in groups}
        assert "Late-Diagnosed Adults" in names

    def test_create_group_dup(self, api_url, maya_headers, unique_suffix):
        name = f"TEST Group {unique_suffix}"
        r = requests.post(f"{api_url}/groups",
                         json={"name": name, "description": "test desc", "rules": ["one", "two"]},
                         headers=maya_headers, timeout=15)
        assert r.status_code == 200
        gid = r.json()["id"]
        # duplicate
        r2 = requests.post(f"{api_url}/groups",
                          json={"name": name, "description": "x"},
                          headers=maya_headers, timeout=15)
        assert r2.status_code == 400
        return gid

    def test_join_toggle_and_post(self, api_url, maya_headers, jordan_headers, unique_suffix):
        # Create group as Maya
        name = f"TEST Join {unique_suffix}"
        cr = requests.post(f"{api_url}/groups",
                          json={"name": name, "description": "join test"},
                          headers=maya_headers, timeout=15)
        assert cr.status_code == 200
        gid = cr.json()["id"]

        # Jordan joins
        j1 = requests.post(f"{api_url}/groups/{gid}/join", headers=jordan_headers, timeout=15)
        assert j1.status_code == 200 and j1.json()["joined"] is True
        # Jordan leaves
        j2 = requests.post(f"{api_url}/groups/{gid}/join", headers=jordan_headers, timeout=15)
        assert j2.status_code == 200 and j2.json()["joined"] is False

        # Post then list
        pr = requests.post(f"{api_url}/groups/{gid}/posts",
                          json={"type": "text", "title": "TEST_t", "body": "TEST_b"},
                          headers=maya_headers, timeout=15)
        assert pr.status_code == 200
        lr = requests.get(f"{api_url}/groups/{gid}/posts", timeout=15)
        assert lr.status_code == 200
        items = lr.json()
        assert any(p["body"] == "TEST_b" and p["author"] and p["author"]["username"] == "maya" for p in items)


# ---------------- Users (profile / follow / friend) ----------------
class TestUsersProfile:
    def test_get_user_unauth(self, api_url):
        r = requests.get(f"{api_url}/users/aria", timeout=15)
        assert r.status_code == 200
        u = r.json()
        assert u["username"] == "aria"
        assert u["fundraiser_enabled"] is True
        assert u["fundraiser_goal"] == 2000
        # Without auth, flags absent
        assert "is_self" not in u

    def test_get_user_auth_flags(self, api_url, maya_headers):
        r = requests.get(f"{api_url}/users/maya", headers=maya_headers, timeout=15)
        assert r.status_code == 200
        u = r.json()
        assert u["is_self"] is True

        r2 = requests.get(f"{api_url}/users/aria", headers=maya_headers, timeout=15)
        u2 = r2.json()
        assert u2["is_self"] is False
        assert "is_following" in u2 and "is_friend" in u2

    def test_get_user_404(self, api_url):
        r = requests.get(f"{api_url}/users/zzz_no_such_user_zzz", timeout=15)
        assert r.status_code == 404

    def test_follow_toggle_and_self_block(self, api_url, maya_headers):
        # Self follow
        r = requests.post(f"{api_url}/users/maya/follow", headers=maya_headers, timeout=15)
        assert r.status_code == 400
        # Toggle aria
        r1 = requests.post(f"{api_url}/users/aria/follow", headers=maya_headers, timeout=15)
        assert r1.status_code == 200
        first = r1.json()["following"]
        r2 = requests.post(f"{api_url}/users/aria/follow", headers=maya_headers, timeout=15)
        assert r2.json()["following"] != first

    def test_friend_toggle_and_self_block(self, api_url, maya_headers):
        r = requests.post(f"{api_url}/users/maya/friend", headers=maya_headers, timeout=15)
        assert r.status_code == 400
        r1 = requests.post(f"{api_url}/users/jordan/friend", headers=maya_headers, timeout=15)
        assert r1.status_code == 200
        first = r1.json()["friend"]
        r2 = requests.post(f"{api_url}/users/jordan/friend", headers=maya_headers, timeout=15)
        assert r2.json()["friend"] != first
