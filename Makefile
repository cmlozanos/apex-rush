.DEFAULT_GOAL := help
.PHONY: help install run check browser compare
help:
	@echo 'install: verificar Python 3 | run: jugar en localhost:4196 | check: modelo y recursos | browser: carrera con servidor activo | compare: prototipos'
install:
	python3 -c 'import http.server'
run: install
	python3 tools/serve.py
check:
	node tests/race.cjs
	node tests/assets.cjs
	@for f in src/*.js sw.js; do node --check "$$f" || exit 1; done
browser:
	node tests/browser.cjs
compare:
	node tools/compare.cjs
