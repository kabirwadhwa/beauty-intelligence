.PHONY: install test api synthetic
install: ; pip install -e ".[dev]"
test: ; pytest -q
api: ; uvicorn beautyintel.api.app:app --reload --port 8080
synthetic:
	bi synthetic var/inbox/demo --customers 5000
