.DEFAULT_GOAL := help

FAUSTRS ?= faust-rs
FAUSTPROBE ?= faustprobe
PYTHON ?= python3
NODE ?= node
PORT ?= 8090

.PHONY: help check parity tables presets web web-check web-serve pages cpp check-extremes check-jumps check-reinit check-long check-sr check-precision check-robust clean

help:
	@printf '%s\n' \
	  'Cremona — Faust port of georgi/violin, a physically modelled solo violin' \
	  '' \
	  '  make check        Compile dsp/ with faust-rs, compare the knobs with the page, tables, presets and web page up to date' \
	  '  make parity       Faust (faustprobe, double) vs the original model run in Node, 62 cases within -60 dB' \
	  '  make check-robust check-extremes, check-jumps, check-reinit, check-long, check-sr and check-precision (faustcheck, faustcheck.json)' \
	  '  make check-extremes  controls at their bounds, all and one by one, 44.1 and 192 kHz' \
	  '  make check-jumps     controls jumping between their bounds during the render, all and one by one' \
	  '  make check-reinit    a second init(), same rate and rate change: equal to a fresh instance' \
	  '  make check-long      2 min at 192 kHz, -single against -double: subnormals, growth, drift' \
	  '  make check-sr        the same sound at 44.1, 96 and 192 kHz: spectrum, level, onset, decay' \
	  '  make check-precision -single against -double, 44.1 to 192 kHz: non-finite, level gap' \
	  '  make tables       Rewrite dsp/cremona_tables.lib (body modes, evenness) from reference/index.html' \
	  '  make presets      Rewrite presets/presets.json (the playing styles) from reference/index.html' \
	  '  make web          Build the web page: web/dsp/cremona.wasm (dsp/cremona_web.dsp) and web/index.html' \
	  '  make web-check    The web engine (WASM) vs the original model in Node: live play and every piece, 30 cases' \
	  '  make web-serve    Serve the project on http://127.0.0.1:$(PORT)/web/ (AudioWorklet, Web MIDI)' \
	  '  make pages        Rebuild web/ and commit it to the gh-pages branch (push it with git push origin gh-pages)' \
	  '  make cpp          Export the instrument to generated/cremona.cpp (C++, faust-rs)' \
	  '  make clean        Remove generated/ and test-results/' \
	  '' \
	  'Variables: FAUSTRS=$(FAUSTRS) FAUSTPROBE=$(FAUSTPROBE) PYTHON=$(PYTHON) NODE=$(NODE)' \
	  '  parity and check-* need numpy; check-* need faustcheck 0.4 or later (python3 -m pip install faustcheck)' \
	  '  and a faust-rs faustprobe of December 2026 or later (FAUSTCHECK_ARGS="--faustprobe PATH")'

check:
	"$(FAUSTRS)" dsp/cremona.dsp -o /dev/null
	"$(FAUSTRS)" -single dsp/cremona.dsp -o /dev/null
	"$(FAUSTRS)" dsp/cremona_web.dsp -o /dev/null
	"$(FAUSTPROBE)" --double --in zero --quiet --sr 16000 -n 48000 --at 2400 gate=1 dsp/cremona.dsp
	FAUSTPROBE="$(FAUSTPROBE)" "$(NODE)" scripts/check_params.mjs
	"$(NODE)" scripts/gen_tables.mjs --check
	"$(NODE)" scripts/gen_presets.mjs --check
	"$(NODE)" scripts/gen_web.mjs --check

parity:
	mkdir -p test-results
	FAUSTPROBE="$(FAUSTPROBE)" NODE="$(NODE)" $(PYTHON) tests/parity.py --json test-results/parity.json

tables:
	"$(NODE)" scripts/gen_tables.mjs

presets:
	"$(NODE)" scripts/gen_presets.mjs

# The web page: the original page, with the Faust port in its AudioWorklet.
web: web/dsp/cremona.wasm
	"$(NODE)" scripts/gen_web.mjs

web/dsp/cremona.wasm: dsp/cremona.dsp dsp/cremona_web.dsp dsp/cremona_tables.lib
	mkdir -p web/dsp
	"$(FAUSTRS)" -lang wasm -double --timeout 0 dsp/cremona_web.dsp -o $@

web-check: web
	mkdir -p test-results
	"$(NODE)" tests/web_check.mjs --json test-results/web-check.json

web-serve: web
	$(PYTHON) -I scripts/web_serve.py $(PORT)

# GitHub Pages: https://sletz.github.io/faust-violin/web/
pages:
	$(MAKE) -B web
	sh scripts/publish_pages.sh

cpp:
	mkdir -p generated
	"$(FAUSTRS)" -lang cpp dsp/cremona.dsp -o generated/cremona.cpp

# The port checked as a Faust program by faustcheck (faustcheck.json; the
# accepted deviations, each with its reason, in tests/*-baseline.json).
FAUSTCHECK ?= $(PYTHON) -m faustcheck
FAUSTCHECK_ARGS ?= --faustprobe $(FAUSTPROBE)

check-extremes check-jumps check-reinit check-long check-sr check-precision:
	mkdir -p test-results
	$(FAUSTCHECK) $(@:check-%=%) faustcheck.json --json test-results/$(@:check-%=%).json $(FAUSTCHECK_ARGS)

check-robust: check-extremes check-jumps check-reinit check-long check-sr check-precision

clean:
	rm -rf generated test-results
