.DEFAULT_GOAL := help
.PHONY: help install run check browser compare
help:
	@echo 'pages: preparar paquete 3D verificado | install: verificar Python 3 | run: jugar en localhost:4196 | check: modelo y recursos | browser: carrera con servidor activo | compare: prototipos | bundle: actualizar huella PWA | check-3d: modelo | browser-3d: pruebas con servidor activo | cups: salidas de pista y copas sin conexión | layout: navegación, interfaz y selector 3D | tablets: matriz de pantallas'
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

.PHONY: check-3d browser-3d bundle
bundle:
	python3 tools/bundle.py --write
check-3d:
	python3 tools/bundle.py
	node tests/physics.cjs
	node --experimental-default-type=module tests/balance.mjs
	node tests/offroad.cjs
	node --experimental-default-type=module tests/disciplines.mjs
	node --experimental-default-type=module tests/dunes.mjs
	node --experimental-default-type=module tests/events.mjs
	node --experimental-default-type=module tests/progress.mjs
	node --experimental-default-type=module tests/geometry.mjs
	@for f in prototype/*.js; do node --input-type=module --check < "$$f" || exit 1; done
browser-3d:
	node tests/wheels.cjs
	node tests/updates.cjs
	node tests/career.cjs
	node tests/drive.cjs
	node tests/stunts.cjs
	node tests/graphics.cjs

.PHONY: cups tablets layout
layout:
	node tests/navigation.cjs
	node tests/layout.cjs

cups:
	node tests/disciplines.cjs
	node tests/offroad-browser.cjs
	node tests/cups.cjs

tablets:
	node tests/tablets.cjs

.PHONY: pages
pages:
	python3 tools/bundle.py
	node tests/assets.cjs
	mkdir -p .qa
	python3 tools/pages.py > .qa/staged.sha256
	cmp tools/pages.sha256 .qa/staged.sha256
	cd .qa/apex-rush && shasum -a 256 -c ../../tools/pages.sha256 --status
