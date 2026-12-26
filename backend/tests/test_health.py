from fastapi.testclient import TestClient
from app.main import app

def test_health(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with TestClient(app) as client:
        assert client.get("/health").json()["status"] == "ok"
        assert client.get("/ready").status_code == 503

def test_web_home(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with TestClient(app) as client:
        for method in ("GET", "HEAD"):
            response = client.request(method, "/?next=ignored", follow_redirects=False)
            assert response.status_code == 302
            assert response.headers["location"] == "https://sanjayedev.github.io/EVO/"
        assert client.get("/api/v1/missing").status_code == 404
