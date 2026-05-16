"""Marketplace (stores + products) API tests for SyncKin."""
import requests
import pytest


# ---------------- Stores list / search ----------------
class TestStoresList:
    def test_list_returns_seeded_stores(self, api_url):
        r = requests.get(f"{api_url}/stores", timeout=15)
        assert r.status_code == 200
        stores = r.json()
        assert isinstance(stores, list)
        names = {s["name"]: s for s in stores}
        assert "Aria's Words" in names
        assert "Sam's Sensory Lab" in names
        assert "Jordan Builds" in names
        # product_count present
        for n, s in names.items():
            assert "product_count" in s, f"{n} missing product_count"
            assert isinstance(s["product_count"], int)
            assert s.get("owner") and "username" in s["owner"]

    def test_seeded_product_counts(self, api_url):
        r = requests.get(f"{api_url}/stores", timeout=15)
        assert r.status_code == 200
        by_name = {s["name"]: s for s in r.json()}
        assert by_name["Aria's Words"]["product_count"] == 2
        assert by_name["Sam's Sensory Lab"]["product_count"] == 3
        assert by_name["Jordan Builds"]["product_count"] == 2

    def test_search_filter_case_insensitive(self, api_url):
        r = requests.get(f"{api_url}/stores", params={"q": "ARIA"}, timeout=15)
        assert r.status_code == 200
        stores = r.json()
        assert len(stores) >= 1
        assert any("aria" in s["name"].lower() for s in stores)
        # filter eliminates unrelated stores
        names = {s["name"] for s in stores}
        assert "Sam's Sensory Lab" not in names
        assert "Jordan Builds" not in names


# ---------------- Store detail / by-user ----------------
class TestStoreDetail:
    def test_store_by_user_aria(self, api_url):
        r = requests.get(f"{api_url}/stores/by-user/aria", timeout=15)
        assert r.status_code == 200
        s = r.json()
        assert s is not None
        assert s["name"] == "Aria's Words"
        assert s["paypal_url"] == "https://paypal.me/aria"
        assert s["owner"]["username"] == "aria"

    def test_store_by_user_maya_is_null(self, api_url):
        r = requests.get(f"{api_url}/stores/by-user/maya", timeout=15)
        assert r.status_code == 200
        assert r.json() is None

    def test_store_by_user_404_for_unknown_user(self, api_url):
        r = requests.get(f"{api_url}/stores/by-user/zzz_unknown_xxx", timeout=15)
        assert r.status_code == 404

    def test_get_store_by_id_hydrates_owner(self, api_url):
        # Get an id from the list
        all_stores = requests.get(f"{api_url}/stores", timeout=15).json()
        aria_store = next(s for s in all_stores if s["name"] == "Aria's Words")
        r = requests.get(f"{api_url}/stores/{aria_store['id']}", timeout=15)
        assert r.status_code == 200
        s = r.json()
        assert s["id"] == aria_store["id"]
        assert s["owner"]["username"] == "aria"
        assert s["owner"]["display_name"]

    def test_get_store_404(self, api_url):
        r = requests.get(f"{api_url}/stores/no-such-store-id-zzz", timeout=15)
        assert r.status_code == 404


# ---------------- Store products list ----------------
class TestStoreProducts:
    def test_list_products_for_sams_store(self, api_url):
        stores = requests.get(f"{api_url}/stores", timeout=15).json()
        sam = next(s for s in stores if s["name"] == "Sam's Sensory Lab")
        r = requests.get(f"{api_url}/stores/{sam['id']}/products", timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert len(items) == 3
        for p in items:
            assert "title" in p and "description" in p
            assert "price" in p and isinstance(p["price"], (int, float))
            assert "photos" in p and isinstance(p["photos"], list)

    def test_get_product_embeds_store_and_owner(self, api_url):
        stores = requests.get(f"{api_url}/stores", timeout=15).json()
        aria = next(s for s in stores if s["name"] == "Aria's Words")
        prods = requests.get(f"{api_url}/stores/{aria['id']}/products", timeout=15).json()
        pid = prods[0]["id"]
        r = requests.get(f"{api_url}/products/{pid}", timeout=15)
        assert r.status_code == 200
        p = r.json()
        assert p["id"] == pid
        assert p["store"] is not None
        assert p["store"]["name"] == "Aria's Words"
        assert p["store"]["owner"]["username"] == "aria"

    def test_get_product_404(self, api_url):
        r = requests.get(f"{api_url}/products/no-such-product-zzz", timeout=15)
        assert r.status_code == 404


# ---------------- Mine + Create + Permissions ----------------
class TestStoreCRUDPermissions:
    def test_mine_unauth(self, api_url):
        r = requests.get(f"{api_url}/stores/mine", timeout=15)
        assert r.status_code == 401

    def test_mine_returns_null_for_maya_initially(self, api_url, maya_headers):
        # Ensure maya doesn't have a store yet (cleanup if previous run created one)
        r = requests.get(f"{api_url}/stores/mine", headers=maya_headers, timeout=15)
        assert r.status_code == 200
        # If a previous TEST run created and persisted one, accept the existing one
        # but the canonical seeded state is null
        if r.json() is not None:
            pytest.skip("Maya already has a store from a previous test run")

    def test_create_store_flow_and_permissions(self, api_url, maya_headers, jordan_headers):
        # Check whether maya already has a store
        mine = requests.get(f"{api_url}/stores/mine", headers=maya_headers, timeout=15).json()
        if mine is None:
            payload = {
                "name": "TEST Maya Store",
                "bio": "TEST_bio for maya store",
                "banner_url": "https://example.com/banner.jpg",
                "paypal_url": "https://paypal.me/maya",
            }
            r = requests.post(f"{api_url}/stores", json=payload, headers=maya_headers, timeout=15)
            assert r.status_code == 200, r.text
            created = r.json()
            assert created["name"] == "TEST Maya Store"
            assert created["owner"]["username"] == "maya"
            store_id = created["id"]
        else:
            store_id = mine["id"]

        # Duplicate attempt → 400
        rdup = requests.post(f"{api_url}/stores",
                             json={"name": "TEST Maya Dup", "bio": "x"},
                             headers=maya_headers, timeout=15)
        assert rdup.status_code == 400
        assert "already" in rdup.json().get("detail", "").lower()

        # Non-owner (jordan) cannot edit
        re = requests.put(f"{api_url}/stores/{store_id}",
                          json={"bio": "TEST_jordan attempt"},
                          headers=jordan_headers, timeout=15)
        assert re.status_code == 403

        # Owner can edit
        re2 = requests.put(f"{api_url}/stores/{store_id}",
                           json={"bio": "TEST_updated bio"},
                           headers=maya_headers, timeout=15)
        assert re2.status_code == 200
        assert re2.json()["bio"] == "TEST_updated bio"

        # Add product as owner
        rp = requests.post(f"{api_url}/stores/{store_id}/products",
                           json={"title": "TEST Product 1",
                                 "description": "TEST_desc",
                                 "price": 9.99,
                                 "photos": ["https://example.com/p.jpg"]},
                           headers=maya_headers, timeout=15)
        assert rp.status_code == 200
        prod = rp.json()
        assert prod["title"] == "TEST Product 1"
        assert prod["price"] == 9.99
        pid = prod["id"]

        # Non-owner cannot add product
        rp_other = requests.post(f"{api_url}/stores/{store_id}/products",
                                 json={"title": "TEST sneaky", "description": "", "price": 1.0},
                                 headers=jordan_headers, timeout=15)
        assert rp_other.status_code == 403

        # Non-owner cannot update product
        ru_other = requests.put(f"{api_url}/products/{pid}",
                                json={"price": 0.01},
                                headers=jordan_headers, timeout=15)
        assert ru_other.status_code == 403

        # Owner updates product
        ru = requests.put(f"{api_url}/products/{pid}",
                          json={"price": 12.50, "title": "TEST Product 1 v2"},
                          headers=maya_headers, timeout=15)
        assert ru.status_code == 200
        assert ru.json()["price"] == 12.50
        assert ru.json()["title"] == "TEST Product 1 v2"

        # Non-owner cannot delete
        rd_other = requests.delete(f"{api_url}/products/{pid}",
                                   headers=jordan_headers, timeout=15)
        assert rd_other.status_code == 403

        # Owner deletes
        rd = requests.delete(f"{api_url}/products/{pid}", headers=maya_headers, timeout=15)
        assert rd.status_code == 200
        assert rd.json().get("deleted") is True

        # Verify product gone
        rg = requests.get(f"{api_url}/products/{pid}", timeout=15)
        assert rg.status_code == 404

    def test_mine_returns_store_after_creation(self, api_url, maya_headers):
        r = requests.get(f"{api_url}/stores/mine", headers=maya_headers, timeout=15)
        assert r.status_code == 200
        s = r.json()
        # Either previously seeded or created in this run
        if s is not None:
            assert s["owner"]["username"] == "maya"

    def test_aria_owner_can_add_to_own_store(self, api_url):
        # Login as aria
        lr = requests.post(f"{api_url}/auth/login",
                           json={"email": "aria@synckin.app", "password": "password123"},
                           timeout=15)
        assert lr.status_code == 200
        token = lr.json()["access_token"]
        h = {"Authorization": f"Bearer {token}"}

        mine = requests.get(f"{api_url}/stores/mine", headers=h, timeout=15).json()
        assert mine is not None
        assert mine["name"] == "Aria's Words"

        rp = requests.post(f"{api_url}/stores/{mine['id']}/products",
                           json={"title": "TEST Aria Product",
                                 "description": "TEST_ephemeral",
                                 "price": 5.0, "photos": []},
                           headers=h, timeout=15)
        assert rp.status_code == 200
        pid = rp.json()["id"]

        # Cleanup
        requests.delete(f"{api_url}/products/{pid}", headers=h, timeout=15)
