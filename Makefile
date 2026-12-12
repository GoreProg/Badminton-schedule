.PHONY: setup dev test check

setup:
	npm ci

dev:
	python3 -m http.server 8000 --bind 127.0.0.1

test:
	npm test

check:
	npm run check:scene
	npm test
	npm run types
	npm run lint
