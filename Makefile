.DEFAULT_GOAL := help

FAUSTRS ?= faust-rs
FAUSTPROBE ?= faustprobe
PYTHON ?= python3
NODE ?= node
PORT ?= 8090

# The library of the model is dsp/bowedstrings.lib. Each instrument has dsp/<name>.dsp, dsp/<name>_web.dsp, dsp/<name>.lib and dsp/<name>_tables.lib (scripts/family.mjs)
INSTRUMENTS = violin viola cello bass

.PHONY: help check check-lib lib-doc parity tables presets takes web web-check stage-check web-serve pages juce-export juce juce-run juce-check juce-snapshot cpp check-extremes check-jumps check-reinit check-long check-sr check-precision check-robust clean

help:
	@printf '%s\n' \
	  'Cremona — Faust port of georgi/violin, a physically modelled solo violin, and its family' \
	  '' \
	  '  make check        Compile dsp/ with faust-rs, compare the knobs with the page, tables, presets and web page up to date, and check-lib' \
	  '  make check-lib    The library dsp/bowedstrings.lib: every public function documented, its Usage, Example and Test compiled and run' \
	  '  make lib-doc      Rewrite docs/bowedstrings.md and tests/bowedstrings_tests.dsp from the documentation of the library' \
	  '  make parity       Faust (faustprobe, double) vs the original model run in Node, 66 cases per instrument within -60 dB' \
	  '  make check-robust check-extremes, check-jumps, check-reinit, check-long, check-sr and check-precision (faustcheck, faustcheck.json)' \
	  '  make check-extremes  controls at their bounds, all and one by one, 44.1 and 192 kHz' \
	  '  make check-jumps     controls jumping between their bounds during the render, all and one by one' \
	  '  make check-reinit    a second init(), same rate and rate change: equal to a fresh instance' \
	  '  make check-long      2 min at 192 kHz, -single against -double: subnormals, growth, drift' \
	  '  make check-sr        the same sound at 44.1, 96 and 192 kHz: spectrum, level, onset, decay' \
	  '  make check-precision -single against -double, 44.1 to 192 kHz: non-finite, level gap' \
	  '  make tables       Rewrite dsp/*_tables.lib (body modes, evenness of each instrument) from reference/index.html' \
	  '  make presets      Rewrite presets/presets.json (the playing styles) from reference/index.html' \
	  '  make takes URMP=DIR  Rewrite scripts/page/takes.json (the measured gestures of two quartets) from the URMP recordings, 3 min on 8 cores' \
	  '  make web          Build the web page: web/dsp/*.wasm (dsp/*_web.dsp) and web/index.html' \
	  '  make web-check    The web engine (WASM) vs the original model in Node: live play and every piece, 32 to 66 cases per instrument' \
	  '  make stage-check  The places of the players of a quartet (dsp/stage.dsp): levels, delays, solo unchanged; part of web-check' \
	  '  make web-serve    Serve the project on http://127.0.0.1:$(PORT)/web/ (AudioWorklet, Web MIDI)' \
	  '  make pages        Rebuild web/ and commit it to the gh-pages branch (push it with git push origin gh-pages)' \
	  '  make juce         Build the AU / VST3 / standalone plugin (JUCE_DIR=~/JUCE, or CMake downloads JUCE;' \
	  '                    JUCE_FLAGS=-DCREMONA_INSTALL_PLUGINS=ON installs the plugins)' \
	  '  make juce-run     Build and open the standalone application' \
	  '  make juce-check   The plugin engine (C++, juce/Source/CremonaEngine.h) vs the original model, the cases of web-check' \
	  '  make juce-snapshot  Check the plugin and its page, with a picture of it in test-results/juce' \
	  '  make cpp          Export the instruments to generated/ (C++, faust-rs)' \
	  '  make clean        Remove generated/ and test-results/' \
	  '' \
	  'Variables: FAUSTRS=$(FAUSTRS) FAUSTPROBE=$(FAUSTPROBE) PYTHON=$(PYTHON) NODE=$(NODE)' \
	  '  parity and check-* need numpy; check-* need faustcheck 0.4 or later (python3 -m pip install faustcheck)' \
	  '  and a faust-rs faustprobe of December 2026 or later (FAUSTCHECK_ARGS="--faustprobe PATH")'

check:
	$(PYTHON) scripts/version.py
	for i in $(INSTRUMENTS); do \
	  "$(FAUSTRS)" dsp/$$i.dsp -o /dev/null && "$(FAUSTRS)" -single dsp/$$i.dsp -o /dev/null && \
	  "$(FAUSTRS)" dsp/$${i}_web.dsp -o /dev/null && \
	  "$(FAUSTPROBE)" --double --in zero --quiet --sr 16000 -n 48000 --at 2400 gate=1 dsp/$$i.dsp || exit 1; done
	"$(FAUSTRS)" dsp/stage.dsp -o /dev/null && "$(FAUSTRS)" -single dsp/stage.dsp -o /dev/null
	FAUSTPROBE="$(FAUSTPROBE)" "$(NODE)" scripts/check_params.mjs
	"$(NODE)" scripts/gen_tables.mjs --check
	"$(NODE)" scripts/gen_presets.mjs --check
	"$(NODE)" scripts/gen_web.mjs --check
	$(MAKE) check-lib

check-lib:
	FAUSTRS="$(FAUSTRS)" FAUSTPROBE="$(FAUSTPROBE)" FAUST="$(FAUST)" $(PYTHON) scripts/check_lib.py

lib-doc:
	FAUSTRS="$(FAUSTRS)" FAUSTPROBE="$(FAUSTPROBE)" FAUST="$(FAUST)" $(PYTHON) scripts/check_lib.py --write

parity:
	mkdir -p test-results
	for i in $(INSTRUMENTS); do FAUSTPROBE="$(FAUSTPROBE)" NODE="$(NODE)" $(PYTHON) tests/parity.py --instrument $$i --json test-results/parity-$$i.json || exit 1; done

tables:
	"$(NODE)" scripts/gen_tables.mjs

presets:
	"$(NODE)" scripts/gen_presets.mjs

# The gestures of the Air and of Contrapunctus I, solved from recordings that are not in the repository (scripts/urmp/targets.py says which)
takes:
	test -d "$(URMP)" || { echo 'make takes URMP=<folder with 07_*, 19_*, 32_* and 38_* of the URMP data set>'; exit 1; }
	mkdir -p test-results/urmp
	"$(NODE)" scripts/urmp/scores.mjs test-results/urmp
	$(PYTHON) scripts/urmp/targets.py "$(URMP)" test-results/urmp
	$(MAKE) -j8 $(foreach v,violin.contrapunctus viola.contrapunctus cello.contrapunctus bass.contrapunctus violin.air violin.air-2 viola.air cello.air,take-$(v))
	"$(NODE)" scripts/urmp/encode.mjs test-results/urmp

take-%:
	"$(NODE)" scripts/urmp/solve.mjs test-results/urmp "$(subst ., ,$*)"

# The web page: the original page, with the Faust port in its AudioWorklet.
web: $(INSTRUMENTS:%=web/dsp/%.wasm) web/dsp/stage.wasm
	"$(NODE)" scripts/gen_web.mjs

web/dsp/%.wasm: dsp/%_web.dsp dsp/%.lib dsp/%_tables.lib dsp/bowedstrings.lib
	mkdir -p web/dsp
	"$(FAUSTRS)" -lang wasm -double --timeout 0 $< -o $@

web/dsp/stage.wasm: dsp/stage.dsp dsp/bowedstrings.lib
	mkdir -p web/dsp
	"$(FAUSTRS)" -lang wasm -double --timeout 0 $< -o $@

# The places of the players of a quartet: levels, delays, and nothing changed without a place
stage-check: web/dsp/stage.wasm
	"$(NODE)" tests/stage_check.mjs

web-check: web stage-check
	mkdir -p test-results
	"$(NODE)" tests/web_check.mjs --json test-results/web-check.json

# The JUCE plugin: the C++ of dsp/*_web.dsp (double) and the web page
# with its native bridge (juce/page) go to generated/juce, juce/ builds them.
FAUST ?= faust
FAUST_ARCH_DIR ?= $(shell "$(FAUST)" --archdir 2>/dev/null || echo /usr/local/share/faust)
FAUST_INC_DIR ?= $(shell "$(FAUST)" --includedir 2>/dev/null || echo /usr/local/include)
JUCE_BUILD = juce/build
JUCE_CONFIGURE = cmake -S juce -B $(JUCE_BUILD) -DCMAKE_BUILD_TYPE=Release $(if $(JUCE_DIR),-DJUCE_DIR="$(JUCE_DIR)") $(JUCE_FLAGS)

JUCE_DSP = $(INSTRUMENTS:%=generated/juce/%_dsp.h) generated/juce/stage_dsp.h

juce-export: $(JUCE_DSP) generated/juce/index.html

generated/juce/%_dsp.h: dsp/%_web.dsp dsp/%.lib dsp/%_tables.lib dsp/bowedstrings.lib juce/arch/faust-class.cpp
	mkdir -p generated/juce
	"$(FAUSTRS)" -lang cpp -double -i --timeout 0 -A "$(FAUST_ARCH_DIR)" -I "$(FAUST_INC_DIR)" -a juce/arch/faust-class.cpp -cn $*_dsp $< -o $@

generated/juce/stage_dsp.h: dsp/stage.dsp dsp/bowedstrings.lib juce/arch/faust-class.cpp
	mkdir -p generated/juce
	"$(FAUSTRS)" -lang cpp -double -i --timeout 0 -A "$(FAUST_ARCH_DIR)" -I "$(FAUST_INC_DIR)" -a juce/arch/faust-class.cpp -cn stage_dsp $< -o $@

generated/juce/index.html: web/index.html scripts/gen_juce.mjs juce/page/native-audio.js juce/page/native-sync.js
	mkdir -p generated/juce
	"$(NODE)" scripts/gen_juce.mjs $@

juce: juce-export
	$(JUCE_CONFIGURE)
	cmake --build $(JUCE_BUILD) --config Release --parallel --target Cremona_All

juce-run: juce
	open "$(JUCE_BUILD)/Cremona_artefacts/Release/Standalone/Faust Cremona.app"

generated/engine-render: juce/tools/EngineRender.cpp juce/Source/CremonaEngine.h $(JUCE_DSP)
	$(CXX) -std=c++17 -O3 -ffp-contract=off -DCREMONA_TEL=double -Wall -Wno-unused-variable -Wno-unused-but-set-variable -I generated/juce -I juce/Source $< -o $@

juce-check: generated/engine-render
	mkdir -p test-results
	"$(NODE)" tests/web_check.mjs --engine generated/engine-render --json test-results/juce-check.json
	generated/engine-render --time

juce-snapshot: juce-export
	$(JUCE_CONFIGURE)
	cmake --build $(JUCE_BUILD) --config Release --parallel --target CremonaSnapshot
	"$(JUCE_BUILD)/CremonaSnapshot_artefacts/Release/CremonaSnapshot" test-results/juce

web-serve: web
	$(PYTHON) -I scripts/web_serve.py $(PORT)

# GitHub Pages: https://sletz.github.io/faust-violin/web/
pages:
	$(MAKE) -B web
	sh scripts/publish_pages.sh

cpp:
	mkdir -p generated
	for i in $(INSTRUMENTS); do "$(FAUSTRS)" -lang cpp dsp/$$i.dsp -o generated/$$i.cpp || exit 1; done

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
