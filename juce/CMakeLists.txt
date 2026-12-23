# Faust Cremona as an AU / VST3 / standalone instrument.
# make juce-export writes to generated/juce the C++ of the model (faust-rs,
# <instrument>_dsp.h) and the page (index.html: web/index.html with juce/page); the
# engine is Source/CremonaEngine.h, the plugin Source/CremonaProcessor.cpp, the
# editor, a web view that shows the page, Source/CremonaEditor.cpp.
cmake_minimum_required(VERSION 3.22)
project(Cremona VERSION 0.6.0 LANGUAGES C CXX)
if(APPLE)
    enable_language(OBJCXX)
endif()

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "Minimum macOS version")

set(JUCE_DIR "" CACHE PATH "JUCE 8 checkout; downloaded when empty")
set(CREMONA_EXPORT_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../generated/juce" CACHE PATH "make juce-export output")
option(CREMONA_INSTALL_PLUGINS "Copy the AU and VST3 into ~/Library/Audio/Plug-Ins after each build" OFF)

foreach(file violin_dsp.h viola_dsp.h cello_dsp.h bass_dsp.h stage_dsp.h index.html)
    if(NOT EXISTS "${CREMONA_EXPORT_DIR}/${file}")
        message(FATAL_ERROR "No ${file} in ${CREMONA_EXPORT_DIR}: run make juce-export first.")
    endif()
endforeach()

if(JUCE_DIR)
    add_subdirectory("${JUCE_DIR}" JUCE)
else()
    include(FetchContent)
    FetchContent_Declare(JUCE GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
                         GIT_TAG 8.0.10 GIT_SHALLOW TRUE)
    FetchContent_MakeAvailable(JUCE)
endif()

juce_add_plugin(Cremona
    PRODUCT_NAME "Faust Cremona"
    COMPANY_NAME "GRAME"
    BUNDLE_ID com.grame.faustcremona
    PLUGIN_MANUFACTURER_CODE Grme
    PLUGIN_CODE Fcr1
    FORMATS AU VST3 Standalone
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT FALSE
    EDITOR_WANTS_KEYBOARD_FOCUS TRUE
    NEEDS_WEB_BROWSER TRUE
    NEEDS_WEBVIEW2 TRUE
    VST3_CATEGORIES Instrument Synth
    AU_MAIN_TYPE kAudioUnitType_MusicDevice
    COPY_PLUGIN_AFTER_BUILD ${CREMONA_INSTALL_PLUGINS})

juce_add_binary_data(CremonaPage SOURCES "${CREMONA_EXPORT_DIR}/index.html")

# Only CremonaProcessor.cpp includes the generated DSP (double: FAUSTFLOAT too).
set(CREMONA_SOURCES Source/CremonaProcessor.cpp Source/CremonaEditor.cpp)
set(CREMONA_INCLUDES Source "${CREMONA_EXPORT_DIR}")
set(CREMONA_DEFINITIONS FAUSTFLOAT=double JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0
    JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1)

target_sources(Cremona PRIVATE ${CREMONA_SOURCES})
target_include_directories(Cremona PRIVATE ${CREMONA_INCLUDES})
target_compile_definitions(Cremona PUBLIC ${CREMONA_DEFINITIONS})

# -ffp-contract=off: CremonaEngine.h says why. The generated class has unused parameters and locals.
if(NOT MSVC)
    set_source_files_properties(Source/CremonaProcessor.cpp PROPERTIES
        COMPILE_OPTIONS "-ffp-contract=off;-Wno-unused-parameter;-Wno-unused-variable;-Wno-unused-but-set-variable;-Wno-shadow;-Wno-float-equal")
endif()

target_link_libraries(Cremona
    PRIVATE CremonaPage juce::juce_audio_utils juce::juce_gui_extra
    PUBLIC juce::juce_recommended_config_flags)
if(NOT MSVC)    # MSVC would generate the code of the instruments once per format, 13 minutes each
    target_link_libraries(Cremona PUBLIC juce::juce_recommended_lto_flags)
endif()

# make juce-snapshot (macOS): notes, controllers, state and WAV of the plugin,
# then its editor in a window, driven through its page. Not in the default build.
if(APPLE)
    juce_add_console_app(CremonaSnapshot PRODUCT_NAME "CremonaSnapshot" NEEDS_WEB_BROWSER TRUE)
    set_target_properties(CremonaSnapshot PROPERTIES EXCLUDE_FROM_ALL TRUE)
    target_sources(CremonaSnapshot PRIVATE ${CREMONA_SOURCES} tools/Snapshot.mm)
    target_include_directories(CremonaSnapshot PRIVATE ${CREMONA_INCLUDES})
    target_compile_definitions(CremonaSnapshot PRIVATE ${CREMONA_DEFINITIONS} JUCE_MODAL_LOOPS_PERMITTED=1
        JucePlugin_Name="Faust Cremona" JucePlugin_WantsMidiInput=1 JucePlugin_ProducesMidiOutput=0
        CREMONA_VERSION="${PROJECT_VERSION}")
    target_link_libraries(CremonaSnapshot PRIVATE CremonaPage juce::juce_audio_utils juce::juce_gui_extra
        juce::juce_recommended_config_flags "-framework WebKit" "-framework AppKit")
endif()
