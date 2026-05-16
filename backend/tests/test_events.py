"""Events module API tests for SyncKin."""
import requests
import pytest
from datetime import datetime, timezone, timedelta


# ---------------- List events + filters ----------------
class TestEventsList:
    def test_upcoming_default_returns_seeded_events(self, api_url):
        r = requests.get(f"{api_url}/events", timeout=15)
        assert r.status_code == 200
        events = r.json()
        assert isinstance(events, list)
        assert len(events) == 5, f"Expected 5 seeded upcoming events, got {len(events)}"
        titles = {e["title"] for e in events}
        for expected in ["Hyperfocus Co-working", "Late-Diagnosis Reading Circle",
                         "Sensory Sunday Brunch", "Pattern Walks in the Park",
                         "Zine-Making Workshop"]:
            assert expected in titles, f"Missing seeded event: {expected}"

    def test_event_shape_has_host_and_rsvped(self, api_url):
        events = requests.get(f"{api_url}/events", timeout=15).json()
        e = events[0]
        assert "host" in e and e["host"] is not None
        for k in ("id", "username", "display_name"):
            assert k in e["host"]
        assert "rsvped" in e and isinstance(e["rsvped"], bool)
        assert e["rsvped"] is False  # unauth call

    def test_filter_online_free_returns_two(self, api_url):
        r = requests.get(f"{api_url}/events",
                         params={"fmt": "online", "cost": "free"}, timeout=15)
        assert r.status_code == 200
        events = r.json()
        assert len(events) == 2
        for e in events:
            assert e["format"] == "online"
            assert e["cost_type"] == "free"

    def test_filter_past_returns_zero(self, api_url):
        r = requests.get(f"{api_url}/events", params={"when": "past"}, timeout=15)
        assert r.status_code == 200
        assert r.json() == []

    def test_filter_in_person(self, api_url):
        r = requests.get(f"{api_url}/events", params={"fmt": "in_person"}, timeout=15)
        assert r.status_code == 200
        for e in r.json():
            assert e["format"] == "in_person"

    def test_filter_paid(self, api_url):
        r = requests.get(f"{api_url}/events", params={"cost": "paid"}, timeout=15)
        assert r.status_code == 200
        events = r.json()
        assert len(events) >= 1
        for e in events:
            assert e["cost_type"] == "paid"
            assert e["cost_amount"] > 0


# ---------------- Events by user ----------------
class TestEventsByUser:
    def test_by_aria_returns_two(self, api_url):
        r = requests.get(f"{api_url}/events/by/aria", timeout=15)
        assert r.status_code == 200
        events = r.json()
        assert len(events) == 2
        for e in events:
            assert e["host"]["username"] == "aria"

    def test_by_maya_returns_one(self, api_url):
        r = requests.get(f"{api_url}/events/by/maya", timeout=15)
        assert r.status_code == 200
        events = r.json()
        assert len(events) == 1
        assert events[0]["title"] == "Pattern Walks in the Park"

    def test_by_unknown_user_returns_404(self, api_url):
        r = requests.get(f"{api_url}/events/by/__no_such_user__", timeout=15)
        assert r.status_code == 404


# ---------------- Event detail ----------------
class TestEventDetail:
    def test_get_event_returns_host_and_rsvped(self, api_url):
        events = requests.get(f"{api_url}/events", timeout=15).json()
        eid = events[0]["id"]
        r = requests.get(f"{api_url}/events/{eid}", timeout=15)
        assert r.status_code == 200
        e = r.json()
        assert e["id"] == eid
        assert "host" in e and e["host"]
        for k in ("id", "username", "display_name"):
            assert k in e["host"]
        assert "rsvped" in e and isinstance(e["rsvped"], bool)

    def test_get_event_404(self, api_url):
        r = requests.get(f"{api_url}/events/no-such-event-id", timeout=15)
        assert r.status_code == 404


# ---------------- Create event validations ----------------
class TestCreateEvent:
    def _base_payload(self, **overrides):
        starts = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
        base = {
            "title": "TEST Event",
            "description": "TEST desc",
            "starts_at": starts,
            "format": "in_person",
            "location_address": "TEST 123 Main St",
            "cost_type": "free",
            "cost_amount": 0,
        }
        base.update(overrides)
        return base

    def test_create_requires_auth(self, api_url):
        r = requests.post(f"{api_url}/events", json=self._base_payload(), timeout=15)
        assert r.status_code in (401, 403)

    def test_in_person_without_address_400(self, api_url, maya_headers):
        payload = self._base_payload(location_address=None)
        r = requests.post(f"{api_url}/events", json=payload, headers=maya_headers, timeout=15)
        assert r.status_code == 400
        assert "location address" in r.json().get("detail", "").lower()

    def test_online_without_link_400(self, api_url, maya_headers):
        payload = self._base_payload(format="online", location_address=None, location_url=None)
        r = requests.post(f"{api_url}/events", json=payload, headers=maya_headers, timeout=15)
        assert r.status_code == 400
        assert "meeting link" in r.json().get("detail", "").lower()

    def test_paid_with_zero_cost_400(self, api_url, maya_headers):
        payload = self._base_payload(cost_type="paid", cost_amount=0, paypal_url="https://paypal.me/x")
        r = requests.post(f"{api_url}/events", json=payload, headers=maya_headers, timeout=15)
        assert r.status_code == 400
        assert "price" in r.json().get("detail", "").lower()

    def test_paid_without_paypal_400(self, api_url, jordan_headers):
        # jordan has no paypal_url on profile (use jordan, not maya — maya may have
        # had paypal_url set by prior profile-update tests)
        payload = self._base_payload(cost_type="paid", cost_amount=15.0, paypal_url=None)
        r = requests.post(f"{api_url}/events", json=payload, headers=jordan_headers, timeout=15)
        assert r.status_code == 400
        assert "paypal" in r.json().get("detail", "").lower()

    def test_create_free_event_success(self, api_url, maya_headers, maya_token):
        payload = self._base_payload(title="TEST_create_event_free")
        r = requests.post(f"{api_url}/events", json=payload, headers=maya_headers, timeout=15)
        assert r.status_code == 200, r.text
        e = r.json()
        assert e["title"] == "TEST_create_event_free"
        assert e["host"]["username"] == "maya"
        assert e["cost_type"] == "free"
        # cleanup
        requests.delete(f"{api_url}/events/{e['id']}", headers=maya_headers, timeout=15)


# ---------------- Update/Delete permissions ----------------
class TestEventEditPermissions:
    def test_non_host_cannot_edit_or_delete(self, api_url, maya_headers, jordan_headers):
        # Use a maya-seeded event ("Pattern Walks in the Park")
        events = requests.get(f"{api_url}/events/by/maya", timeout=15).json()
        eid = events[0]["id"]
        r = requests.put(f"{api_url}/events/{eid}",
                         json={"title": "TEST should fail"},
                         headers=jordan_headers, timeout=15)
        assert r.status_code == 403
        rd = requests.delete(f"{api_url}/events/{eid}", headers=jordan_headers, timeout=15)
        assert rd.status_code == 403

    def test_host_can_edit_own_event(self, api_url, maya_headers):
        # Create a temp event as maya, edit, verify, delete
        starts = (datetime.now(timezone.utc) + timedelta(days=20)).isoformat()
        c = requests.post(f"{api_url}/events", json={
            "title": "TEST Maya Edit",
            "starts_at": starts,
            "format": "online",
            "location_url": "https://meet.test/x",
            "cost_type": "free",
            "cost_amount": 0,
        }, headers=maya_headers, timeout=15)
        assert c.status_code == 200, c.text
        eid = c.json()["id"]
        try:
            u = requests.put(f"{api_url}/events/{eid}",
                             json={"title": "TEST Maya Edited"},
                             headers=maya_headers, timeout=15)
            assert u.status_code == 200
            assert u.json()["title"] == "TEST Maya Edited"
            # GET verifies persistence
            g = requests.get(f"{api_url}/events/{eid}", timeout=15)
            assert g.status_code == 200
            assert g.json()["title"] == "TEST Maya Edited"
        finally:
            d = requests.delete(f"{api_url}/events/{eid}", headers=maya_headers, timeout=15)
            assert d.status_code == 200
            # GET after delete is 404
            g2 = requests.get(f"{api_url}/events/{eid}", timeout=15)
            assert g2.status_code == 404


# ---------------- RSVP flow ----------------
class TestRSVP:
    def test_rsvp_requires_auth(self, api_url):
        events = requests.get(f"{api_url}/events", timeout=15).json()
        eid = events[0]["id"]
        r = requests.post(f"{api_url}/events/{eid}/rsvp", timeout=15)
        assert r.status_code in (401, 403)

    def test_rsvp_toggle(self, api_url, jordan_headers):
        # Use aria's reading circle (a free online event)
        events = requests.get(f"{api_url}/events/by/aria", timeout=15).json()
        eid = next(e["id"] for e in events if e["title"] == "Late-Diagnosis Reading Circle")
        # ensure clean state — toggle off if currently on
        # First call
        r1 = requests.post(f"{api_url}/events/{eid}/rsvp", headers=jordan_headers, timeout=15)
        assert r1.status_code == 200
        state1 = r1.json()["rsvped"]
        # Second call should be opposite
        r2 = requests.post(f"{api_url}/events/{eid}/rsvp", headers=jordan_headers, timeout=15)
        assert r2.status_code == 200
        state2 = r2.json()["rsvped"]
        assert state1 != state2

    def test_rsvp_persists_in_list(self, api_url, jordan_headers, jordan_token):
        events = requests.get(f"{api_url}/events/by/aria", timeout=15).json()
        eid = next(e["id"] for e in events if e["title"] == "Late-Diagnosis Reading Circle")
        # Force into rsvped=true: toggle until True
        cur = requests.post(f"{api_url}/events/{eid}/rsvp", headers=jordan_headers, timeout=15).json()["rsvped"]
        if not cur:
            requests.post(f"{api_url}/events/{eid}/rsvp", headers=jordan_headers, timeout=15)
        try:
            # GET rsvps list
            r = requests.get(f"{api_url}/events/{eid}/rsvps", timeout=15)
            assert r.status_code == 200
            rsvps = r.json()
            assert any(u["username"] == "jordan" for u in rsvps)
            # rsvped field on event detail with auth
            ge = requests.get(f"{api_url}/events/{eid}",
                              headers={"Authorization": f"Bearer {jordan_token}"}, timeout=15)
            assert ge.status_code == 200
            assert ge.json()["rsvped"] is True
        finally:
            # cleanup — toggle off
            requests.post(f"{api_url}/events/{eid}/rsvp", headers=jordan_headers, timeout=15)

    def test_rsvp_unknown_event_404(self, api_url, jordan_headers):
        r = requests.post(f"{api_url}/events/no-such-event/rsvp", headers=jordan_headers, timeout=15)
        assert r.status_code == 404
