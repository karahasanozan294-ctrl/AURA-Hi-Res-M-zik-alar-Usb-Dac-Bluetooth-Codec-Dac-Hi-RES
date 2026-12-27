import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');

if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const permissionsBlock = [
    '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
    '    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
    '    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />',
    '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
    '    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />',
    '    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
    '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
    '    <uses-permission android:name="android.permission.WAKE_LOCK" />',
    '    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />',
  ].join('\n');

  if (!manifest.includes('android.permission.POST_NOTIFICATIONS')) {
    manifest = manifest.replace('<application', `${permissionsBlock}\n    <application`);
  } else if (!manifest.includes('android.permission.READ_MEDIA_VIDEO')) {
    manifest = manifest.replace('<application', '    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />\n    <application');
  }
  if (!manifest.includes('android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS')) {
    manifest = manifest.replace('<application', '    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />\n    <application');
  }
  if (!manifest.includes('android:requestLegacyExternalStorage')) {
    manifest = manifest.replace(/<application\b/, '<application android:requestLegacyExternalStorage="true"');
  }
  if (!manifest.includes('android:largeHeap')) {
    manifest = manifest.replace(/<application\b/, '<application android:largeHeap="true"');
  }
  if (!manifest.includes('android:hardwareAccelerated')) {
    manifest = manifest.replace(/<application\b/, '<application android:hardwareAccelerated="true"');
  }
  if (!manifest.includes('AuraPlaybackService')) {
    manifest = manifest.replace(
      '</application>',
      '    <service android:name=".AuraPlaybackService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n    </application>'
    );
  }
  if (!manifest.includes('AuraSubWidgetProvider')) {
    manifest = manifest.replace(
      '</application>',
      [
        '        <receiver android:name=".AuraSubWidgetProvider" android:exported="true">',
        '            <intent-filter>',
        '                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />',
        '            </intent-filter>',
        '            <meta-data android:name="android.appwidget.provider" android:resource="@xml/aurasub_widget_info" />',
        '        </receiver>',
        '        <receiver android:name=".AuraSubWidgetCommandReceiver" android:exported="false">',
        '            <intent-filter>',
        '                <action android:name="app.aurasub.hiresplayer.ACTION_WIDGET_COMMAND" />',
        '            </intent-filter>',
        '        </receiver>',
        '    </application>',
      ].join('\n')
    );
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml with largeHeap, AuraPlaybackService, widget receivers, audio, storage, bluetooth & notification permissions.');
}

const stringsXmlPath = path.join('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
if (fs.existsSync(stringsXmlPath)) {
  let stringsXml = fs.readFileSync(stringsXmlPath, 'utf8');
  stringsXml = stringsXml
    .replace(/<string name="app_name">.*?<\/string>/g, '<string name="app_name">AURA Hi RES Müzik Çalar</string>')
    .replace(/<string name="title_activity_main">.*?<\/string>/g, '<string name="title_activity_main">AURA Hi RES Müzik Çalar</string>');
  if (!stringsXml.includes('widget_aurasub_description')) {
    stringsXml = stringsXml.replace(
      '</resources>',
      [
        '    <string name="widget_aurasub_description">AURA Hi RES Müzik Çalar Kontrol Widget\\\'ı</string>',
        '    <string name="widget_aurasub_cover_desc">Albüm kapağı</string>',
        '    <string name="widget_aurasub_prev">Önceki parça</string>',
        '    <string name="widget_aurasub_play_pause">Oynat veya duraklat</string>',
        '    <string name="widget_aurasub_next">Sonraki parça</string>',
        '</resources>',
      ].join('\n')
    );
  }
  fs.writeFileSync(stringsXmlPath, stringsXml, 'utf8');
  console.log('Updated Android strings.xml app_name and widget labels.');
}

const valuesDir = path.join('android', 'app', 'src', 'main', 'res', 'values');
fs.mkdirSync(valuesDir, { recursive: true });
fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#111113</color>\n</resources>\n`,
  'utf8'
);
const anydpiDir = path.join('android', 'app', 'src', 'main', 'res', 'mipmap-anydpi-v26');
if (fs.existsSync(anydpiDir)) {
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');
}

const cppDir = path.join('android', 'app', 'src', 'main', 'cpp');
fs.mkdirSync(cppDir, { recursive: true });

const cmakeListsTxt = `cmake_minimum_required(VERSION 3.10.2)
project(auranativeaudio LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(auranativeaudio SHARED
    auranativeaudio.cpp
)

target_compile_features(auranativeaudio PRIVATE cxx_std_17)
target_compile_options(auranativeaudio PRIVATE -O3 -Wall)

target_link_libraries(auranativeaudio
    log
    dl
    OpenSLES
)
`;

const auraNativeAudioCpp = `#include <jni.h>
#include <dlfcn.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#include <vector>
#include <deque>
#include <mutex>
#include <condition_variable>
#include <atomic>
#include <chrono>
#include <algorithm>
#include <android/log.h>
#include <SLES/OpenSLES.h>
#include <SLES/OpenSLES_Android.h>

#define LOG_TAG "AuraNativeAudio"

// =========================================================================
// 1. Dynamic AAudio Loader (dlopen("libaaudio.so") — compatible with all minSdk)
// =========================================================================
struct AAudioStream;
struct AAudioStreamBuilder;

using fn_createStreamBuilder = int32_t (*)(AAudioStreamBuilder**);
using fn_builderSetDeviceId = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderSetSampleRate = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderSetChannelCount = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderSetFormat = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderSetSharingMode = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderSetPerfMode = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderSetUsage = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderSetContentType = void (*)(AAudioStreamBuilder*, int32_t);
using fn_builderOpenStream = int32_t (*)(AAudioStreamBuilder*, AAudioStream**);
using fn_builderDelete = int32_t (*)(AAudioStreamBuilder*);
using fn_streamClose = int32_t (*)(AAudioStream*);
using fn_streamReqStart = int32_t (*)(AAudioStream*);
using fn_streamReqPause = int32_t (*)(AAudioStream*);
using fn_streamReqFlush = int32_t (*)(AAudioStream*);
using fn_streamReqStop = int32_t (*)(AAudioStream*);
using fn_streamWrite = int32_t (*)(AAudioStream*, const void*, int32_t, int64_t);
using fn_streamGetSampleRate = int32_t (*)(AAudioStream*);
using fn_streamGetFormat = int32_t (*)(AAudioStream*);
using fn_streamGetBufCap = int32_t (*)(AAudioStream*);
using fn_streamSetBufSize = int32_t (*)(AAudioStream*, int32_t);

static std::mutex gAaMutex;
static void* gAaLib = nullptr;
static bool gAaInitAttempted = false;
static bool gAaLoaded = false;
static AAudioStream* gAaStream = nullptr;
static int32_t gAaSampleRate = 48000;
static int32_t gAaFormat = 1; // 1=I16, 2=FLOAT, 3=I24_PACKED, 4=I32
static int32_t gAaChannels = 2;

static fn_createStreamBuilder pAaCreateBuilder = nullptr;
static fn_builderSetDeviceId pAaSetDeviceId = nullptr;
static fn_builderSetSampleRate pAaSetSampleRate = nullptr;
static fn_builderSetChannelCount pAaSetChannelCount = nullptr;
static fn_builderSetFormat pAaSetFormat = nullptr;
static fn_builderSetSharingMode pAaSetSharingMode = nullptr;
static fn_builderSetPerfMode pAaSetPerfMode = nullptr;
static fn_builderSetUsage pAaSetUsage = nullptr;
static fn_builderSetContentType pAaSetContentType = nullptr;
static fn_builderOpenStream pAaOpenStream = nullptr;
static fn_builderDelete pAaDeleteBuilder = nullptr;
static fn_streamClose pAaClose = nullptr;
static fn_streamReqStart pAaStart = nullptr;
static fn_streamReqPause pAaPause = nullptr;
static fn_streamReqFlush pAaFlush = nullptr;
static fn_streamReqStop pAaStop = nullptr;
static fn_streamWrite pAaWrite = nullptr;
static fn_streamGetSampleRate pAaGetSampleRate = nullptr;
static fn_streamGetFormat pAaGetFormat = nullptr;
static fn_streamGetBufCap pAaGetBufCap = nullptr;
static fn_streamSetBufSize pAaSetBufSize = nullptr;

static bool ensureAAudioLoaded() {
    std::lock_guard<std::mutex> lock(gAaMutex);
    if (gAaInitAttempted) return gAaLoaded;
    gAaInitAttempted = true;
    gAaLib = dlopen("libaaudio.so", RTLD_NOW);
    if (!gAaLib) return false;

    pAaCreateBuilder = (fn_createStreamBuilder) dlsym(gAaLib, "AAudio_createStreamBuilder");
    pAaSetDeviceId = (fn_builderSetDeviceId) dlsym(gAaLib, "AAudioStreamBuilder_setDeviceId");
    pAaSetSampleRate = (fn_builderSetSampleRate) dlsym(gAaLib, "AAudioStreamBuilder_setSampleRate");
    pAaSetChannelCount = (fn_builderSetChannelCount) dlsym(gAaLib, "AAudioStreamBuilder_setChannelCount");
    pAaSetFormat = (fn_builderSetFormat) dlsym(gAaLib, "AAudioStreamBuilder_setFormat");
    pAaSetSharingMode = (fn_builderSetSharingMode) dlsym(gAaLib, "AAudioStreamBuilder_setSharingMode");
    pAaSetPerfMode = (fn_builderSetPerfMode) dlsym(gAaLib, "AAudioStreamBuilder_setPerformanceMode");
    pAaSetUsage = (fn_builderSetUsage) dlsym(gAaLib, "AAudioStreamBuilder_setUsage");
    pAaSetContentType = (fn_builderSetContentType) dlsym(gAaLib, "AAudioStreamBuilder_setContentType");
    pAaOpenStream = (fn_builderOpenStream) dlsym(gAaLib, "AAudioStreamBuilder_openStream");
    pAaDeleteBuilder = (fn_builderDelete) dlsym(gAaLib, "AAudioStreamBuilder_delete");
    pAaClose = (fn_streamClose) dlsym(gAaLib, "AAudioStream_close");
    pAaStart = (fn_streamReqStart) dlsym(gAaLib, "AAudioStream_requestStart");
    pAaPause = (fn_streamReqPause) dlsym(gAaLib, "AAudioStream_requestPause");
    pAaFlush = (fn_streamReqFlush) dlsym(gAaLib, "AAudioStream_requestFlush");
    pAaStop = (fn_streamReqStop) dlsym(gAaLib, "AAudioStream_requestStop");
    pAaWrite = (fn_streamWrite) dlsym(gAaLib, "AAudioStream_write");
    pAaGetSampleRate = (fn_streamGetSampleRate) dlsym(gAaLib, "AAudioStream_getSampleRate");
    pAaGetFormat = (fn_streamGetFormat) dlsym(gAaLib, "AAudioStream_getFormat");
    pAaGetBufCap = (fn_streamGetBufCap) dlsym(gAaLib, "AAudioStream_getBufferCapacityInFrames");
    pAaSetBufSize = (fn_streamSetBufSize) dlsym(gAaLib, "AAudioStream_setBufferSizeInFrames");

    gAaLoaded = pAaCreateBuilder && pAaOpenStream && pAaDeleteBuilder && pAaClose && pAaStart && pAaWrite;
    return gAaLoaded;
}

static void closeAAudioInternal() {
    if (gAaStream) {
        if (pAaStop) pAaStop(gAaStream);
        if (pAaClose) pAaClose(gAaStream);
        gAaStream = nullptr;
    }
}

// =========================================================================
// 2. OpenSL ES Blocking FIFO Queue Engine (16-Bit / 24-Bit / Float32)
// =========================================================================
struct AuraSLDataFormatPcmEx {
    SLuint32 formatType;
    SLuint32 numChannels;
    SLuint32 sampleRate;
    SLuint32 bitsPerSample;
    SLuint32 containerSize;
    SLuint32 channelMask;
    SLuint32 endianness;
    SLuint32 representation;
};

static constexpr int NUM_SL_BUFS = 4;
static constexpr int32_t SL_BUF_MAX_BYTES = 131072;

static std::mutex gSlLifecycleMutex;
static std::mutex gSlQueueMutex;
static std::condition_variable gSlCv;
static std::atomic<bool> gSlClosing{false};

static SLObjectItf gSlEngineObj = nullptr;
static SLEngineItf gSlEngineItf = nullptr;
static SLObjectItf gSlMixObj = nullptr;
static SLObjectItf gSlPlayerObj = nullptr;
static SLPlayItf gSlPlayItf = nullptr;
static SLVolumeItf gSlVolumeItf = nullptr;
static SLAndroidSimpleBufferQueueItf gSlBufferQueue = nullptr;

static std::vector<uint8_t> gSlBufs[NUM_SL_BUFS];
static std::deque<int> gSlFreeSlots;
static std::deque<int> gSlInFlightSlots;
static int32_t gSlActiveRate = 48000;
static int32_t gSlActiveFormat = 1; // 1=16bit, 2=float32, 3=24bit, 4=32bit

static void SLAPIENTRY auraSlBqCallback(SLAndroidSimpleBufferQueueItf /*bq*/, void* /*ctx*/) {
    std::lock_guard<std::mutex> lock(gSlQueueMutex);
    if (!gSlInFlightSlots.empty()) {
        int finishedSlot = gSlInFlightSlots.front();
        gSlInFlightSlots.pop_front();
        gSlFreeSlots.push_back(finishedSlot);
    }
    gSlCv.notify_all();
}

static void closeOpenSlInternal() {
    gSlClosing.store(true);
    {
        std::lock_guard<std::mutex> qlock(gSlQueueMutex);
        gSlCv.notify_all();
    }
    if (gSlPlayItf) {
        (*gSlPlayItf)->SetPlayState(gSlPlayItf, SL_PLAYSTATE_STOPPED);
    }
    if (gSlBufferQueue) {
        (*gSlBufferQueue)->Clear(gSlBufferQueue);
    }
    if (gSlPlayerObj) {
        (*gSlPlayerObj)->Destroy(gSlPlayerObj);
        gSlPlayerObj = nullptr;
        gSlPlayItf = nullptr;
        gSlVolumeItf = nullptr;
        gSlBufferQueue = nullptr;
    }
    if (gSlMixObj) {
        (*gSlMixObj)->Destroy(gSlMixObj);
        gSlMixObj = nullptr;
    }
    if (gSlEngineObj) {
        (*gSlEngineObj)->Destroy(gSlEngineObj);
        gSlEngineObj = nullptr;
        gSlEngineItf = nullptr;
    }
    {
        std::lock_guard<std::mutex> qlock(gSlQueueMutex);
        gSlFreeSlots.clear();
        gSlInFlightSlots.clear();
    }
}

extern "C" {

JNIEXPORT jboolean JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkHasAAudio(JNIEnv*, jobject) {
    return ensureAAudioLoaded() ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jboolean JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkOpenAAudio(
        JNIEnv*, jobject, jint sampleRate, jint channels, jint aaFormat, jint deviceId, jint perfMode) {
    if (!ensureAAudioLoaded()) return JNI_FALSE;
    std::lock_guard<std::mutex> lock(gAaMutex);
    closeAAudioInternal();

    int32_t ch = channels <= 1 ? 1 : 2;
    int32_t sr = sampleRate > 0 ? sampleRate : 48000;
    int32_t reqFormat = aaFormat;

    // Try requested format (plus sharing mode: 0=SHARED; or perfMode 10=NONE for Hi-Res Deep Buffer)
    int32_t candFormats[4] = {reqFormat, 2, 1, 0}; // requested, float, i16
    for (int fIdx = 0; fIdx < 3; fIdx++) {
        int32_t fmt = candFormats[fIdx];
        if (fmt <= 0) continue;
        if (fIdx > 0 && fmt == reqFormat) continue;

        AAudioStreamBuilder* builder = nullptr;
        if (pAaCreateBuilder(&builder) != 0 || !builder) continue;

        if (pAaSetSampleRate) pAaSetSampleRate(builder, sr);
        if (pAaSetChannelCount) pAaSetChannelCount(builder, ch);
        if (pAaSetFormat) pAaSetFormat(builder, fmt);
        if (deviceId > 0 && pAaSetDeviceId) pAaSetDeviceId(builder, deviceId);
        if (pAaSetSharingMode) pAaSetSharingMode(builder, 0); // SHARED avoids HAL rejection on BT/Speaker
        if (pAaSetPerfMode) pAaSetPerfMode(builder, perfMode); // 10=NONE (Hi-Res/Deep), 12=LOW_LATENCY
        if (pAaSetUsage) pAaSetUsage(builder, 1); // AAUDIO_USAGE_MEDIA
        if (pAaSetContentType) pAaSetContentType(builder, 2); // AAUDIO_CONTENT_TYPE_MUSIC

        AAudioStream* stream = nullptr;
        int32_t openRes = pAaOpenStream(builder, &stream);
        pAaDeleteBuilder(builder);

        if (openRes == 0 && stream != nullptr) {
            if (pAaGetBufCap && pAaSetBufSize) {
                int32_t cap = pAaGetBufCap(stream);
                if (cap > 0) {
                    int32_t desired = std::min<int32_t>(cap, std::max<int32_t>(2048, cap / 2));
                    pAaSetBufSize(stream, desired);
                }
            }
            if (pAaStart(stream) == 0) {
                gAaStream = stream;
                gAaChannels = ch;
                gAaSampleRate = pAaGetSampleRate ? pAaGetSampleRate(stream) : sr;
                gAaFormat = pAaGetFormat ? pAaGetFormat(stream) : fmt;
                return JNI_TRUE;
            }
            pAaClose(stream);
        }
    }
    return JNI_FALSE;
}

JNIEXPORT jint JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkWriteAAudio(
        JNIEnv* env, jobject, jbyteArray data, jint offsetBytes, jint numFrames) {
    if (!data || numFrames <= 0) return 0;
    AAudioStream* stream = nullptr;
    {
        std::lock_guard<std::mutex> lock(gAaMutex);
        stream = gAaStream;
    }
    if (!stream || !pAaWrite) return -1;

    jboolean isCopy = JNI_FALSE;
    jbyte* ptr = env->GetByteArrayElements(data, &isCopy);
    if (!ptr) return -1;
    int32_t written = pAaWrite(stream, ptr + offsetBytes, numFrames, 1500000000LL);
    env->ReleaseByteArrayElements(data, ptr, JNI_ABORT);
    return written;
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkPauseAAudio(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(gAaMutex);
    if (gAaStream && pAaPause) pAaPause(gAaStream);
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkResumeAAudio(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(gAaMutex);
    if (gAaStream && pAaStart) pAaStart(gAaStream);
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkFlushAAudio(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(gAaMutex);
    if (gAaStream) {
        if (pAaPause) pAaPause(gAaStream);
        if (pAaFlush) pAaFlush(gAaStream);
        if (pAaStart) pAaStart(gAaStream);
    }
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkCloseAAudio(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(gAaMutex);
    closeAAudioInternal();
}

JNIEXPORT jint JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkGetAAudioSampleRate(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(gAaMutex);
    return gAaSampleRate;
}

JNIEXPORT jint JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkGetAAudioFormat(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(gAaMutex);
    return gAaFormat;
}

JNIEXPORT jboolean JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkOpenOpenSl(
        JNIEnv*, jobject, jint sampleRate, jint channels, jint reqFmt) {
    std::lock_guard<std::mutex> lock(gSlLifecycleMutex);
    closeOpenSlInternal();
    gSlClosing.store(false);

    int32_t ch = channels <= 1 ? 1 : 2;
    int32_t sr = sampleRate > 0 ? sampleRate : 48000;
    SLuint32 chMask = (ch == 1)
            ? SL_SPEAKER_FRONT_CENTER
            : (SL_SPEAKER_FRONT_LEFT | SL_SPEAKER_FRONT_RIGHT);

    if (slCreateEngine(&gSlEngineObj, 0, nullptr, 0, nullptr, nullptr) != SL_RESULT_SUCCESS) return JNI_FALSE;
    if ((*gSlEngineObj)->Realize(gSlEngineObj, SL_BOOLEAN_FALSE) != SL_RESULT_SUCCESS) { closeOpenSlInternal(); return JNI_FALSE; }
    if ((*gSlEngineObj)->GetInterface(gSlEngineObj, SL_IID_ENGINE, &gSlEngineItf) != SL_RESULT_SUCCESS) { closeOpenSlInternal(); return JNI_FALSE; }
    if ((*gSlEngineItf)->CreateOutputMix(gSlEngineItf, &gSlMixObj, 0, nullptr, nullptr) != SL_RESULT_SUCCESS) { closeOpenSlInternal(); return JNI_FALSE; }
    if ((*gSlMixObj)->Realize(gSlMixObj, SL_BOOLEAN_FALSE) != SL_RESULT_SUCCESS) { closeOpenSlInternal(); return JNI_FALSE; }

    SLDataLocator_AndroidSimpleBufferQueue locBq = {SL_DATALOCATOR_ANDROIDSIMPLEBUFFERQUEUE, (SLuint32) NUM_SL_BUFS};
    SLDataLocator_OutputMix locOutMix = {SL_DATALOCATOR_OUTPUTMIX, gSlMixObj};
    SLDataSink audioSnk = {&locOutMix, nullptr};
    const SLInterfaceID ids[2] = {SL_IID_ANDROIDSIMPLEBUFFERQUEUE, SL_IID_VOLUME};
    const SLboolean req[2] = {SL_BOOLEAN_TRUE, SL_BOOLEAN_TRUE};

    bool opened = false;
    // Try extended PCM (Float32 = 2, 24-bit = 3, 32-bit = 4) when requested, else fallback cleanly to 16-bit SLDataFormat_PCM
#if defined(SL_ANDROID_DATAFORMAT_PCM_EX)
    if (reqFmt == 2 || reqFmt == 3 || reqFmt == 4) {
        AuraSLDataFormatPcmEx fmtEx{};
        fmtEx.formatType = SL_ANDROID_DATAFORMAT_PCM_EX;
        fmtEx.numChannels = (SLuint32) ch;
        fmtEx.sampleRate = (SLuint32) sr * 1000U;
        fmtEx.channelMask = chMask;
        fmtEx.endianness = SL_BYTEORDER_LITTLEENDIAN;
        if (reqFmt == 2) {
            fmtEx.bitsPerSample = 32;
            fmtEx.containerSize = 32;
            fmtEx.representation = SL_ANDROID_PCM_REPRESENTATION_FLOAT;
        } else if (reqFmt == 3) {
            fmtEx.bitsPerSample = 24;
            fmtEx.containerSize = 24;
            fmtEx.representation = SL_ANDROID_PCM_REPRESENTATION_SIGNED_INT;
        } else {
            fmtEx.bitsPerSample = 32;
            fmtEx.containerSize = 32;
            fmtEx.representation = SL_ANDROID_PCM_REPRESENTATION_SIGNED_INT;
        }
        SLDataSource audioSrc = {&locBq, &fmtEx};
        if ((*gSlEngineItf)->CreateAudioPlayer(gSlEngineItf, &gSlPlayerObj, &audioSrc, &audioSnk, 2, ids, req) == SL_RESULT_SUCCESS &&
            (*gSlPlayerObj)->Realize(gSlPlayerObj, SL_BOOLEAN_FALSE) == SL_RESULT_SUCCESS) {
            opened = true;
            gSlActiveFormat = reqFmt;
            gSlActiveRate = sr;
        } else {
            if (gSlPlayerObj) {
                (*gSlPlayerObj)->Destroy(gSlPlayerObj);
                gSlPlayerObj = nullptr;
            }
        }
    }
#endif

    if (!opened) {
        SLDataFormat_PCM fmtPcm = {
            SL_DATAFORMAT_PCM,
            (SLuint32) ch,
            (SLuint32) sr * 1000U,
            SL_PCMSAMPLEFORMAT_FIXED_16,
            SL_PCMSAMPLEFORMAT_FIXED_16,
            chMask,
            SL_BYTEORDER_LITTLEENDIAN
        };
        SLDataSource audioSrc = {&locBq, &fmtPcm};
        if ((*gSlEngineItf)->CreateAudioPlayer(gSlEngineItf, &gSlPlayerObj, &audioSrc, &audioSnk, 2, ids, req) == SL_RESULT_SUCCESS &&
            (*gSlPlayerObj)->Realize(gSlPlayerObj, SL_BOOLEAN_FALSE) == SL_RESULT_SUCCESS) {
            opened = true;
            gSlActiveFormat = 1;
            gSlActiveRate = sr;
        }
    }

    if (!opened || !gSlPlayerObj) {
        closeOpenSlInternal();
        return JNI_FALSE;
    }

    if ((*gSlPlayerObj)->GetInterface(gSlPlayerObj, SL_IID_PLAY, &gSlPlayItf) != SL_RESULT_SUCCESS ||
        (*gSlPlayerObj)->GetInterface(gSlPlayerObj, SL_IID_ANDROIDSIMPLEBUFFERQUEUE, &gSlBufferQueue) != SL_RESULT_SUCCESS) {
        closeOpenSlInternal();
        return JNI_FALSE;
    }
    (*gSlPlayerObj)->GetInterface(gSlPlayerObj, SL_IID_VOLUME, &gSlVolumeItf);
    (*gSlBufferQueue)->RegisterCallback(gSlBufferQueue, auraSlBqCallback, nullptr);

    {
        std::lock_guard<std::mutex> qlock(gSlQueueMutex);
        gSlFreeSlots.clear();
        gSlInFlightSlots.clear();
        for (int i = 0; i < NUM_SL_BUFS; i++) {
            if ((int) gSlBufs[i].size() < SL_BUF_MAX_BYTES) gSlBufs[i].resize(SL_BUF_MAX_BYTES);
            gSlFreeSlots.push_back(i);
        }
    }

    (*gSlPlayItf)->SetPlayState(gSlPlayItf, SL_PLAYSTATE_PLAYING);
    return JNI_TRUE;
}

JNIEXPORT jint JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkWriteOpenSl(
        JNIEnv* env, jobject, jbyteArray data, jint sizeBytes) {
    if (!data || sizeBytes <= 0 || !gSlBufferQueue || gSlClosing.load()) return -1;
    jbyte* src = env->GetByteArrayElements(data, nullptr);
    if (!src) return -1;

    int totalWritten = 0;
    while (totalWritten < sizeBytes && !gSlClosing.load()) {
        int slot = -1;
        {
            std::unique_lock<std::mutex> qlock(gSlQueueMutex);
            gSlCv.wait_for(qlock, std::chrono::milliseconds(500), []() {
                return !gSlFreeSlots.empty() || gSlClosing.load();
            });
            if (gSlClosing.load()) break;
            if (gSlFreeSlots.empty()) continue;
            slot = gSlFreeSlots.front();
            gSlFreeSlots.pop_front();
        }
        int32_t chunk = std::min<int32_t>((int32_t)(sizeBytes - totalWritten), SL_BUF_MAX_BYTES);
        memcpy(gSlBufs[slot].data(), src + totalWritten, (size_t) chunk);
        {
            std::lock_guard<std::mutex> qlock(gSlQueueMutex);
            gSlInFlightSlots.push_back(slot);
        }
        SLresult res = (*gSlBufferQueue)->Enqueue(gSlBufferQueue, gSlBufs[slot].data(), (SLuint32) chunk);
        if (res != SL_RESULT_SUCCESS) {
            std::lock_guard<std::mutex> qlock(gSlQueueMutex);
            if (!gSlInFlightSlots.empty() && gSlInFlightSlots.back() == slot) {
                gSlInFlightSlots.pop_back();
            }
            gSlFreeSlots.push_back(slot);
            if (totalWritten == 0) totalWritten = -1;
            break;
        }
        totalWritten += chunk;
    }

    env->ReleaseByteArrayElements(data, src, JNI_ABORT);
    return totalWritten;
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkPauseOpenSl(JNIEnv*, jobject) {
    if (gSlPlayItf) (*gSlPlayItf)->SetPlayState(gSlPlayItf, SL_PLAYSTATE_PAUSED);
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkResumeOpenSl(JNIEnv*, jobject) {
    if (gSlPlayItf) (*gSlPlayItf)->SetPlayState(gSlPlayItf, SL_PLAYSTATE_PLAYING);
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkFlushOpenSl(JNIEnv*, jobject) {
    if (gSlBufferQueue) {
        (*gSlBufferQueue)->Clear(gSlBufferQueue);
        std::lock_guard<std::mutex> qlock(gSlQueueMutex);
        gSlInFlightSlots.clear();
        gSlFreeSlots.clear();
        for (int i = 0; i < NUM_SL_BUFS; i++) gSlFreeSlots.push_back(i);
        gSlCv.notify_all();
    }
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkCloseOpenSl(JNIEnv*, jobject) {
    std::lock_guard<std::mutex> lock(gSlLifecycleMutex);
    closeOpenSlInternal();
}

JNIEXPORT void JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkSetOpenSlVolume(JNIEnv*, jobject, jfloat vol) {
    if (!gSlVolumeItf) return;
    double v = std::max(0.0, std::min(1.0, (double) vol));
    SLmillibel mb = v <= 0.0001 ? SL_MILLIBEL_MIN : (SLmillibel) std::max((double) SL_MILLIBEL_MIN, std::min(0.0, 2000.0 * log10(v)));
    (*gSlVolumeItf)->SetVolumeLevel(gSlVolumeItf, mb);
}

JNIEXPORT jint JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkGetOpenSlSampleRate(JNIEnv*, jobject) {
    return gSlActiveRate;
}

JNIEXPORT jint JNICALL
Java_app_aurasub_hiresplayer_MainActivity_nativeNdkGetOpenSlFormat(JNIEnv*, jobject) {
    return gSlActiveFormat;
}

} // extern "C"
`;

fs.writeFileSync(path.join(cppDir, 'CMakeLists.txt'), cmakeListsTxt, 'utf8');
fs.writeFileSync(path.join(cppDir, 'auranativeaudio.cpp'), auraNativeAudioCpp, 'utf8');
console.log('Generated C++17 NDK audio engine (AAudio + OpenSL ES) at:', cppDir);

const appGradleKtsPath = path.join('android', 'app', 'build.gradle.kts');
const appGradlePath = fs.existsSync(path.join('android', 'app', 'build.gradle'))
  ? path.join('android', 'app', 'build.gradle')
  : appGradleKtsPath;
const isGradleKts = appGradlePath.endsWith('.kts');

if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  let gradleDirty = false;

  // Monotonically increment versionCode across ALL builds & fresh repos so Android PackageInstaller never rejects updates as downgrades
  const runNum = Math.max(1, parseInt(process.env.GITHUB_RUN_NUMBER || '1', 10) || 1);
  const appVersionCode = Math.max(
    100 + runNum,
    200000 + Math.floor((Date.now() - 1700000000000) / 10000)
  );
  const appVersionName = `1.0.${runNum}`;
  if (/\bversionCode\s*=?\s*\d+/.test(gradle)) {
    gradle = gradle.replace(
      /\bversionCode\s*=?\s*\d+/,
      isGradleKts ? `versionCode = ${appVersionCode}` : `versionCode ${appVersionCode}`
    );
    gradleDirty = true;
  }
  if (/\bversionName\s*=?\s*["'][^"']*["']/.test(gradle)) {
    gradle = gradle.replace(
      /\bversionName\s*=?\s*["'][^"']*["']/,
      isGradleKts ? `versionName = "${appVersionName}"` : `versionName "${appVersionName}"`
    );
    gradleDirty = true;
  }
  console.log(`Configured Android versionCode=${appVersionCode}, versionName="${appVersionName}" for in-place APK updates.`);

  // Persistent signing keystore (from secret or repo .github/keystore/aura-debug.p12)
  const customKeystore = process.env.AURA_KEYSTORE_PATH;
  if (customKeystore && fs.existsSync(customKeystore) && !gradle.includes('auraPersistent')) {
    if (!isGradleKts) {
      const signingBlock = [
        '    signingConfigs {',
        '        auraPersistent {',
        '            storeFile file(System.getenv("AURA_KEYSTORE_PATH"))',
        '            storePassword(System.getenv("AURA_KEYSTORE_PASS") ?: "android")',
        '            keyAlias(System.getenv("AURA_KEY_ALIAS") ?: "androiddebugkey")',
        '            keyPassword(System.getenv("AURA_KEY_PASS") ?: "android")',
        '        }',
        '    }',
      ].join('\n');
      gradle = gradle.replace(/\bandroid\s*\{/, (m) => `${m}\n${signingBlock}`);
      if (/\bbuildTypes\s*\{/.test(gradle)) {
        if (/\bdebug\s*\{/.test(gradle)) {
          gradle = gradle.replace(/(\bdebug\s*\{)/, '$1\n            signingConfig signingConfigs.auraPersistent');
        } else {
          gradle = gradle.replace(/\bbuildTypes\s*\{/, (m) => `${m}\n        debug {\n            signingConfig signingConfigs.auraPersistent\n        }`);
        }
        gradle = gradle.replace(/(\brelease\s*\{)/, '$1\n            signingConfig signingConfigs.auraPersistent');
      }
    } else {
      const signingBlockKts = [
        '    signingConfigs {',
        '        create("auraPersistent") {',
        '            storeFile = file(System.getenv("AURA_KEYSTORE_PATH"))',
        '            storePassword = System.getenv("AURA_KEYSTORE_PASS") ?: "android"',
        '            keyAlias = System.getenv("AURA_KEY_ALIAS") ?: "androiddebugkey"',
        '            keyPassword = System.getenv("AURA_KEY_PASS") ?: "android"',
        '        }',
        '    }',
      ].join('\n');
      gradle = gradle.replace(/\bandroid\s*\{/, (m) => `${m}\n${signingBlockKts}`);
      if (/\bbuildTypes\s*\{/.test(gradle)) {
        if (/\bdebug\s*\{/.test(gradle)) {
          gradle = gradle.replace(/(\bdebug\s*\{)/, '$1\n            signingConfig = signingConfigs.getByName("auraPersistent")');
        } else if (/\bgetByName\("debug"\)\s*\{/.test(gradle)) {
          gradle = gradle.replace(/(\bgetByName\("debug"\)\s*\{)/, '$1\n            signingConfig = signingConfigs.getByName("auraPersistent")');
        } else {
          gradle = gradle.replace(/\bbuildTypes\s*\{/, (m) => `${m}\n        getByName("debug") {\n            signingConfig = signingConfigs.getByName("auraPersistent")\n        }`);
        }
        if (/\bgetByName\("release"\)\s*\{/.test(gradle)) {
          gradle = gradle.replace(/(\bgetByName\("release"\)\s*\{)/, '$1\n            signingConfig = signingConfigs.getByName("auraPersistent")');
        } else {
          gradle = gradle.replace(/(\brelease\s*\{)/, '$1\n            signingConfig = signingConfigs.getByName("auraPersistent")');
        }
      }
    }
    gradleDirty = true;
    console.log(`Configured persistent signingConfig (auraPersistent) for debug & release in ${appGradlePath}.`);
  }

  if (!gradle.includes('CMakeLists.txt')) {
    const compareSemverDesc = (a, b) => {
      const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
      const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
      const len = Math.max(pa.length, pb.length);
      for (let i = 0; i < len; i++) {
        const diff = (pb[i] || 0) - (pa[i] || 0);
        if (diff !== 0) return diff;
      }
      return b.localeCompare(a);
    };

    const sdkDir = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '/usr/local/lib/android/sdk';
    let detectedNdk = '';
    let detectedCmake = '';
    let hasValidCmake = false;

    try {
      const ndkDir = path.join(sdkDir, 'ndk');
      if (fs.existsSync(ndkDir)) {
        const validNdks = fs.readdirSync(ndkDir)
          .filter((d) => /^\d/.test(d) && fs.existsSync(path.join(ndkDir, d, 'source.properties')))
          .sort(compareSemverDesc);
        if (validNdks.length > 0) detectedNdk = validNdks[0];
      }
      const cmakeDir = path.join(sdkDir, 'cmake');
      if (fs.existsSync(cmakeDir)) {
        const validCmakeDirs = fs.readdirSync(cmakeDir)
          .filter((d) => /^\d/.test(d) && (
            fs.existsSync(path.join(cmakeDir, d, 'bin', 'cmake')) ||
            fs.existsSync(path.join(cmakeDir, d, 'bin', 'cmake.exe'))
          ))
          .sort(compareSemverDesc);
        if (validCmakeDirs.length > 0) {
          detectedCmake = validCmakeDirs[0];
          hasValidCmake = true;
        }
      }
      if (!hasValidCmake && fs.existsSync('/usr/bin/cmake')) {
        hasValidCmake = true;
      }
    } catch {}

    if (detectedNdk && hasValidCmake) {
      const ndkLine = `    ndkVersion "${detectedNdk}"\n`;
      const cmakeVerLine = detectedCmake ? `            version "${detectedCmake}"\n` : '';
      const androidExtBlock = `${ndkLine}    externalNativeBuild {\n        cmake {\n            path "src/main/cpp/CMakeLists.txt"\n${cmakeVerLine}        }\n    }`;

      gradle = gradle.replace(/\bandroid\s*\{/, (m) => `${m}\n${androidExtBlock}`);
      gradle = gradle.replace(/\bdefaultConfig\s*\{/, (m) => `${m}\n        ndk {\n            abiFilters 'armeabi-v7a', 'arm64-v8a', 'x86_64'\n        }\n        externalNativeBuild {\n            cmake {\n                cppFlags "-O3 -std=c++17"\n                arguments "-DANDROID_STL=c++_static"\n            }\n        }`);
      gradleDirty = true;
      console.log(`Patched android/app/build.gradle with NDK (${detectedNdk}) & CMake (${detectedCmake || 'system'}).`);
    } else {
      console.warn(`Skipping externalNativeBuild in android/app/build.gradle (NDK=${detectedNdk || 'missing'}, CMake=${hasValidCmake ? (detectedCmake || 'system') : 'missing'}); Java AudioTrack/Hi-Res Direct driver remains active.`);
    }
  }

  if (gradleDirty) {
    fs.writeFileSync(appGradlePath, gradle, 'utf8');
  }
}

const javaDir = path.join('android', 'app', 'src', 'main', 'java', 'app', 'aurasub', 'hiresplayer');
fs.mkdirSync(javaDir, { recursive: true });

const mainActivityJava = `package app.aurasub.hiresplayer;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.pm.ServiceInfo;
import android.bluetooth.BluetoothA2dp;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadata;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.media.audiofx.BassBoost;
import android.media.audiofx.Equalizer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.LruCache;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.RandomAccessFile;
import java.lang.reflect.Method;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

public class MainActivity extends BridgeActivity {
    private static final String CHANNEL_ID = "aurasub_playback_channel";
    private static final int NOTIFICATION_ID = 2026;
    private static final int REQ_ALL_PERMS = 1001;
    private static final int REQ_NOTIF_PERM = 1002;
    private static final int REQ_STORAGE_PERM = 1003;

    private static final String ACTION_MEDIA_PREV = "app.aurasub.hiresplayer.ACTION_PREV";
    private static final String ACTION_MEDIA_PLAY_PAUSE = "app.aurasub.hiresplayer.ACTION_PLAY_PAUSE";
    private static final String ACTION_MEDIA_NEXT = "app.aurasub.hiresplayer.ACTION_NEXT";
    private static final String ACTION_MEDIA_CLOSE = "app.aurasub.hiresplayer.ACTION_CLOSE";

    public static volatile MainActivity activeInstance = null;
    public static volatile boolean widgetBridgeReady = false;
    private static volatile String pendingWidgetCommand = null;
    public static volatile MediaSession.Token sharedSessionToken = null;
    public static volatile String sharedTitle = "AURA Hi RES Müzik Çalar";
    public static volatile String sharedArtist = "Hi-Res Audio";
    public static volatile String sharedSpec = "24-Bit Lossless";
    public static volatile boolean sharedIsPlaying = false;
    public static volatile Bitmap sharedArtwork = null;
    public static volatile String sharedCoverUrl = "";

    private volatile BluetoothA2dp mBluetoothA2dp = null;
    private BluetoothAdapter mBluetoothAdapter = null;
    private MediaSession mediaSession = null;
    private BroadcastReceiver mediaActionReceiver = null;
    private BroadcastReceiver btCodecReceiver = null;
    private volatile String cachedBtCodecName = "";
    private volatile int cachedBtSampleRateHz = 0;
    private volatile int cachedBtBitsPerSample = 0;
    private volatile String cachedBtBitrateLabel = "";
    private volatile String cachedBtDeviceName = "";
    private volatile String lastBtStatusReason = "";
    private volatile String cachedCoverUrl = "";
    private volatile Bitmap cachedCoverBitmap = null;
    private final LruCache<String, Bitmap> coverBitmapCache = new LruCache<>(20);
    private final AtomicLong notifGeneration = new AtomicLong(0);
    private final AtomicLong widgetArtGeneration = new AtomicLong(0);
    private final Object libraryFileLock = new Object();
    private final Object dspLock = new Object();
    private PowerManager.WakeLock playbackWakeLock = null;
    private AudioFocusRequest activeAudioFocusRequest = null;
    private volatile boolean dspAudioDuckingEnabled = true;
    private volatile float dspAudioDuckingFactor = 0.20f;
    private volatile float focusDuckGain = 1.0f;
    private volatile boolean pausedByAudioFocus = false;
    private volatile boolean pausedByDopDuck = false;
    private final Handler audioFocusHandler = new Handler(Looper.getMainLooper());
    private Runnable focusRampRunnable = null;

    private float getEffectivePlaybackVolume() {
        if (nativeDsdDopLocked) {
            return 1.0f;
        }
        return Math.max(0f, Math.min(1f, nativeVolume * focusDuckGain));
    }

    private void applyEffectiveOutputVolumeNow() {
        float effVol = getEffectivePlaybackVolume();
        if (NATIVE_CPP_LOADED && "opensles".equals(activeOutputDriverKind)) {
            try { nativeNdkSetOpenSlVolume(effVol); } catch (Throwable ignored) {}
        }
        AudioTrack tr = currentAudioTrack;
        if (tr != null) {
            try { tr.setVolume(effVol); } catch (Exception ignored) {}
        }
        MediaPlayer mp = fallbackMediaPlayer;
        if (usingFallbackMediaPlayer && mp != null) {
            try { mp.setVolume(effVol, effVol); } catch (Exception ignored) {}
        }
    }

    private void cancelFocusRamp() {
        if (focusRampRunnable != null) {
            audioFocusHandler.removeCallbacks(focusRampRunnable);
            focusRampRunnable = null;
        }
    }

    private void rampFocusDuckGain(final float targetGain, final int durationMs) {
        audioFocusHandler.post(() -> {
            cancelFocusRamp();
            final float startGain = focusDuckGain;
            final float clampedTarget = Math.max(0.05f, Math.min(1.0f, targetGain));
            if (durationMs <= 0 || Math.abs(clampedTarget - startGain) < 0.005f) {
                focusDuckGain = clampedTarget;
                applyEffectiveOutputVolumeNow();
                return;
            }
            final long startTime = android.os.SystemClock.uptimeMillis();
            focusRampRunnable = new Runnable() {
                @Override
                public void run() {
                    long elapsed = android.os.SystemClock.uptimeMillis() - startTime;
                    float t = Math.min(1.0f, elapsed / (float) durationMs);
                    // Smoothstep easing for natural fade in/out
                    float eased = t * t * (3.0f - 2.0f * t);
                    focusDuckGain = startGain + (clampedTarget - startGain) * eased;
                    applyEffectiveOutputVolumeNow();
                    if (t < 1.0f) {
                        audioFocusHandler.postDelayed(this, 16L);
                    } else {
                        focusRampRunnable = null;
                    }
                }
            };
            audioFocusHandler.post(focusRampRunnable);
        });
    }

    private final AudioManager.OnAudioFocusChangeListener audioFocusChangeListener =
            focusChange -> handleAudioFocusChange(focusChange);

    private void handleAudioFocusChange(int focusChange) {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
            if (nativeDsdDopLocked) {
                // DSD DoP must remain bit-exact; pause instead of scaling samples to avoid digital crackling
                if (sharedIsPlaying || nativePlaying) {
                    pausedByDopDuck = true;
                    cancelFocusRamp();
                    dispatchMediaCommandToJs("pause", 0.0);
                }
            } else if (dspAudioDuckingEnabled) {
                rampFocusDuckGain(dspAudioDuckingFactor, 250);
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            cancelFocusRamp();
            if (sharedIsPlaying || nativePlaying) {
                pausedByAudioFocus = true;
                dispatchMediaCommandToJs("pause", 0.0);
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_GAIN) {
            if (pausedByDopDuck || pausedByAudioFocus) {
                pausedByDopDuck = false;
                pausedByAudioFocus = false;
                focusDuckGain = 1.0f;
                applyEffectiveOutputVolumeNow();
                dispatchMediaCommandToJs("play", 0.0);
            } else if (focusDuckGain < 0.995f) {
                rampFocusDuckGain(1.0f, 500);
            }
        } else if (focusChange == AudioManager.AUDIOFOCUS_LOSS) {
            pausedByDopDuck = false;
            pausedByAudioFocus = false;
            cancelFocusRamp();
            focusDuckGain = 1.0f;
            applyEffectiveOutputVolumeNow();
            if (sharedIsPlaying || nativePlaying) {
                dispatchMediaCommandToJs("pause", 0.0);
            }
        }
    }

    private static final boolean NATIVE_CPP_LOADED;
    static {
        boolean loaded = false;
        try {
            System.loadLibrary("auranativeaudio");
            loaded = true;
        } catch (Throwable ignored) {}
        NATIVE_CPP_LOADED = loaded;
    }

    private native boolean nativeNdkHasAAudio();
    private native boolean nativeNdkOpenAAudio(int sampleRate, int channels, int aaFormat, int deviceId, int perfMode);
    private native int nativeNdkWriteAAudio(byte[] data, int offsetBytes, int numFrames);
    private native void nativeNdkPauseAAudio();
    private native void nativeNdkResumeAAudio();
    private native void nativeNdkFlushAAudio();
    private native void nativeNdkCloseAAudio();
    private native int nativeNdkGetAAudioSampleRate();
    private native int nativeNdkGetAAudioFormat();

    private native boolean nativeNdkOpenOpenSl(int sampleRate, int channels, int reqFmt);
    private native int nativeNdkWriteOpenSl(byte[] data, int sizeBytes);
    private native void nativeNdkPauseOpenSl();
    private native void nativeNdkResumeOpenSl();
    private native void nativeNdkFlushOpenSl();
    private native void nativeNdkCloseOpenSl();
    private native void nativeNdkSetOpenSlVolume(float vol);
    private native int nativeNdkGetOpenSlSampleRate();
    private native int nativeNdkGetOpenSlFormat();

    // Native Direct Multi-Driver Player State (AAudio / OpenSL ES / Hi-Res / AudioTrack)
    private final Object playerLock = new Object();
    private Thread playbackThread = null;
    private volatile long playbackSessionSeq = 0L;
    private volatile boolean stopRequested = false;
    private volatile boolean nativeActive = false;
    private volatile boolean nativePlaying = false;
    private volatile boolean nativePaused = false;
    private volatile boolean nativeEnded = false;
    private volatile double nativeCurrentTimeSec = 0.0;
    private volatile double nativeDurationSec = 0.0;
    private volatile double pendingSeekSec = -1.0;
    private volatile float nativeVolume = 0.85f;
    private volatile int nativeSampleRate = 48000;
    private volatile int nativeSourceSampleRate = 48000;
    private volatile int nativeChannels = 2;
    private volatile int nativePcmBits = 24;
    private volatile String nativePcmEncodingLabel = "PCM 24-Bit";
    private volatile String dspOutputDriver = "audiotrack";
    private volatile String dspSampleFormatMode = "auto";
    private volatile String dspSampleRateMode = "follow";
    private volatile int dspTargetSampleRate = 96000;
    private volatile String dspPipeline64Mode = "disabled";
    private volatile int dspTargetBits = 24;
    private volatile String activeOutputDriverKind = "audiotrack";
    private volatile String nativeActiveDriver = "AudioTrack";
    private volatile String nativeSelectedFormatLabel = "Otomatik";
    private volatile String nativeUsedFormatLabel = "24 bit · 48.0 kHz";
    private volatile String nativeOutputFormatLabel = "24 bit PCM · 48.0 kHz";
    private volatile boolean nativePipeline64Active = false;
    private volatile String dspDsdMode = "auto";
    private volatile boolean nativeDsdActive = false;
    private volatile String nativeDsdFormatLabel = "";
    private volatile boolean nativeDsdDopLocked = false;
    private volatile boolean trackReconfigureRequested = false;

    private static final int[] DSD_BIT_REV = new int[256];
    private static final double[] DSD_BYTE_SUM_LUT = new double[256];
    static {
        for (int b = 0; b < 256; b++) {
            int rev = 0;
            double sum = 0.0;
            for (int bit = 0; bit < 8; bit++) {
                if ((b & (1 << bit)) != 0) {
                    rev |= (1 << (7 - bit));
                    sum += 1.0;
                } else {
                    sum -= 1.0;
                }
            }
            DSD_BIT_REV[b] = rev;
            DSD_BYTE_SUM_LUT[b] = sum;
        }
    }
    private volatile String nativeActiveDeviceName = "Android AudioTrack";
    private volatile String nativeActiveDeviceType = "Sistem Çıkışı";
    private volatile boolean nativeDirectBypassActive = false;
    private volatile String preferredRoute = "auto";
    private volatile AudioTrack currentAudioTrack = null;
    private volatile MediaPlayer fallbackMediaPlayer = null;
    private volatile BassBoost fallbackBassBoost = null;
    private volatile Equalizer fallbackEqualizer = null;
    private volatile boolean usingFallbackMediaPlayer = false;

    // Live PCM Metering Telemetry (no microphone permission needed)
    private volatile float meterLeftRms = 0f;
    private volatile float meterRightRms = 0f;
    private volatile float meterLeftPeak = 0f;
    private volatile float meterRightPeak = 0f;
    private volatile float meterSubEnergy = 0f;
    private volatile float lastSubBranchRms = 0f;
    private volatile float meterLimiterGrDb = 0f;
    private volatile float meterDrDb = 0f;
    private volatile float meterLufs = -70f;
    private final float[] meterSpectrum = new float[32];

    // Native Real-Time DSP Engine State (64-Bit / 32-Bit Pipeline, Subwoofer, Dynamic Bass, 10-Band EQ, PreAmp, Limiter)
    private static final double[] EQ_FREQS = {31.0, 63.0, 125.0, 250.0, 500.0, 1000.0, 2000.0, 4000.0, 8000.0, 16000.0};
    private volatile boolean dspSubEnabled = false;
    private volatile double dspSubGainDb = 8.0;
    private volatile double dspCutoffHz = 80.0;
    private volatile double dspResonanceQ = 1.1;
    private volatile boolean dspPhaseInvert = false;
    private volatile boolean dspDynamicBassEnabled = false;
    private volatile double dspDynamicBassLevel = 6.0;
    private volatile double dspDynamicBassPunch = 65.0;
    private volatile double dspDynamicThresholdDb = -18.0;
    private volatile double dspPreAmpDb = 0.0;
    private volatile boolean dspLimiterEnabled = true;
    private volatile boolean dspDolbyEnabled = false;
    private volatile String dspDolbyProfile = "music";
    private volatile double dspDolbySurround = 55.0;
    private volatile double dspDolbyDialogue = 25.0;
    private volatile double dspDolbyBass = 60.0;
    private volatile boolean dspDolbyVolumeLeveler = false;
    private volatile boolean dspDolbyIntelligentEq = true;
    private volatile boolean dspViperEnabled = false;
    private volatile boolean dspViperConvolverEnabled = false;
    private volatile String dspViperConvolverPreset = "studio_monitor";
    private volatile double dspViperConvolverMix = 35.0;
    private volatile boolean dspViperBassEnabled = false;
    private volatile String dspViperBassMode = "pure";
    private volatile double dspViperBassFreqHz = 55.0;
    private volatile double dspViperBassGainDb = 5.0;
    private volatile boolean dspViperClarityEnabled = false;
    private volatile String dspViperClarityMode = "xhifi";
    private volatile double dspViperClarityGainDb = 6.0;
    private volatile boolean dspViperFieldEnabled = false;
    private volatile double dspViperFieldDepth = 50.0;
    private volatile double dspViperFieldMidImage = 65.0;
    private volatile boolean dspViperDiffEnabled = false;
    private volatile double dspViperDiffDelayMs = 5.0;
    private volatile boolean dspViperDynamicEnabled = false;
    private volatile double dspViperDynamicStrength = 60.0;
    private volatile boolean dspViperTubeEnabled = false;
    private volatile boolean dspViperCureEnabled = false;
    private volatile boolean dspViperDynBassEnabled = false;
    private volatile double dspViperDynBassGainDb = 4.5;
    private volatile double dspViperDynBassPunch = 45.0;
    private volatile double dspViperDynBassCutoffHz = 75.0;
    private volatile String dspCrossfeedMode = "off";
    private volatile boolean dspDitherEnabled = true;
    private volatile boolean dspNoiseShapingEnabled = false;
    private volatile boolean dspSincResamplerEnabled = false;
    private volatile boolean dspMidSideEnabled = false;
    private volatile double dspMidGainDb = 0.0;
    private volatile double dspSideGainDb = 0.0;
    private final double[] dspEqGains = new double[10];
    private volatile boolean dspDirty = true;

    private int dspLastSampleRate = 0;
    private final Biquad dspSubLp1 = new Biquad();
    private final Biquad dspSubLp2 = new Biquad();
    private final Biquad dspDolbyBassShelf = new Biquad();
    private final Biquad dspDolbyDialoguePeak = new Biquad();
    private final Biquad dspDolbyAirShelf = new Biquad();
    private final Biquad dspViperBassShelf = new Biquad();
    private final Biquad dspViperBassPunchPeak = new Biquad();
    private final Biquad dspViperDynBassLp = new Biquad();
    private final Biquad dspViperClarityFilter = new Biquad();
    private final Biquad dspViperClarityAirFilter = new Biquad();
    private final Biquad dspViperDynamicLowShelf = new Biquad();
    private final Biquad dspViperDynamicHighShelf = new Biquad();
    private final Biquad dspViperCureFilter = new Biquad();
    private final Biquad[] dspEqBiquads = new Biquad[10];
    private double dspDynEnv = 0.0;
    private double dspDolbyLevelerEnv = 0.0;
    private double dspViperDynBassEnv = 0.0;
    private static final int VIPER_RING_SIZE = 16384;
    private static final int VIPER_RING_MASK = VIPER_RING_SIZE - 1;
    private final double[] dspViperConvRingL = new double[VIPER_RING_SIZE];
    private final double[] dspViperConvRingR = new double[VIPER_RING_SIZE];
    private final double[] dspViperDiffRingR = new double[VIPER_RING_SIZE];
    private int dspViperRingPos = 0;
    private double dspViperConvLpL = 0.0;
    private double dspViperConvLpR = 0.0;

    // Crossfeed (0.3 ms delay, 700 Hz LPF) State
    private final Biquad dspCrossfeedLpL = new Biquad();
    private final Biquad dspCrossfeedLpR = new Biquad();
    private static final int CROSSFEED_RING_SIZE = 1024;
    private static final int CROSSFEED_RING_MASK = CROSSFEED_RING_SIZE - 1;
    private final double[] dspCrossfeedRingL = new double[CROSSFEED_RING_SIZE];
    private final double[] dspCrossfeedRingR = new double[CROSSFEED_RING_SIZE];
    private int dspCrossfeedRingPos = 0;

    // TPDF Dithering & First-Order Noise Shaping State
    private long dspTpdfRngState = 0x9e3779b97f4a7c15L;
    private double dspDitherErrL = 0.0;
    private double dspDitherErrR = 0.0;

    // Sinc / Hermite Resampler Continuity State (16 history frames = 32 interleaved doubles)
    private static final int RESAMP_HIST_FRAMES = 16;
    private static final int RESAMP_HIST_DOUBLES = RESAMP_HIST_FRAMES * 2;
    private final double[] resampPrev = new double[RESAMP_HIST_DOUBLES];
    private double resampPhase = 0.0;

    {
        for (int i = 0; i < dspEqBiquads.length; i++) {
            dspEqBiquads[i] = new Biquad();
        }
    }

    private static final class Biquad {
        double b0 = 1.0, b1 = 0.0, b2 = 0.0, a1 = 0.0, a2 = 0.0;
        double z1L = 0.0, z2L = 0.0, z1R = 0.0, z2R = 0.0;

        void reset() {
            z1L = 0.0;
            z2L = 0.0;
            z1R = 0.0;
            z2R = 0.0;
        }

        void setLowPass(double sr, double freq, double q) {
            double f = Math.max(20.0, Math.min(freq, sr * 0.45));
            double qClamped = Math.max(0.3, Math.min(q, 12.0));
            double w0 = 2.0 * Math.PI * f / sr;
            double cosW0 = Math.cos(w0);
            double alpha = Math.sin(w0) / (2.0 * qClamped);
            double a0 = 1.0 + alpha;
            b0 = ((1.0 - cosW0) * 0.5) / a0;
            b1 = (1.0 - cosW0) / a0;
            b2 = ((1.0 - cosW0) * 0.5) / a0;
            a1 = (-2.0 * cosW0) / a0;
            a2 = (1.0 - alpha) / a0;
        }

        void setLowShelf(double sr, double freq, double gainDb) {
            if (Math.abs(gainDb) < 0.01) {
                b0 = 1.0; b1 = 0.0; b2 = 0.0; a1 = 0.0; a2 = 0.0;
                return;
            }
            double f = Math.max(20.0, Math.min(freq, sr * 0.45));
            double A = Math.pow(10.0, gainDb / 40.0);
            double w0 = 2.0 * Math.PI * f / sr;
            double cosW0 = Math.cos(w0);
            double sinW0 = Math.sin(w0);
            double alpha = sinW0 * 0.7071067811865475;
            double twoSqrtAAlpha = 2.0 * Math.sqrt(A) * alpha;
            double a0 = (A + 1.0) + (A - 1.0) * cosW0 + twoSqrtAAlpha;
            b0 = (A * ((A + 1.0) - (A - 1.0) * cosW0 + twoSqrtAAlpha)) / a0;
            b1 = (2.0 * A * ((A - 1.0) - (A + 1.0) * cosW0)) / a0;
            b2 = (A * ((A + 1.0) - (A - 1.0) * cosW0 - twoSqrtAAlpha)) / a0;
            a1 = (-2.0 * ((A - 1.0) + (A + 1.0) * cosW0)) / a0;
            a2 = ((A + 1.0) + (A - 1.0) * cosW0 - twoSqrtAAlpha) / a0;
        }

        void setHighShelf(double sr, double freq, double gainDb) {
            if (Math.abs(gainDb) < 0.01) {
                b0 = 1.0; b1 = 0.0; b2 = 0.0; a1 = 0.0; a2 = 0.0;
                return;
            }
            double f = Math.max(20.0, Math.min(freq, sr * 0.45));
            double A = Math.pow(10.0, gainDb / 40.0);
            double w0 = 2.0 * Math.PI * f / sr;
            double cosW0 = Math.cos(w0);
            double sinW0 = Math.sin(w0);
            double alpha = sinW0 * 0.7071067811865475;
            double twoSqrtAAlpha = 2.0 * Math.sqrt(A) * alpha;
            double a0 = (A + 1.0) - (A - 1.0) * cosW0 + twoSqrtAAlpha;
            b0 = (A * ((A + 1.0) + (A - 1.0) * cosW0 + twoSqrtAAlpha)) / a0;
            b1 = (-2.0 * A * ((A - 1.0) + (A + 1.0) * cosW0)) / a0;
            b2 = (A * ((A + 1.0) + (A - 1.0) * cosW0 - twoSqrtAAlpha)) / a0;
            a1 = (2.0 * ((A - 1.0) - (A + 1.0) * cosW0)) / a0;
            a2 = ((A + 1.0) - (A - 1.0) * cosW0 - twoSqrtAAlpha) / a0;
        }

        void setPeaking(double sr, double freq, double q, double gainDb) {
            if (Math.abs(gainDb) < 0.01) {
                b0 = 1.0; b1 = 0.0; b2 = 0.0; a1 = 0.0; a2 = 0.0;
                return;
            }
            double f = Math.max(20.0, Math.min(freq, sr * 0.45));
            double A = Math.pow(10.0, gainDb / 40.0);
            double w0 = 2.0 * Math.PI * f / sr;
            double cosW0 = Math.cos(w0);
            double alpha = Math.sin(w0) / (2.0 * Math.max(0.3, q));
            double a0 = 1.0 + alpha / A;
            b0 = (1.0 + alpha * A) / a0;
            b1 = (-2.0 * cosW0) / a0;
            b2 = (1.0 - alpha * A) / a0;
            a1 = (-2.0 * cosW0) / a0;
            a2 = (1.0 - alpha / A) / a0;
        }

        double processL(double in) {
            double out = b0 * in + z1L;
            z1L = b1 * in - a1 * out + z2L;
            z2L = b2 * in - a2 * out;
            return out;
        }

        double processR(double in) {
            double out = b0 * in + z1R;
            z1R = b1 * in - a1 * out + z2R;
            z2R = b2 * in - a2 * out;
            return out;
        }
    }

    private void resetAllDspFilters() {
        synchronized (dspLock) {
            dspSubLp1.reset();
            dspSubLp2.reset();
            dspDolbyBassShelf.reset();
            dspDolbyDialoguePeak.reset();
            dspDolbyAirShelf.reset();
            dspViperBassShelf.reset();
            dspViperBassPunchPeak.reset();
            dspViperDynBassLp.reset();
            dspViperClarityFilter.reset();
            dspViperClarityAirFilter.reset();
            dspViperDynamicLowShelf.reset();
            dspViperDynamicHighShelf.reset();
            dspViperCureFilter.reset();
            for (Biquad bq : dspEqBiquads) {
                bq.reset();
            }
            dspDynEnv = 0.0;
            dspDolbyLevelerEnv = 0.0;
            dspViperDynBassEnv = 0.0;
            dspViperConvLpL = 0.0;
            dspViperConvLpR = 0.0;
            dspViperRingPos = 0;
            java.util.Arrays.fill(dspViperConvRingL, 0.0);
            java.util.Arrays.fill(dspViperConvRingR, 0.0);
            java.util.Arrays.fill(dspViperDiffRingR, 0.0);
            dspCrossfeedLpL.reset();
            dspCrossfeedLpR.reset();
            java.util.Arrays.fill(dspCrossfeedRingL, 0.0);
            java.util.Arrays.fill(dspCrossfeedRingR, 0.0);
            dspCrossfeedRingPos = 0;
            dspDitherErrL = 0.0;
            dspDitherErrR = 0.0;
            meterLimiterGrDb = 0f;
            lastSubBranchRms = 0f;
            java.util.Arrays.fill(resampPrev, 0.0);
            resampPhase = 0.0;
        }
    }

    private void refreshDspCoefficientsIfNeeded(int sampleRate) {
        synchronized (dspLock) {
            if (!dspDirty && dspLastSampleRate == sampleRate) return;
            dspLastSampleRate = sampleRate;
            dspDirty = false;
            double sr = Math.max(8000.0, (double) sampleRate);
            dspSubLp1.setLowPass(sr, dspCutoffHz, dspResonanceQ);
            dspSubLp2.setLowPass(sr, dspCutoffHz, dspResonanceQ);
            dspCrossfeedLpL.setLowPass(sr, 700.0, 0.707);
            dspCrossfeedLpR.setLowPass(sr, 700.0, 0.707);
            if (dspDolbyEnabled) {
                double bassNorm = Math.max(0.0, Math.min(100.0, dspDolbyBass)) / 100.0;
                double dlgNorm = Math.max(0.0, Math.min(100.0, dspDolbyDialogue)) / 100.0;
                double surroundNorm = Math.max(0.0, Math.min(100.0, dspDolbySurround)) / 100.0;
                double contourBass = 0.0;
                double contourMid = 0.0;
                double contourAir = 0.0;
                if (dspDolbyIntelligentEq) {
                    if ("movie".equals(dspDolbyProfile)) {
                        contourBass = 2.0; contourMid = 1.4; contourAir = 2.6;
                    } else if ("music".equals(dspDolbyProfile)) {
                        contourBass = 1.6; contourMid = 0.4; contourAir = 3.0;
                    } else if ("game".equals(dspDolbyProfile)) {
                        contourBass = 1.8; contourMid = 1.0; contourAir = 3.4;
                    } else if ("voice".equals(dspDolbyProfile)) {
                        contourBass = -2.2; contourMid = 2.4; contourAir = 1.2;
                    } else {
                        contourBass = 1.4; contourMid = 0.9; contourAir = 2.4;
                    }
                }
                dspDolbyBassShelf.setLowShelf(sr, 78.0, contourBass + bassNorm * 4.5);
                dspDolbyDialoguePeak.setPeaking(sr, 2400.0, 1.05, contourMid + dlgNorm * 5.2);
                dspDolbyAirShelf.setHighShelf(sr, 10500.0, contourAir + surroundNorm * 1.4);
            } else {
                dspDolbyBassShelf.setLowShelf(sr, 78.0, 0.0);
                dspDolbyDialoguePeak.setPeaking(sr, 2400.0, 1.05, 0.0);
                dspDolbyAirShelf.setHighShelf(sr, 10500.0, 0.0);
            }
            if (dspViperEnabled) {
                double vBassFreq = Math.max(40.0, Math.min(100.0, dspViperBassFreqHz));
                double vBassGain = dspViperBassEnabled ? Math.max(0.0, Math.min(16.0, dspViperBassGainDb)) : 0.0;
                if (!dspViperBassEnabled) {
                    dspViperBassShelf.setLowShelf(sr, vBassFreq, 0.0);
                    dspViperBassPunchPeak.setPeaking(sr, vBassFreq, 1.45, 0.0);
                } else if ("natural".equals(dspViperBassMode)) {
                    dspViperBassShelf.setLowShelf(sr, vBassFreq, vBassGain * 0.72);
                    dspViperBassPunchPeak.setPeaking(sr, vBassFreq * 0.92, 1.45, vBassGain * 0.25);
                } else if ("pure".equals(dspViperBassMode)) {
                    dspViperBassShelf.setLowShelf(sr, vBassFreq, vBassGain * 0.45);
                    dspViperBassPunchPeak.setPeaking(sr, vBassFreq * 1.15, 1.45, vBassGain * 0.65);
                } else {
                    dspViperBassShelf.setLowShelf(sr, vBassFreq, vBassGain * 0.92);
                    dspViperBassPunchPeak.setPeaking(sr, vBassFreq * 0.92, 1.45, vBassGain * 0.42);
                }

                double vClarityDb = dspViperClarityEnabled ? Math.max(0.0, Math.min(14.0, dspViperClarityGainDb)) : 0.0;
                if (!dspViperClarityEnabled) {
                    dspViperClarityFilter.setPeaking(sr, 3400.0, 1.1, 0.0);
                    dspViperClarityAirFilter.setHighShelf(sr, 9500.0, 0.0);
                } else if ("natural".equals(dspViperClarityMode)) {
                    dspViperClarityFilter.setPeaking(sr, 3600.0, 1.1, vClarityDb * 0.35);
                    dspViperClarityAirFilter.setHighShelf(sr, 9000.0, vClarityDb * 0.55);
                } else if ("ozone".equals(dspViperClarityMode)) {
                    dspViperClarityFilter.setPeaking(sr, 5200.0, 1.1, vClarityDb * 0.45);
                    dspViperClarityAirFilter.setHighShelf(sr, 11500.0, vClarityDb * 0.75);
                } else {
                    dspViperClarityFilter.setPeaking(sr, 2900.0, 1.1, vClarityDb * 0.62);
                    dspViperClarityAirFilter.setHighShelf(sr, 10000.0, vClarityDb * 0.58);
                }

                double dynStrength = dspViperDynamicEnabled ? (Math.max(0.0, Math.min(100.0, dspViperDynamicStrength)) / 100.0) : 0.0;
                dspViperDynamicLowShelf.setLowShelf(sr, 85.0, dynStrength * 3.8);
                dspViperDynamicHighShelf.setHighShelf(sr, 8200.0, dynStrength * 3.2);
                dspViperCureFilter.setPeaking(sr, 4600.0, 1.2, dspViperCureEnabled ? -1.8 : 0.0);
                double vDynBassCutoff = Math.max(45.0, Math.min(150.0, dspViperDynBassCutoffHz));
                dspViperDynBassLp.setLowPass(sr, vDynBassCutoff, 0.85);
            } else {
                dspViperBassShelf.setLowShelf(sr, 60.0, 0.0);
                dspViperBassPunchPeak.setPeaking(sr, 60.0, 1.45, 0.0);
                dspViperDynBassLp.setLowPass(sr, 85.0, 0.85);
                dspViperClarityFilter.setPeaking(sr, 3400.0, 1.1, 0.0);
                dspViperClarityAirFilter.setHighShelf(sr, 9500.0, 0.0);
                dspViperDynamicLowShelf.setLowShelf(sr, 85.0, 0.0);
                dspViperDynamicHighShelf.setHighShelf(sr, 8200.0, 0.0);
                dspViperCureFilter.setPeaking(sr, 4600.0, 1.2, 0.0);
            }
            for (int i = 0; i < 10; i++) {
                double gainDb = dspEqGains[i];
                if (i == 0) {
                    dspEqBiquads[i].setLowShelf(sr, EQ_FREQS[i], gainDb);
                } else if (i == 9) {
                    dspEqBiquads[i].setHighShelf(sr, EQ_FREQS[i], gainDb);
                } else {
                    dspEqBiquads[i].setPeaking(sr, EQ_FREQS[i], 1.4, gainDb);
                }
            }
        }
    }

    private int decodeBytesToStereoDouble(byte[] pcm, int sizeBytes, int srcEncoding, int srcChannels, double[] dstStereo) {
        if (pcm == null || sizeBytes <= 0 || srcChannels <= 0) return 0;
        int bps = (srcEncoding == AudioFormat.ENCODING_PCM_FLOAT || srcEncoding == 22) ? 4 : (srcEncoding == 21 ? 3 : 2);
        int srcFrameBytes = Math.max(bps, srcChannels * bps);
        int frameCount = sizeBytes / srcFrameBytes;
        if (frameCount <= 0) return 0;
        ByteBuffer sbb = ByteBuffer.wrap(pcm, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);

        for (int f = 0; f < frameCount; f++) {
            int base = f * srcFrameBytes;
            double l;
            double r;
            if (srcEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                l = sbb.getFloat(base);
                r = srcChannels > 1 ? sbb.getFloat(base + 4) : l;
            } else if (srcEncoding == 22) {
                l = sbb.getInt(base) / 2147483648.0;
                r = srcChannels > 1 ? (sbb.getInt(base + 4) / 2147483648.0) : l;
            } else if (srcEncoding == 21) {
                int vL = (pcm[base] & 0xFF) | ((pcm[base + 1] & 0xFF) << 8) | (pcm[base + 2] << 16);
                l = vL / 8388608.0;
                if (srcChannels > 1) {
                    int offR = base + 3;
                    int vR = (pcm[offR] & 0xFF) | ((pcm[offR + 1] & 0xFF) << 8) | (pcm[offR + 2] << 16);
                    r = vR / 8388608.0;
                } else {
                    r = l;
                }
            } else {
                l = sbb.getShort(base) / 32768.0;
                r = srcChannels > 1 ? (sbb.getShort(base + 2) / 32768.0) : l;
            }
            dstStereo[f * 2] = l;
            dstStereo[f * 2 + 1] = r;
        }
        return frameCount;
    }

    private int resampleStereoDouble(
            double[] inStereo,
            int inFrames,
            int inRate,
            int outRate,
            double[] extScratch,
            double[] outStereo
    ) {
        if (inFrames <= 0) return 0;
        if (inRate <= 0 || outRate <= 0 || inRate == outRate) {
            System.arraycopy(inStereo, 0, outStereo, 0, inFrames * 2);
            return inFrames;
        }

        // Build contiguous extended array: RESAMP_HIST_FRAMES history frames + inFrames current frames
        System.arraycopy(resampPrev, 0, extScratch, 0, RESAMP_HIST_DOUBLES);
        System.arraycopy(inStereo, 0, extScratch, RESAMP_HIST_DOUBLES, inFrames * 2);

        double step = (double) inRate / (double) outRate;
        double p = resampPhase;
        int outIdx = 0;
        int maxOutFrames = (outStereo.length / 2) - 1;
        final boolean useSinc = dspSincResamplerEnabled;

        if (useSinc) {
            final int halfW = 8;
            final double fc = step > 1.0 ? (0.45 / step) : 0.45;
            final double twoPiOverM = (2.0 * Math.PI) / (2.0 * halfW);
            while ((int) Math.floor(p) + halfW < inFrames && outIdx < maxOutFrames) {
                double ep = p + RESAMP_HIST_FRAMES;
                int i0 = (int) Math.floor(ep);
                if (i0 < halfW - 1) {
                    p += step;
                    continue;
                }
                double accL = 0.0;
                double accR = 0.0;
                double wSum = 0.0;
                for (int k = -halfW + 1; k <= halfW; k++) {
                    int idx = i0 + k;
                    if (idx < 0 || idx >= RESAMP_HIST_FRAMES + inFrames) continue;
                    double x = ep - idx;
                    double winArg = x + halfW;
                    double sincVal;
                    if (Math.abs(x) < 1e-7) {
                        sincVal = 2.0 * fc;
                    } else {
                        double pix = Math.PI * x;
                        sincVal = Math.sin(2.0 * fc * pix) / pix;
                    }
                    double w = 0.42 - 0.5 * Math.cos(twoPiOverM * winArg) + 0.08 * Math.cos(2.0 * twoPiOverM * winArg);
                    double coeff = sincVal * w;
                    accL += extScratch[idx * 2] * coeff;
                    accR += extScratch[idx * 2 + 1] * coeff;
                    wSum += coeff;
                }
                double invW = Math.abs(wSum) > 1e-9 ? (1.0 / wSum) : 1.0;
                outStereo[outIdx * 2] = accL * invW;
                outStereo[outIdx * 2 + 1] = accR * invW;
                outIdx++;
                p += step;
            }
            resampPhase = Math.max(-halfW, p - inFrames);
        } else {
            while ((int) Math.floor(p) + 2 < inFrames && outIdx < maxOutFrames) {
                double ep = p + RESAMP_HIST_FRAMES;
                int i0 = (int) Math.floor(ep);
                if (i0 < 1) {
                    p += step;
                    continue;
                }
                double mu = ep - i0;
                int idx0 = (i0 - 1) * 2;
                int idx1 = i0 * 2;
                int idx2 = (i0 + 1) * 2;
                int idx3 = (i0 + 2) * 2;

                // Left channel 4-point Hermite / Catmull-Rom cubic interpolation
                double y0L = extScratch[idx0];
                double y1L = extScratch[idx1];
                double y2L = extScratch[idx2];
                double y3L = extScratch[idx3];
                double c1L = 0.5 * (y2L - y0L);
                double c2L = y0L - 2.5 * y1L + 2.0 * y2L - 0.5 * y3L;
                double c3L = 0.5 * (y3L - y0L) + 1.5 * (y1L - y2L);
                outStereo[outIdx * 2] = ((c3L * mu + c2L) * mu + c1L) * mu + y1L;

                // Right channel 4-point Hermite / Catmull-Rom cubic interpolation
                double y0R = extScratch[idx0 + 1];
                double y1R = extScratch[idx1 + 1];
                double y2R = extScratch[idx2 + 1];
                double y3R = extScratch[idx3 + 1];
                double c1R = 0.5 * (y2R - y0R);
                double c2R = y0R - 2.5 * y1R + 2.0 * y2R - 0.5 * y3R;
                double c3R = 0.5 * (y3R - y0R) + 1.5 * (y1R - y2R);
                outStereo[outIdx * 2 + 1] = ((c3R * mu + c2R) * mu + c1R) * mu + y1R;

                outIdx++;
                p += step;
            }
            resampPhase = Math.max(-2.0, p - inFrames);
        }

        int histStart = inFrames * 2;
        System.arraycopy(extScratch, histStart, resampPrev, 0, RESAMP_HIST_DOUBLES);
        return outIdx;
    }

    private void processStereoDoubleDsp(double[] stereo, int frameCount, int channels, int sampleRate) {
        if (stereo == null || frameCount <= 0) return;
        refreshDspCoefficientsIfNeeded(sampleRate);

        final boolean use64 = !"disabled".equals(dspPipeline64Mode);
        nativePipeline64Active = use64;

        final boolean subOn = dspSubEnabled;
        final double preAmpLin = Math.pow(10.0, dspPreAmpDb / 20.0);
        final double mainHeadroom = subOn ? 0.78 : 1.0;
        final double punchNorm = dspDynamicBassEnabled ? (dspDynamicBassPunch / 100.0) : 0.0;
        final double preDrive = 1.0 + punchNorm * 3.5;
        final double drive = 1.0 + punchNorm * 3.0;
        final double normTanh = punchNorm > 0.03 ? Math.tanh(drive) : 1.0;
        final double dynLevelLin = dspDynamicBassEnabled ? Math.pow(10.0, dspDynamicBassLevel / 20.0) : 1.0;
        final double subGainLin = subOn ? Math.pow(10.0, dspSubGainDb / 20.0) * (dspPhaseInvert ? -1.0 : 1.0) : 0.0;
        final double thresholdLin = Math.pow(10.0, dspDynamicThresholdDb / 20.0);
        final double ratio = 1.8 + punchNorm * 2.2;
        final boolean limiterOn = dspLimiterEnabled;

        final double sr = Math.max(8000.0, (double) sampleRate);
        final double attCoeff = 1.0 - Math.exp(-1.0 / (0.004 * sr));
        final double relCoeff = 1.0 - Math.exp(-1.0 / (0.090 * sr));

        final boolean dolbyOn = dspDolbyEnabled;
        final double dolbySurroundNorm = dolbyOn ? (Math.max(0.0, Math.min(100.0, dspDolbySurround)) / 100.0) : 0.0;
        final double dolbyWidth = dolbySurroundNorm * 0.42;
        final boolean dolbyLevelerOn = dolbyOn && dspDolbyVolumeLeveler;
        final double dolbyLvlThreshold = Math.pow(10.0, -21.0 / 20.0);
        final double dolbyLvlRatio = 3.2;
        final double dolbyLvlMakeup = 1.24;
        final double dolbyAttCoeff = 1.0 - Math.exp(-1.0 / (0.015 * sr));
        final double dolbyRelCoeff = 1.0 - Math.exp(-1.0 / (0.220 * sr));

        final boolean viperOn = dspViperEnabled;
        final boolean viperDynBassOn = viperOn && dspViperDynBassEnabled;
        final double viperDynBassGainDb = viperDynBassOn ? Math.max(0.0, Math.min(16.0, dspViperDynBassGainDb)) : 0.0;
        final double viperDynBassPunchNorm = viperDynBassOn ? (Math.max(0.0, Math.min(100.0, dspViperDynBassPunch)) / 100.0) : 0.0;
        final double viperDynBassDrive = 1.0 + viperDynBassPunchNorm * 2.8;
        final double viperDynBassNorm = viperDynBassPunchNorm >= 0.02 ? Math.tanh(viperDynBassDrive) : 1.0;
        final double viperDynBassThresh = Math.pow(10.0, -20.0 / 20.0);
        final double viperDynBassRatio = 2.0 + viperDynBassPunchNorm * 2.2;
        final double viperDynBassAttCoeff = 1.0 - Math.exp(-1.0 / (0.004 * sr));
        final double viperDynBassRelCoeff = 1.0 - Math.exp(-1.0 / (0.095 * sr));
        final double viperDynBassWetGain = (viperDynBassOn && viperDynBassGainDb > 0.0) ? Math.min(2.2, (Math.pow(10.0, viperDynBassGainDb / 20.0) - 1.0) * 0.55) : 0.0;
        final boolean viperTubeOn = viperOn && dspViperTubeEnabled;
        final double viperTubeNorm = Math.tanh(1.45);
        final boolean viperConvOn = viperOn && dspViperConvolverEnabled;
        final double viperConvMix = viperConvOn ? (Math.max(0.0, Math.min(100.0, dspViperConvolverMix)) / 100.0) : 0.0;
        final double viperDry = 1.0 - viperConvMix * 0.30;
        final double viperWet = viperConvMix * 0.45;
        final double viperConvDamp = "tube_preamp".equals(dspViperConvolverPreset) ? 0.35 : ("vinyl_master".equals(dspViperConvolverPreset) ? 0.42 : ("concert_hall".equals(dspViperConvolverPreset) ? 0.52 : 0.68));
        final int irTap1Ms = "concert_hall".equals(dspViperConvolverPreset) ? 14 : ("club_rig".equals(dspViperConvolverPreset) ? 9 : 4);
        final int irTap2Ms = "concert_hall".equals(dspViperConvolverPreset) ? 31 : ("club_rig".equals(dspViperConvolverPreset) ? 19 : 8);
        final int irTap1Samples = Math.max(1, Math.min(VIPER_RING_SIZE - 4, (int) Math.round(irTap1Ms * 0.001 * sr)));
        final int irTap2Samples = Math.max(2, Math.min(VIPER_RING_SIZE - 4, (int) Math.round(irTap2Ms * 0.001 * sr)));
        final boolean viperFieldOn = viperOn && dspViperFieldEnabled;
        final double viperWidth = viperFieldOn ? (Math.max(0.0, Math.min(100.0, dspViperFieldDepth)) / 100.0) * 0.45 : 0.0;
        final double viperMidScale = viperFieldOn ? (0.75 + (Math.max(0.0, Math.min(100.0, dspViperFieldMidImage)) / 100.0) * 0.45) : 1.0;
        final double viperCrossfeed = (viperOn && dspViperCureEnabled) ? 0.14 : 0.0;
        final double viperDirect = 0.5 * (viperMidScale + 1.0 + viperWidth) * (1.0 - viperCrossfeed * 0.45);
        final double viperCross = 0.5 * (viperMidScale - 1.0 - viperWidth) + viperCrossfeed * 0.45;
        final int viperDiffSamples = (viperOn && dspViperDiffEnabled) ? Math.max(1, Math.min(VIPER_RING_SIZE - 4, (int) Math.round(Math.max(2.0, Math.min(20.0, dspViperDiffDelayMs)) * 0.001 * sr))) : 0;

        final String cfMode = dspCrossfeedMode != null ? dspCrossfeedMode : "off";
        final boolean cfOn = channels > 1 && !"off".equals(cfMode);
        final double cfDirect = "studio".equals(cfMode) ? 0.85 : ("bs2b".equals(cfMode) ? 0.89 : ("light".equals(cfMode) ? 0.94 : 1.0));
        final double cfCross = "studio".equals(cfMode) ? 0.42 : ("bs2b".equals(cfMode) ? 0.31 : ("light".equals(cfMode) ? 0.18 : 0.0));
        final int cfDelaySamples = cfOn ? Math.max(1, Math.min(CROSSFEED_RING_SIZE - 4, (int) Math.round(0.0003 * sr))) : 0;

        final boolean msOn = channels > 1 && dspMidSideEnabled;
        final double msMidLin = msOn ? Math.pow(10.0, Math.max(-12.0, Math.min(12.0, dspMidGainDb)) / 20.0) : 1.0;
        final double msSideLin = msOn ? Math.pow(10.0, Math.max(-12.0, Math.min(12.0, dspSideGainDb)) / 20.0) : 1.0;

        double subSqSum = 0.0;
        double leftSq = 0.0;
        double rightSq = 0.0;
        float lPeak = 0f;
        float rPeak = 0f;
        float frameMinGrDb = 0f;
        int meterStep = Math.max(1, frameCount / 96);
        int meterSamples = 0;

        for (int f = 0; f < frameCount; f++) {
            double inL = stereo[f * 2];
            double inR = stereo[f * 2 + 1];

            if (!use64) {
                inL = (float) inL;
                inR = (float) inR;
            }

            double eqL = inL * preAmpLin;
            double eqR = inR * preAmpLin;
            for (int b = 0; b < 10; b++) {
                Biquad bq = dspEqBiquads[b];
                eqL = bq.processL(eqL);
                eqR = channels > 1 ? bq.processR(eqR) : eqL;
            }
            if (!use64) {
                eqL = (float) eqL;
                eqR = (float) eqR;
            }

            double outL = eqL * mainHeadroom;
            double outR = eqR * mainHeadroom;

            if (subOn) {
                double subL = dspSubLp2.processL(dspSubLp1.processL(eqL));
                double subR = channels > 1 ? dspSubLp2.processR(dspSubLp1.processR(eqR)) : subL;

                if (punchNorm > 0.03) {
                    double dL = Math.max(-1.5, Math.min(1.5, subL * preDrive));
                    subL = Math.tanh(dL * drive + 0.22 * punchNorm * dL * dL) / normTanh;
                    if (channels > 1) {
                        double dR = Math.max(-1.5, Math.min(1.5, subR * preDrive));
                        subR = Math.tanh(dR * drive + 0.22 * punchNorm * dR * dR) / normTanh;
                    } else {
                        subR = subL;
                    }
                }

                double envIn = Math.max(Math.abs(subL), Math.abs(subR));
                dspDynEnv += (envIn > dspDynEnv ? attCoeff : relCoeff) * (envIn - dspDynEnv);
                double compGain = 1.0;
                if (dspDynEnv > thresholdLin && dspDynEnv > 1e-6) {
                    double overDb = 20.0 * Math.log10(dspDynEnv / thresholdLin);
                    double reducedDb = overDb * (1.0 - 1.0 / ratio);
                    compGain = Math.pow(10.0, -reducedDb / 20.0);
                }

                double subOutL = subL * compGain * dynLevelLin * subGainLin;
                double subOutR = subR * compGain * dynLevelLin * subGainLin;
                subSqSum += 0.5 * (subOutL * subOutL + subOutR * subOutR);

                outL += subOutL;
                outR += subOutR;
            }

            if (dolbyOn) {
                outL = dspDolbyAirShelf.processL(dspDolbyDialoguePeak.processL(dspDolbyBassShelf.processL(outL)));
                outR = dspDolbyAirShelf.processR(dspDolbyDialoguePeak.processR(dspDolbyBassShelf.processR(outR)));

                if (dolbyWidth > 0.001 && channels > 1) {
                    double wideL = (1.0 + dolbyWidth) * outL - dolbyWidth * outR;
                    double wideR = (1.0 + dolbyWidth) * outR - dolbyWidth * outL;
                    outL = wideL;
                    outR = wideR;
                }

                if (dolbyLevelerOn) {
                    double lvlIn = Math.max(Math.abs(outL), Math.abs(outR));
                    dspDolbyLevelerEnv += (lvlIn > dspDolbyLevelerEnv ? dolbyAttCoeff : dolbyRelCoeff) * (lvlIn - dspDolbyLevelerEnv);
                    double lvlGain = 1.0;
                    if (dspDolbyLevelerEnv > dolbyLvlThreshold && dspDolbyLevelerEnv > 1e-6) {
                        double overDb = 20.0 * Math.log10(dspDolbyLevelerEnv / dolbyLvlThreshold);
                        double reducedDb = overDb * (1.0 - 1.0 / dolbyLvlRatio);
                        lvlGain = Math.pow(10.0, -reducedDb / 20.0);
                    }
                    outL *= lvlGain * dolbyLvlMakeup;
                    outR *= lvlGain * dolbyLvlMakeup;
                }
            }

            if (viperOn) {
                outL = dspViperBassPunchPeak.processL(dspViperBassShelf.processL(outL));
                outR = dspViperBassPunchPeak.processR(dspViperBassShelf.processR(outR));

                if (viperDynBassWetGain > 0.0001) {
                    double vbL = dspViperDynBassLp.processL(outL);
                    double vbR = channels > 1 ? dspViperDynBassLp.processR(outR) : vbL;
                    if (viperDynBassPunchNorm >= 0.02) {
                        double cL = Math.max(-1.0, Math.min(1.0, vbL));
                        vbL = Math.tanh(cL * viperDynBassDrive + 0.2 * viperDynBassPunchNorm * cL * cL) / viperDynBassNorm;
                        if (channels > 1) {
                            double cR = Math.max(-1.0, Math.min(1.0, vbR));
                            vbR = Math.tanh(cR * viperDynBassDrive + 0.2 * viperDynBassPunchNorm * cR * cR) / viperDynBassNorm;
                        } else {
                            vbR = vbL;
                        }
                    }
                    double vbIn = Math.max(Math.abs(vbL), Math.abs(vbR));
                    dspViperDynBassEnv += (vbIn > dspViperDynBassEnv ? viperDynBassAttCoeff : viperDynBassRelCoeff) * (vbIn - dspViperDynBassEnv);
                    double vbCompGain = 1.0;
                    if (dspViperDynBassEnv > viperDynBassThresh && dspViperDynBassEnv > 1e-6) {
                        double overDb = 20.0 * Math.log10(dspViperDynBassEnv / viperDynBassThresh);
                        double reducedDb = overDb * (1.0 - 1.0 / viperDynBassRatio);
                        vbCompGain = Math.pow(10.0, -reducedDb / 20.0);
                    }
                    outL += vbL * vbCompGain * viperDynBassWetGain;
                    outR += vbR * vbCompGain * viperDynBassWetGain;
                }

                outL = dspViperCureFilter.processL(dspViperDynamicHighShelf.processL(dspViperDynamicLowShelf.processL(
                    dspViperClarityAirFilter.processL(dspViperClarityFilter.processL(outL))
                )));
                outR = dspViperCureFilter.processR(dspViperDynamicHighShelf.processR(dspViperDynamicLowShelf.processR(
                    dspViperClarityAirFilter.processR(dspViperClarityFilter.processR(outR))
                )));

                if (viperTubeOn) {
                    double tL = Math.max(-1.2, Math.min(1.2, outL));
                    outL = Math.tanh(tL * 1.45 + 0.14 * tL * tL - 0.04 * tL * tL * tL) / viperTubeNorm;
                    double tR = Math.max(-1.2, Math.min(1.2, outR));
                    outR = Math.tanh(tR * 1.45 + 0.14 * tR * tR - 0.04 * tR * tR * tR) / viperTubeNorm;
                }

                int wPos = dspViperRingPos & VIPER_RING_MASK;
                dspViperConvRingL[wPos] = outL;
                dspViperConvRingR[wPos] = outR;

                if (viperConvOn) {
                    double rL1 = dspViperConvRingL[(wPos - irTap1Samples) & VIPER_RING_MASK];
                    double rR1 = dspViperConvRingR[(wPos - irTap1Samples) & VIPER_RING_MASK];
                    double rL2 = dspViperConvRingL[(wPos - irTap2Samples) & VIPER_RING_MASK];
                    double rR2 = dspViperConvRingR[(wPos - irTap2Samples) & VIPER_RING_MASK];
                    double rawRefL = 0.65 * rL1 + 0.35 * rR2;
                    double rawRefR = 0.65 * rR1 + 0.35 * rL2;
                    dspViperConvLpL += viperConvDamp * (rawRefL - dspViperConvLpL);
                    dspViperConvLpR += viperConvDamp * (rawRefR - dspViperConvLpR);
                    outL = outL * viperDry + dspViperConvLpL * viperWet;
                    outR = outR * viperDry + dspViperConvLpR * viperWet;
                }

                if (channels > 1) {
                    double mL = viperDirect * outL + viperCross * outR;
                    double mR = viperDirect * outR + viperCross * outL;
                    dspViperDiffRingR[wPos] = mR;
                    outL = mL;
                    outR = viperDiffSamples > 0 ? dspViperDiffRingR[(wPos - viperDiffSamples) & VIPER_RING_MASK] : mR;
                }

                dspViperRingPos = (dspViperRingPos + 1) & VIPER_RING_MASK;
            }

            if (cfOn) {
                int cw = dspCrossfeedRingPos & CROSSFEED_RING_MASK;
                double lpL = dspCrossfeedLpL.processL(outL);
                double lpR = dspCrossfeedLpR.processR(outR);
                dspCrossfeedRingL[cw] = lpL;
                dspCrossfeedRingR[cw] = lpR;
                int cr = (cw - cfDelaySamples) & CROSSFEED_RING_MASK;
                double dL = dspCrossfeedRingL[cr];
                double dR = dspCrossfeedRingR[cr];
                dspCrossfeedRingPos = (cw + 1) & CROSSFEED_RING_MASK;
                outL = outL * cfDirect + dR * cfCross;
                outR = outR * cfDirect + dL * cfCross;
            }

            if (msOn) {
                double mid = 0.5 * (outL + outR) * msMidLin;
                double side = 0.5 * (outL - outR) * msSideLin;
                outL = mid + side;
                outR = mid - side;
            }

            if (limiterOn) {
                double aL = Math.abs(outL);
                if (aL > 0.85) {
                    double limitedL = 0.85 + 0.14 * Math.tanh((aL - 0.85) / 0.15);
                    double grL = 20.0 * Math.log10(Math.max(1e-6, limitedL) / aL);
                    if (grL < frameMinGrDb) frameMinGrDb = (float) Math.max(-24.0, grL);
                    outL = Math.signum(outL) * limitedL;
                }
                double aR = Math.abs(outR);
                if (aR > 0.85) {
                    double limitedR = 0.85 + 0.14 * Math.tanh((aR - 0.85) / 0.15);
                    double grR = 20.0 * Math.log10(Math.max(1e-6, limitedR) / aR);
                    if (grR < frameMinGrDb) frameMinGrDb = (float) Math.max(-24.0, grR);
                    outR = Math.signum(outR) * limitedR;
                }
            }

            outL = Math.max(-0.999, Math.min(0.999, outL));
            outR = Math.max(-0.999, Math.min(0.999, outR));

            if (!use64) {
                outL = (float) outL;
                outR = (float) outR;
            }

            stereo[f * 2] = outL;
            stereo[f * 2 + 1] = outR;

            if (f % meterStep == 0) {
                float al = (float) Math.abs(outL);
                float ar = (float) Math.abs(outR);
                leftSq += al * al;
                rightSq += ar * ar;
                if (al > lPeak) lPeak = al;
                if (ar > rPeak) rPeak = ar;
                meterSamples++;
            }
        }

        lastSubBranchRms = subOn ? (float) Math.min(1.2, Math.sqrt(subSqSum / frameCount)) : 0f;
        if (!limiterOn) {
            meterLimiterGrDb = 0f;
        } else if (frameMinGrDb < meterLimiterGrDb) {
            meterLimiterGrDb = frameMinGrDb;
        } else {
            meterLimiterGrDb = meterLimiterGrDb * 0.72f + frameMinGrDb * 0.28f;
            if (Math.abs(meterLimiterGrDb) < 0.05f) meterLimiterGrDb = 0f;
        }
        if (meterSamples > 0) {
            float lRms = (float) Math.sqrt(leftSq / meterSamples);
            float rRms = (float) Math.sqrt(rightSq / meterSamples);
            meterLeftRms = Math.min(1.0f, lRms * 1.45f);
            meterRightRms = Math.min(1.0f, rRms * 1.45f);
            meterLeftPeak = Math.min(1.2f, lPeak);
            meterRightPeak = Math.min(1.2f, rPeak);
            double meanSqSum = Math.max(1e-10, (double) lRms * lRms + (double) rRms * rRms);
            float rawLufs = (float) Math.max(-70.0, -0.691 + 10.0 * Math.log10(meanSqSum));
            double avgRms = Math.sqrt(meanSqSum * 0.5);
            double peakVal = Math.max(lPeak, rPeak);
            float rawDr = (avgRms > 1e-4 && peakVal > avgRms)
                    ? (float) Math.min(24.0, Math.max(0.0, 20.0 * Math.log10(peakVal / avgRms)))
                    : 0f;
            meterLufs = meterLufs <= -65f ? rawLufs : meterLufs * 0.65f + rawLufs * 0.35f;
            meterDrDb = meterDrDb <= 0.1f ? rawDr : meterDrDb * 0.78f + rawDr * 0.22f;
            float rawSub = dspSubEnabled ? Math.min(1.0f, lastSubBranchRms * 1.25f) : Math.min(1.0f, (lRms + rRms) * 0.65f);
            meterSubEnergy = meterSubEnergy * 0.45f + rawSub * 0.55f;

            float energy = Math.min(1.0f, (lRms + rRms) * 0.85f);
            for (int i = 0; i < meterSpectrum.length; i++) {
                float lowBoost = i < 5 && dspSubEnabled ? Math.min(1.6f, 1.0f + lastSubBranchRms * 1.4f) : 1.0f;
                float rolloff = 1.0f - (i / (float) meterSpectrum.length) * 0.62f;
                float mod = (float) (0.78 + 0.22 * Math.sin(i * 0.85 + nativeCurrentTimeSec * 9.0));
                float target = Math.min(255f, energy * 245f * rolloff * mod * lowBoost);
                meterSpectrum[i] = meterSpectrum[i] * 0.45f + target * 0.55f;
            }
        }
    }

    private double nextTpdfUnit() {
        long x = dspTpdfRngState;
        x ^= x >>> 12;
        x ^= x << 25;
        x ^= x >>> 27;
        dspTpdfRngState = x;
        long r1 = (x * 0x2545F4914F6CDD1DL) >>> 40;
        x ^= x >>> 12;
        x ^= x << 25;
        x ^= x >>> 27;
        dspTpdfRngState = x;
        long r2 = (x * 0x2545F4914F6CDD1DL) >>> 40;
        double u1 = r1 * (1.0 / 16777216.0);
        double u2 = r2 * (1.0 / 16777216.0);
        return (u1 + u2) - 1.0;
    }

    private int encodeStereoDoubleToTarget(
            double[] stereo,
            int frameCount,
            int channels,
            int encoding,
            boolean isQ8_24,
            double softwareVol,
            byte[] dstBytes,
            float[] dstFloat
    ) {
        int outCh = Math.max(1, Math.min(2, channels));
        ByteBuffer bb = ByteBuffer.wrap(dstBytes).order(ByteOrder.LITTLE_ENDIAN);
        int byteOff = 0;
        final boolean ditherOn = dspDitherEnabled;
        final boolean shapeOn = ditherOn && dspNoiseShapingEnabled;
        final double errCoeff = shapeOn ? 0.62 : 0.0;

        if (encoding == AudioFormat.ENCODING_PCM_FLOAT) {
            for (int f = 0; f < frameCount; f++) {
                float l = (float) Math.max(-0.999, Math.min(0.999, stereo[f * 2] * softwareVol));
                bb.putFloat(byteOff, l);
                if (dstFloat != null) dstFloat[f * outCh] = l;
                byteOff += 4;
                if (outCh > 1) {
                    float r = (float) Math.max(-0.999, Math.min(0.999, stereo[f * 2 + 1] * softwareVol));
                    bb.putFloat(byteOff, r);
                    if (dstFloat != null) dstFloat[f * outCh + 1] = r;
                    byteOff += 4;
                }
            }
            return frameCount * outCh * 4;
        } else if (encoding == 22) { // PCM_32BIT (supports 32-bit full & 32-bit 8.24 MSB quantized)
            for (int f = 0; f < frameCount; f++) {
                for (int c = 0; c < outCh; c++) {
                    double v = Math.max(-0.9999, Math.min(0.9999, stereo[f * 2 + c] * softwareVol));
                    int q;
                    if (isQ8_24) {
                        double prevErr = c == 0 ? dspDitherErrL : dspDitherErrR;
                        double shaped = v - errCoeff * prevErr;
                        double d = ditherOn ? (nextTpdfUnit() / 8388607.0) : 0.0;
                        int q24 = (int) Math.max(-8388608L, Math.min(8388607L, Math.round((shaped + d) * 8388607.0)));
                        double newErr = (q24 / 8388607.0) - shaped;
                        if (c == 0) dspDitherErrL = shapeOn ? newErr : 0.0; else dspDitherErrR = shapeOn ? newErr : 0.0;
                        q = q24 << 8;
                    } else {
                        q = (int) Math.max(-2147483648L, Math.min(2147483647L, Math.round(v * 2147483647.0)));
                    }
                    bb.putInt(byteOff, q);
                    byteOff += 4;
                }
            }
            return frameCount * outCh * 4;
        } else if (encoding == 21) { // PCM_24BIT_PACKED
            for (int f = 0; f < frameCount; f++) {
                for (int c = 0; c < outCh; c++) {
                    double v = Math.max(-0.9999, Math.min(0.9999, stereo[f * 2 + c] * softwareVol));
                    double prevErr = c == 0 ? dspDitherErrL : dspDitherErrR;
                    double shaped = v - errCoeff * prevErr;
                    double d = ditherOn ? (nextTpdfUnit() / 8388607.0) : 0.0;
                    int q24 = (int) Math.max(-8388608L, Math.min(8388607L, Math.round((shaped + d) * 8388607.0)));
                    double newErr = (q24 / 8388607.0) - shaped;
                    if (c == 0) dspDitherErrL = shapeOn ? newErr : 0.0; else dspDitherErrR = shapeOn ? newErr : 0.0;
                    dstBytes[byteOff++] = (byte) (q24 & 0xFF);
                    dstBytes[byteOff++] = (byte) ((q24 >> 8) & 0xFF);
                    dstBytes[byteOff++] = (byte) ((q24 >> 16) & 0xFF);
                }
            }
            return frameCount * outCh * 3;
        } else { // PCM_16BIT
            for (int f = 0; f < frameCount; f++) {
                for (int c = 0; c < outCh; c++) {
                    double v = Math.max(-0.9999, Math.min(0.9999, stereo[f * 2 + c] * softwareVol));
                    double prevErr = c == 0 ? dspDitherErrL : dspDitherErrR;
                    double shaped = v - errCoeff * prevErr;
                    double d = ditherOn ? (nextTpdfUnit() / 32767.0) : 0.0;
                    short s = (short) Math.max(-32768, Math.min(32767, Math.round((shaped + d) * 32767.0)));
                    double newErr = (s / 32767.0) - shaped;
                    if (c == 0) dspDitherErrL = shapeOn ? newErr : 0.0; else dspDitherErrR = shapeOn ? newErr : 0.0;
                    bb.putShort(byteOff, s);
                    byteOff += 2;
                }
            }
            return frameCount * outCh * 2;
        }
    }

    private void setupSystemBarInsets() {
        try {
            WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
            applySystemBarTheme(false);
            View rootView = findViewById(android.R.id.content);
            if (rootView != null) {
                ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
                    Insets insets = windowInsets.getInsets(
                            WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    );
                    v.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                    return WindowInsetsCompat.CONSUMED;
                });
                ViewCompat.requestApplyInsets(rootView);
            }
        } catch (Exception ignored) {}
    }

    private void applySystemBarTheme(final boolean isLight) {
        try {
            int barColor = Color.parseColor(isLight ? "#f3f4f6" : "#111113");
            getWindow().setStatusBarColor(barColor);
            getWindow().setNavigationBarColor(barColor);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                getWindow().setNavigationBarContrastEnforced(false);
            }
            View rootView = findViewById(android.R.id.content);
            if (rootView != null) {
                rootView.setBackgroundColor(barColor);
            }
            View decor = getWindow().getDecorView();
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), decor);
            if (controller != null) {
                controller.setAppearanceLightStatusBars(isLight);
                controller.setAppearanceLightNavigationBars(isLight);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        activeInstance = this;
        widgetBridgeReady = false;
        setupSystemBarInsets();
        createNotificationChannel();
        initBluetoothProfileProxy();
        initMediaSessionAndReceiver();
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebSettings ws = getBridge().getWebView().getSettings();
            ws.setAllowFileAccess(true);
            ws.setAllowContentAccess(true);
            getBridge().getWebView().addJavascriptInterface(new AuraSubNativeBridge(), "AuraSubNative");
        }
        AuraSubWidgetProvider.updateWidgetState(this, sharedTitle, sharedArtist, sharedIsPlaying, sharedArtwork, false);
    }

    private synchronized void updatePlaybackWakeLock(boolean active) {
        updatePlaybackWakeLock(active, false);
    }

    private synchronized void updatePlaybackWakeLock(boolean active, boolean renew) {
        try {
            if (active) {
                if (playbackWakeLock == null) {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null) {
                        playbackWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AuraSub:AudioPlaybackLock");
                        playbackWakeLock.setReferenceCounted(false);
                    }
                }
                if (playbackWakeLock != null) {
                    if (renew && playbackWakeLock.isHeld()) {
                        playbackWakeLock.release();
                    }
                    if (!playbackWakeLock.isHeld()) {
                        playbackWakeLock.acquire(4 * 60 * 60 * 1000L);
                    }
                }
            } else {
                if (playbackWakeLock != null && playbackWakeLock.isHeld()) {
                    playbackWakeLock.release();
                }
            }
        } catch (Throwable ignored) {}
    }

    private void updateForegroundPlaybackService(boolean isPlaying, String title, String artist, String spec) {
        updateForegroundPlaybackService(isPlaying, title, artist, spec, false);
    }

    private void updateForegroundPlaybackService(boolean isPlaying, String title, String artist, String spec, boolean trackChanged) {
        try {
            Intent svc = new Intent(MainActivity.this, AuraPlaybackService.class);
            svc.putExtra("isPlaying", isPlaying);
            svc.putExtra("trackChanged", trackChanged);
            svc.putExtra("title", title != null ? title : "AURA Hi RES Müzik Çalar");
            svc.putExtra("artist", artist != null ? artist : "Hi-Res Audio");
            svc.putExtra("spec", spec != null ? spec : "24-Bit Lossless");
            if (isPlaying) {
                ContextCompat.startForegroundService(MainActivity.this, svc);
            } else {
                startService(svc);
            }
        } catch (Throwable ignored) {}
    }

    private void stopForegroundPlaybackService() {
        try {
            Intent svc = new Intent(MainActivity.this, AuraPlaybackService.class);
            stopService(svc);
        } catch (Throwable ignored) {}
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= TRIM_MEMORY_MODERATE) {
            cachedCoverBitmap = null;
            cachedCoverUrl = "";
            coverBitmapCache.evictAll();
        }
    }

    @Override
    public void onDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        widgetBridgeReady = false;
        stopNativePlayback();
        updatePlaybackWakeLock(false);
        stopForegroundPlaybackService();
        try {
            if (mediaActionReceiver != null) {
                unregisterReceiver(mediaActionReceiver);
                mediaActionReceiver = null;
            }
        } catch (Exception ignored) {}
        try {
            if (btCodecReceiver != null) {
                unregisterReceiver(btCodecReceiver);
                btCodecReceiver = null;
            }
        } catch (Exception ignored) {}
        try {
            if (mediaSession != null) {
                mediaSession.setActive(false);
                mediaSession.release();
                mediaSession = null;
                sharedSessionToken = null;
            }
        } catch (Exception ignored) {}
        try {
            if (mBluetoothAdapter != null && mBluetoothA2dp != null) {
                mBluetoothAdapter.closeProfileProxy(BluetoothProfile.A2DP, mBluetoothA2dp);
                mBluetoothA2dp = null;
            }
        } catch (Exception ignored) {}
        super.onDestroy();
    }

    public static void dispatchStaticMediaCommand(String command, double seekSec) {
        MainActivity inst = activeInstance;
        if (inst != null) {
            inst.dispatchMediaCommandToJs(command, seekSec);
        }
    }

    public static void dispatchViaMediaSessionOrStatic(String action) {
        MainActivity inst = activeInstance;
        if (inst != null && inst.mediaSession != null && inst.mediaSession.isActive()) {
            try {
                if ("app.aurasub.hiresplayer.ACTION_PREV".equals(action)) {
                    inst.mediaSession.getController().getTransportControls().skipToPrevious();
                    return;
                } else if ("app.aurasub.hiresplayer.ACTION_NEXT".equals(action)) {
                    inst.mediaSession.getController().getTransportControls().skipToNext();
                    return;
                } else if ("app.aurasub.hiresplayer.ACTION_PLAY_PAUSE".equals(action)) {
                    if (sharedIsPlaying) {
                        inst.mediaSession.getController().getTransportControls().pause();
                    } else {
                        inst.mediaSession.getController().getTransportControls().play();
                    }
                    return;
                }
            } catch (Throwable ignored) {}
        }
        if ("app.aurasub.hiresplayer.ACTION_PREV".equals(action)) {
            dispatchStaticMediaCommand("prev", 0.0);
        } else if ("app.aurasub.hiresplayer.ACTION_NEXT".equals(action)) {
            dispatchStaticMediaCommand("next", 0.0);
        } else if ("app.aurasub.hiresplayer.ACTION_PLAY_PAUSE".equals(action)) {
            dispatchStaticMediaCommand("toggle", 0.0);
        }
    }

    private static synchronized void queueWidgetCommand(String command) {
        pendingWidgetCommand = command;
    }

    private static synchronized String acceptWidgetCommand(String command) {
        String cmd = pendingWidgetCommand;
        if (cmd == null) return command;
        if (command == null) {
            pendingWidgetCommand = null;
            return cmd;
        }
        return cmd;
    }

    public static void dispatchWidgetCommand(Context context, String command) {
        if (!"prev".equals(command) && !"toggle".equals(command) && !"next".equals(command)) {
            return;
        }
        MainActivity inst = activeInstance;
        if (inst != null && widgetBridgeReady) {
            inst.dispatchMediaCommandToJs(command, 0.0);
            return;
        }
        queueWidgetCommand(command);
        if (inst == null && context != null) {
            try {
                Intent launchIntent = new Intent(context, MainActivity.class);
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                context.startActivity(launchIntent);
            } catch (Throwable ignored) {}
        }
    }

    public static void closeStaticAppAndStopPlayback() {
        MainActivity inst = activeInstance;
        if (inst != null) {
            inst.closeAppAndStopPlayback();
        }
    }

    public void closeAppAndStopPlayback() {
        runOnUiThread(() -> {
            try {
                dispatchMediaCommandToJs("close", 0.0);
            } catch (Throwable ignored) {}
            sharedIsPlaying = false;
            try {
                AuraSubWidgetProvider.updateWidgetState(MainActivity.this, sharedTitle, sharedArtist, false, sharedArtwork, false);
            } catch (Throwable ignored) {}
            try {
                stopNativePlayback();
            } catch (Throwable ignored) {}
            try {
                updatePlaybackWakeLock(false);
            } catch (Throwable ignored) {}
            try {
                if (mediaSession != null) {
                    PlaybackState stopped = new PlaybackState.Builder()
                            .setActions(0L)
                            .setState(PlaybackState.STATE_STOPPED, 0L, 0.0f)
                            .build();
                    mediaSession.setPlaybackState(stopped);
                    mediaSession.setActive(false);
                }
            } catch (Throwable ignored) {}
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    nm.cancel(NOTIFICATION_ID);
                }
            } catch (Throwable ignored) {}
            try {
                stopForegroundPlaybackService();
            } catch (Throwable ignored) {}
            try {
                if (Build.VERSION.SDK_INT >= 21) {
                    finishAndRemoveTask();
                } else {
                    finishAffinity();
                }
            } catch (Throwable ignored) {}
        });
    }

    private void dispatchMediaCommandToJs(String command, double seekSec) {
        runOnUiThread(() -> {
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    String js = "window.dispatchEvent(new CustomEvent('aurasub-media-command', { detail: { command: '"
                            + command + "', seekSec: " + seekSec + " } }));";
                    getBridge().getWebView().evaluateJavascript(js, null);
                }
            } catch (Exception ignored) {}
        });
    }

    private void initMediaSessionAndReceiver() {
        try {
            mediaSession = new MediaSession(this, "AuraSubHiResSession");
            mediaSession.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
            mediaSession.setCallback(new MediaSession.Callback() {
                @Override
                public void onPlay() {
                    dispatchMediaCommandToJs("play", 0.0);
                }

                @Override
                public void onPause() {
                    dispatchMediaCommandToJs("pause", 0.0);
                }

                @Override
                public void onSkipToNext() {
                    dispatchMediaCommandToJs("next", 0.0);
                }

                @Override
                public void onSkipToPrevious() {
                    dispatchMediaCommandToJs("prev", 0.0);
                }

                @Override
                public void onSeekTo(long pos) {
                    dispatchMediaCommandToJs("seek", pos / 1000.0);
                }

                @Override
                public void onStop() {
                    closeAppAndStopPlayback();
                }

                @Override
                public void onCustomAction(String action, Bundle extras) {
                    if (ACTION_MEDIA_CLOSE.equals(action)) {
                        closeAppAndStopPlayback();
                    }
                }
            });
            mediaSession.setActive(true);
            sharedSessionToken = mediaSession.getSessionToken();
        } catch (Exception ignored) {}

        try {
            mediaActionReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (intent == null || intent.getAction() == null) return;
                    String action = intent.getAction();
                    if (ACTION_MEDIA_PREV.equals(action)) {
                        dispatchMediaCommandToJs("prev", 0.0);
                    } else if (ACTION_MEDIA_PLAY_PAUSE.equals(action)) {
                        dispatchMediaCommandToJs("toggle", 0.0);
                    } else if (ACTION_MEDIA_NEXT.equals(action)) {
                        dispatchMediaCommandToJs("next", 0.0);
                    } else if (ACTION_MEDIA_CLOSE.equals(action)) {
                        closeAppAndStopPlayback();
                    }
                }
            };
            IntentFilter filter = new IntentFilter();
            filter.addAction(ACTION_MEDIA_PREV);
            filter.addAction(ACTION_MEDIA_PLAY_PAUSE);
            filter.addAction(ACTION_MEDIA_NEXT);
            filter.addAction(ACTION_MEDIA_CLOSE);
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(mediaActionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(mediaActionReceiver, filter);
            }
        } catch (Exception ignored) {}

        try {
            btCodecReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (intent == null || intent.getAction() == null) return;
                    String action = intent.getAction();
                    if ("android.bluetooth.a2dp.profile.action.CODEC_CONFIG_CHANGED".equals(action)) {
                        try {
                            Object codecStatus = intent.getParcelableExtra("android.bluetooth.extra.CODEC_STATUS");
                            if (codecStatus != null) {
                                parseAndCacheCodecStatus(codecStatus);
                            }
                        } catch (Exception ignored) {}
                        dispatchHardwareChangedToJs();
                    } else if ("android.bluetooth.a2dp.profile.action.CONNECTION_STATE_CHANGED".equals(action)) {
                        int st = intent.getIntExtra(BluetoothProfile.EXTRA_STATE, -1);
                        if (st == BluetoothProfile.STATE_DISCONNECTED) {
                            cachedBtCodecName = "";
                            cachedBtSampleRateHz = 0;
                            cachedBtBitsPerSample = 0;
                            cachedBtBitrateLabel = "";
                            cachedBtDeviceName = "";
                        } else if (st == BluetoothProfile.STATE_CONNECTED) {
                            initBluetoothProfileProxy();
                        }
                        dispatchHardwareChangedToJs();
                    }
                }
            };
            IntentFilter btFilter = new IntentFilter();
            btFilter.addAction("android.bluetooth.a2dp.profile.action.CODEC_CONFIG_CHANGED");
            btFilter.addAction("android.bluetooth.a2dp.profile.action.CONNECTION_STATE_CHANGED");
            Intent sticky = null;
            if (Build.VERSION.SDK_INT >= 33) {
                sticky = registerReceiver(btCodecReceiver, btFilter, Context.RECEIVER_EXPORTED);
            } else {
                sticky = registerReceiver(btCodecReceiver, btFilter);
            }
            if (sticky != null && "android.bluetooth.a2dp.profile.action.CODEC_CONFIG_CHANGED".equals(sticky.getAction())) {
                Object codecStatus = sticky.getParcelableExtra("android.bluetooth.extra.CODEC_STATUS");
                if (codecStatus != null) {
                    parseAndCacheCodecStatus(codecStatus);
                }
            }
        } catch (Exception ignored) {}
    }

    private void dispatchHardwareChangedToJs() {
        runOnUiThread(() -> {
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('aurasub-hw-changed'));", null
                    );
                }
            } catch (Exception ignored) {}
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (isBluetoothConnectGranted()) {
            initBluetoothProfileProxy();
        }
        dispatchHardwareChangedToJs();
    }

    private int computeBitmapSampleSize(int rawWidth, int rawHeight, int reqMaxDim) {
        int inSampleSize = 1;
        if (rawHeight > reqMaxDim || rawWidth > reqMaxDim) {
            int halfH = rawHeight / 2;
            int halfW = rawWidth / 2;
            while ((halfH / inSampleSize) >= reqMaxDim && (halfW / inSampleSize) >= reqMaxDim) {
                inSampleSize *= 2;
            }
        }
        return Math.max(1, inSampleSize);
    }

    private Bitmap decodeSampledBitmapFromBytes(byte[] data, int maxDim) {
        if (data == null || data.length == 0) return null;
        try {
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, opts);
            if (opts.outWidth <= 0 || opts.outHeight <= 0) return null;
            opts.inSampleSize = computeBitmapSampleSize(opts.outWidth, opts.outHeight, maxDim);
            opts.inJustDecodeBounds = false;
            opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
            Bitmap bmp = BitmapFactory.decodeByteArray(data, 0, data.length, opts);
            if (bmp != null && (bmp.getWidth() > maxDim || bmp.getHeight() > maxDim)) {
                float scale = Math.min((float) maxDim / bmp.getWidth(), (float) maxDim / bmp.getHeight());
                int w = Math.max(1, Math.round(bmp.getWidth() * scale));
                int h = Math.max(1, Math.round(bmp.getHeight() * scale));
                Bitmap scaled = Bitmap.createScaledBitmap(bmp, w, h, true);
                if (scaled != bmp) {
                    bmp.recycle();
                }
                return scaled;
            }
            return bmp;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private Bitmap decodeStreamBytesSafe(InputStream is, int maxBytes) {
        if (is == null) return null;
        try {
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int total = 0;
            int read;
            while ((read = is.read(buf)) != -1) {
                total += read;
                if (total > maxBytes) return null;
                baos.write(buf, 0, read);
            }
            return decodeSampledBitmapFromBytes(baos.toByteArray(), 512);
        } catch (Throwable ignored) {
            return null;
        }
    }

    private String sanitizeNotificationCoverUrl(String coverUrl) {
        if (coverUrl == null) return "";
        String trimmed = coverUrl.trim();
        if (trimmed.isEmpty()) return "";
        if (trimmed.startsWith("data:image/svg")) return "";
        if (trimmed.startsWith("content://media/external/audio/albumart")) return "";
        return trimmed;
    }

    private boolean isImmediateLocalCoverSource(String coverUrl) {
        if (coverUrl == null || coverUrl.isEmpty()) return false;
        return coverUrl.startsWith("data:image/")
                || coverUrl.startsWith("content://")
                || coverUrl.startsWith("file://")
                || coverUrl.startsWith("/")
                || coverUrl.startsWith("https://localhost/_capacitor_file_/")
                || coverUrl.startsWith("http://localhost/_capacitor_file_/");
    }

    private Bitmap resolveArtworkBitmapReal(String coverUrl) {
        String cleanUrl = sanitizeNotificationCoverUrl(coverUrl);
        if (cleanUrl.isEmpty()) return null;

        Bitmap hit = coverBitmapCache.get(cleanUrl);
        if (hit != null && !hit.isRecycled()) {
            return hit;
        }
        if (cleanUrl.equals(cachedCoverUrl) && cachedCoverBitmap != null && !cachedCoverBitmap.isRecycled()) {
            return cachedCoverBitmap;
        }

        Bitmap loaded = null;
        try {
            if (cleanUrl.startsWith("content://")) {
                try (InputStream is = getContentResolver().openInputStream(Uri.parse(cleanUrl))) {
                    loaded = decodeStreamBytesSafe(is, 8 * 1024 * 1024);
                }
            } else if (cleanUrl.startsWith("https://localhost/_capacitor_file_/")
                    || cleanUrl.startsWith("http://localhost/_capacitor_file_/")) {
                int marker = cleanUrl.indexOf("/_capacitor_file_/");
                String localPath = Uri.decode(cleanUrl.substring(marker + "/_capacitor_file_".length()));
                File f = new File(localPath);
                if (f.exists() && f.isFile()) {
                    try (InputStream is = new FileInputStream(f)) {
                        loaded = decodeStreamBytesSafe(is, 8 * 1024 * 1024);
                    }
                }
            } else if (cleanUrl.startsWith("file://")) {
                String localPath = Uri.decode(cleanUrl.substring("file://".length()));
                File f = new File(localPath);
                if (f.exists() && f.isFile()) {
                    try (InputStream is = new FileInputStream(f)) {
                        loaded = decodeStreamBytesSafe(is, 8 * 1024 * 1024);
                    }
                }
            } else if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
                String currentUrl = cleanUrl;
                for (int hops = 0; hops < 3 && loaded == null; hops++) {
                    HttpURLConnection conn = (HttpURLConnection) new URL(currentUrl).openConnection();
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(4000);
                    conn.setReadTimeout(5000);
                    conn.setDoInput(true);
                    conn.setRequestProperty("User-Agent", "AuraSubPlayer/1.2 Android");
                    conn.connect();
                    int code = conn.getResponseCode();
                    if (code >= 300 && code < 400) {
                        String nextLoc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (nextLoc == null || nextLoc.isEmpty()) break;
                        currentUrl = new URL(new URL(currentUrl), nextLoc).toString();
                        continue;
                    }
                    if (code == 200) {
                        try (InputStream is = conn.getInputStream()) {
                            loaded = decodeStreamBytesSafe(is, 8 * 1024 * 1024);
                        }
                    }
                    conn.disconnect();
                    break;
                }
            } else if (cleanUrl.startsWith("data:image/")) {
                int commaIdx = cleanUrl.indexOf(',');
                if (commaIdx > 0 && cleanUrl.length() < 8_000_000) {
                    byte[] decoded = Base64.decode(cleanUrl.substring(commaIdx + 1), Base64.DEFAULT);
                    loaded = decodeSampledBitmapFromBytes(decoded, 512);
                }
            } else if (cleanUrl.startsWith("/")) {
                File f = new File(cleanUrl);
                if (f.exists() && f.isFile()) {
                    try (InputStream is = new FileInputStream(f)) {
                        loaded = decodeStreamBytesSafe(is, 8 * 1024 * 1024);
                    }
                } else {
                    String assetPath = "public" + cleanUrl;
                    try (InputStream is = getAssets().open(assetPath)) {
                        loaded = decodeStreamBytesSafe(is, 6 * 1024 * 1024);
                    }
                }
            }
        } catch (Throwable ignored) {}

        if (loaded != null && (loaded.getWidth() > 512 || loaded.getHeight() > 512)) {
            try {
                float scale = Math.min(512f / loaded.getWidth(), 512f / loaded.getHeight());
                int w = Math.max(1, Math.round(loaded.getWidth() * scale));
                int h = Math.max(1, Math.round(loaded.getHeight() * scale));
                Bitmap scaled = Bitmap.createScaledBitmap(loaded, w, h, true);
                if (scaled != loaded) {
                    loaded.recycle();
                }
                loaded = scaled;
            } catch (Throwable ignored) {}
        }

        // Cache ONLY real decoded cover bitmaps (never poison cache with fallback app icon!)
        if (loaded != null && !loaded.isRecycled()) {
            coverBitmapCache.put(cleanUrl, loaded);
            cachedCoverUrl = cleanUrl;
            cachedCoverBitmap = loaded;
        }
        return loaded;
    }

    public static PendingIntent buildStaticMediaActionIntent(Context ctx, String action, int requestCode) {
        Intent intent = new Intent(ctx, AuraPlaybackService.class);
        intent.setAction(action);
        int flags = Build.VERSION.SDK_INT >= 23
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
        return PendingIntent.getService(ctx, requestCode, intent, flags);
    }

    public static Notification buildPlaybackNotification(
            Context ctx,
            String title,
            String artist,
            String audioSpec,
            boolean isPlaying,
            Bitmap artwork,
            MediaSession.Token sessionToken
    ) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                        CHANNEL_ID,
                        "AURA Hi RES Müzik Çalar",
                        NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("Çalan müzik ve ses motoru kontrolleri");
                ch.setShowBadge(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(ch);
            }
        }

        String safeTitle = (title != null && !title.isEmpty()) ? title : "AURA Hi RES Müzik Çalar";
        String safeArtist = (artist != null && !artist.isEmpty()) ? artist : "Hi-Res Audio";
        String safeSpec = (audioSpec != null && !audioSpec.isEmpty()) ? audioSpec : "24-Bit Lossless";

        Intent contentIntent = new Intent(ctx, MainActivity.class);
        contentIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = Build.VERSION.SDK_INT >= 23
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent pendingIntent = PendingIntent.getActivity(ctx, 0, contentIntent, piFlags);

        PendingIntent prevPi = buildStaticMediaActionIntent(ctx, ACTION_MEDIA_PREV, 101);
        PendingIntent playPausePi = buildStaticMediaActionIntent(ctx, ACTION_MEDIA_PLAY_PAUSE, 102);
        PendingIntent nextPi = buildStaticMediaActionIntent(ctx, ACTION_MEDIA_NEXT, 103);
        PendingIntent closePi = buildStaticMediaActionIntent(ctx, ACTION_MEDIA_CLOSE, 104);

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, CHANNEL_ID)
                : new Notification.Builder(ctx);

        builder.setSmallIcon(ctx.getApplicationInfo().icon)
                .setContentTitle(safeTitle)
                .setContentText(safeArtist + " • " + safeSpec)
                .setSubText(isPlaying ? "Çalıyor" : "Duraklatıldı")
                .setCategory(Notification.CATEGORY_TRANSPORT)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(isPlaying)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setContentIntent(pendingIntent)
                .setDeleteIntent(closePi);

        Bitmap resolvedArt = artwork;
        if (resolvedArt == null) {
            try {
                resolvedArt = BitmapFactory.decodeResource(ctx.getResources(), ctx.getApplicationInfo().icon);
            } catch (Throwable ignored) {}
        }
        if (resolvedArt != null) {
            builder.setLargeIcon(resolvedArt);
        }

        int playPauseIcon = isPlaying
                ? android.R.drawable.ic_media_pause
                : android.R.drawable.ic_media_play;
        String playPauseLabel = isPlaying ? "Duraklat" : "Oynat";

        if (Build.VERSION.SDK_INT >= 23) {
            builder.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(ctx, android.R.drawable.ic_media_previous),
                    "Önceki",
                    prevPi
            ).build());
            builder.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(ctx, playPauseIcon),
                    playPauseLabel,
                    playPausePi
            ).build());
            builder.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(ctx, android.R.drawable.ic_media_next),
                    "Sonraki",
                    nextPi
            ).build());
            builder.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(ctx, android.R.drawable.ic_menu_close_clear_cancel),
                    "Kapat",
                    closePi
            ).build());
        } else {
            builder.addAction(android.R.drawable.ic_media_previous, "Önceki", prevPi);
            builder.addAction(playPauseIcon, playPauseLabel, playPausePi);
            builder.addAction(android.R.drawable.ic_media_next, "Sonraki", nextPi);
            builder.addAction(android.R.drawable.ic_menu_close_clear_cancel, "Kapat", closePi);
        }

        Notification.MediaStyle mediaStyle = new Notification.MediaStyle()
                .setShowActionsInCompactView(0, 1, 2);
        if (sessionToken != null) {
            mediaStyle.setMediaSession(sessionToken);
        }
        builder.setStyle(mediaStyle);
        return builder.build();
    }

    private void updateMediaSessionState(long positionMs, long durationMs, boolean isPlaying) {
        if (mediaSession == null) return;
        try {
            long actions = PlaybackState.ACTION_PLAY
                    | PlaybackState.ACTION_PAUSE
                    | PlaybackState.ACTION_PLAY_PAUSE
                    | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackState.ACTION_SKIP_TO_NEXT
                    | PlaybackState.ACTION_SEEK_TO
                    | PlaybackState.ACTION_STOP;
            PlaybackState.Builder stateBuilder = new PlaybackState.Builder()
                    .setActions(actions)
                    .setState(
                            isPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                            Math.max(0L, positionMs),
                            isPlaying ? 1.0f : 0.0f
                    )
                    .addCustomAction(
                            new PlaybackState.CustomAction.Builder(
                                    ACTION_MEDIA_CLOSE,
                                    "Kapat",
                                    android.R.drawable.ic_menu_close_clear_cancel
                            ).build()
                    );
            mediaSession.setPlaybackState(stateBuilder.build());
            mediaSession.setActive(true);
            sharedSessionToken = mediaSession.getSessionToken();
        } catch (Exception ignored) {}
    }

    private void publishMediaSessionMetadata(
            String safeTitle,
            String safeArtist,
            String safeSpec,
            long durationMs,
            String safeCoverUrl,
            Bitmap artwork
    ) {
        if (mediaSession == null) return;
        try {
            String mediaId = safeTitle + "|" + safeArtist + "|" + safeCoverUrl + "|" + Math.max(0L, durationMs);
            MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_MEDIA_ID, mediaId)
                    .putString(MediaMetadata.METADATA_KEY_TITLE, safeTitle)
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, safeArtist)
                    .putString(MediaMetadata.METADATA_KEY_ALBUM, safeSpec)
                    .putLong(MediaMetadata.METADATA_KEY_DURATION, Math.max(0L, durationMs));
            if (artwork != null && !artwork.isRecycled()) {
                metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artwork);
                metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ART, artwork);
                metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON, artwork);
            }
            mediaSession.setMetadata(metaBuilder.build());
            mediaSession.setActive(true);
            sharedSessionToken = mediaSession.getSessionToken();
        } catch (Exception ignored) {}
    }

    private void postMediaStyleNotification(
            String title,
            String artist,
            String audioSpec,
            boolean isPlaying,
            long durationMs,
            long positionMs,
            String coverUrl
    ) {
        final String safeTitle = (title != null && !title.isEmpty()) ? title : "AURA Hi RES Müzik Çalar";
        final String safeArtist = (artist != null && !artist.isEmpty()) ? artist : "Hi-Res Audio";
        final String safeSpec = (audioSpec != null && !audioSpec.isEmpty()) ? audioSpec : "24-Bit Lossless";
        final String safeCoverUrl = sanitizeNotificationCoverUrl(coverUrl);
        final long gen = notifGeneration.incrementAndGet();

        final boolean trackOrCoverChanged =
                !safeTitle.equals(sharedTitle)
                || !safeArtist.equals(sharedArtist)
                || !safeCoverUrl.equals(sharedCoverUrl);

        sharedTitle = safeTitle;
        sharedArtist = safeArtist;
        sharedSpec = safeSpec;
        sharedIsPlaying = isPlaying;

        updatePlaybackWakeLock(isPlaying, trackOrCoverChanged);

        Bitmap immediateArt = null;
        if (!safeCoverUrl.isEmpty()) {
            immediateArt = coverBitmapCache.get(safeCoverUrl);
            if ((immediateArt == null || immediateArt.isRecycled()) && isImmediateLocalCoverSource(safeCoverUrl)) {
                immediateArt = resolveArtworkBitmapReal(safeCoverUrl);
            }
        }

        if (immediateArt != null && !immediateArt.isRecycled()) {
            sharedArtwork = immediateArt;
            sharedCoverUrl = safeCoverUrl;
        } else if (trackOrCoverChanged || safeCoverUrl.isEmpty()) {
            // Never carry over the previous track's artwork onto a new song
            sharedArtwork = null;
            sharedCoverUrl = safeCoverUrl;
        }

        final Bitmap syncArt = sharedArtwork;
        final boolean needAsyncArt = !safeCoverUrl.isEmpty() && (syncArt == null || syncArt.isRecycled());

        runOnUiThread(() -> {
            if (gen != notifGeneration.get()) return;
            publishMediaSessionMetadata(safeTitle, safeArtist, safeSpec, durationMs, safeCoverUrl, syncArt);
            updateMediaSessionState(positionMs, durationMs, isPlaying);
            updateForegroundPlaybackService(isPlaying, safeTitle, safeArtist, safeSpec, trackOrCoverChanged);
            if (!needAsyncArt) {
                AuraSubWidgetProvider.updateWidgetState(MainActivity.this, safeTitle, safeArtist, isPlaying, syncArt, trackOrCoverChanged && safeCoverUrl.isEmpty());
            } else {
                AuraSubWidgetProvider.updateWidgetState(MainActivity.this, safeTitle, safeArtist, isPlaying, syncArt, false);
            }
            if (!isNotificationGranted() || needAsyncArt) return;
            try {
                MediaSession.Token liveToken = (mediaSession != null) ? mediaSession.getSessionToken() : sharedSessionToken;
                sharedSessionToken = liveToken;
                Notification notif = buildPlaybackNotification(
                        MainActivity.this, safeTitle, safeArtist, safeSpec, isPlaying, syncArt, liveToken
                );
                NotificationManagerCompat.from(MainActivity.this).notify(NOTIFICATION_ID, notif);
            } catch (Exception ignored) {}
        });

        if (!needAsyncArt) {
            return;
        }

        new Thread(() -> {
            Bitmap artwork = resolveArtworkBitmapReal(safeCoverUrl);
            if (gen != notifGeneration.get()) return;
            if (artwork != null && !artwork.isRecycled()) {
                sharedArtwork = artwork;
                sharedCoverUrl = safeCoverUrl;
            }
            final Bitmap finalArt = (artwork != null && !artwork.isRecycled()) ? artwork : null;
            runOnUiThread(() -> {
                if (gen != notifGeneration.get()) return;
                try {
                    publishMediaSessionMetadata(safeTitle, safeArtist, safeSpec, durationMs, safeCoverUrl, finalArt);
                    updateMediaSessionState(positionMs, durationMs, sharedIsPlaying);
                    updateForegroundPlaybackService(sharedIsPlaying, safeTitle, safeArtist, safeSpec, false);
                    AuraSubWidgetProvider.updateWidgetState(MainActivity.this, safeTitle, safeArtist, sharedIsPlaying, finalArt, false);
                    if (!isNotificationGranted()) return;
                    MediaSession.Token liveToken = (mediaSession != null) ? mediaSession.getSessionToken() : sharedSessionToken;
                    sharedSessionToken = liveToken;
                    Notification notif = buildPlaybackNotification(
                            MainActivity.this, safeTitle, safeArtist, safeSpec, sharedIsPlaying, finalArt, liveToken
                    );
                    NotificationManagerCompat.from(MainActivity.this).notify(NOTIFICATION_ID, notif);
                } catch (Exception ignored) {}
            });
        }, "AuraSub-NotifArt").start();
    }

    private void initBluetoothProfileProxy() {
        try {
            if (!isBluetoothConnectGranted()) {
                lastBtStatusReason = "BLUETOOTH_CONNECT izni verilmedi";
                return;
            }
            BluetoothManager bm = (BluetoothManager) getSystemService(Context.BLUETOOTH_SERVICE);
            mBluetoothAdapter = bm != null ? bm.getAdapter() : BluetoothAdapter.getDefaultAdapter();
            if (mBluetoothAdapter != null && mBluetoothAdapter.isEnabled()) {
                mBluetoothAdapter.getProfileProxy(this, new BluetoothProfile.ServiceListener() {
                    @Override
                    public void onServiceConnected(int profile, BluetoothProfile proxy) {
                        if (profile == BluetoothProfile.A2DP && proxy instanceof BluetoothA2dp) {
                            mBluetoothA2dp = (BluetoothA2dp) proxy;
                            lastBtStatusReason = "";
                            dispatchHardwareChangedToJs();
                        }
                    }

                    @Override
                    public void onServiceDisconnected(int profile) {
                        if (profile == BluetoothProfile.A2DP) {
                            mBluetoothA2dp = null;
                        }
                    }
                }, BluetoothProfile.A2DP);
            }
        } catch (Exception e) {
            lastBtStatusReason = e.getClass().getSimpleName();
        }
    }

    private boolean isBluetoothConnectGranted() {
        if (Build.VERSION.SDK_INT >= 31) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT)
                    == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private String resolveBtCodecNameFromConfig(Object cfg, int cType) {
        try {
            Method getNameM = cfg.getClass().getMethod("getCodecName");
            getNameM.setAccessible(true);
            Object n = getNameM.invoke(cfg);
            if (n instanceof String && !((String) n).trim().isEmpty()) {
                String raw = ((String) n).trim();
                if ("LDAC".equalsIgnoreCase(raw)) return "Sony LDAC";
                if ("APTX".equalsIgnoreCase(raw) || "aptX".equalsIgnoreCase(raw)) return "Qualcomm aptX";
                if ("APTX_HD".equalsIgnoreCase(raw) || "aptX HD".equalsIgnoreCase(raw)) return "Qualcomm aptX HD";
                if ("SSC".equalsIgnoreCase(raw)) return "Samsung Seamless (SSC)";
                if (!raw.startsWith("INVALID") && !raw.startsWith("UNKNOWN")) return raw;
            }
        } catch (Exception ignored) {}
        return mapBtCodecName(cType);
    }

    private void parseAndCacheCodecStatus(Object codecStatus) {
        if (codecStatus == null) return;
        try {
            Method getCodecConfigMethod = codecStatus.getClass().getMethod("getCodecConfig");
            getCodecConfigMethod.setAccessible(true);
            Object cfg = getCodecConfigMethod.invoke(codecStatus);
            if (cfg == null) return;

            Method getTypeM = cfg.getClass().getMethod("getCodecType");
            Method getSrM = cfg.getClass().getMethod("getSampleRate");
            Method getBitsM = cfg.getClass().getMethod("getBitsPerSample");
            Method getSpec1M = cfg.getClass().getMethod("getCodecSpecific1");
            getTypeM.setAccessible(true);
            getSrM.setAccessible(true);
            getBitsM.setAccessible(true);
            getSpec1M.setAccessible(true);

            int cType = (int) getTypeM.invoke(cfg);
            int srMask = (int) getSrM.invoke(cfg);
            int bitsMask = (int) getBitsM.invoke(cfg);
            long spec1 = (long) getSpec1M.invoke(cfg);

            cachedBtCodecName = resolveBtCodecNameFromConfig(cfg, cType);
            cachedBtSampleRateHz = mapBtSampleRate(srMask);
            cachedBtBitsPerSample = mapBtBits(bitsMask);
            cachedBtBitrateLabel = mapBtBitrateLabel(cType, spec1);
            lastBtStatusReason = "";
        } catch (Exception e) {
            lastBtStatusReason = e.getClass().getSimpleName();
        }
    }

    private String mapBtCodecName(int type) {
        switch (type) {
            case 0: return "SBC";
            case 1: return "AAC";
            case 2: return "Qualcomm aptX";
            case 3: return "Qualcomm aptX HD";
            case 4: return "Sony LDAC";
            case 5: return "LC3 (LE Audio)";
            case 6: return "Opus";
            case 7: return "LHDC v3/v5";
            case 8: return "Samsung Seamless (SSC)";
            case 9: return "Samsung Seamless Hi-Res (SSC UHQ)";
            default: return "Hi-Res BT Codec (#" + type + ")";
        }
    }

    private int mapBtSampleRate(int mask) {
        if ((mask & 0x20) != 0) return 192000;
        if ((mask & 0x10) != 0) return 176400;
        if ((mask & 0x08) != 0) return 96000;
        if ((mask & 0x04) != 0) return 88200;
        if ((mask & 0x02) != 0) return 48000;
        if ((mask & 0x01) != 0) return 44100;
        return 0;
    }

    private int mapBtBits(int mask) {
        if ((mask & 0x04) != 0) return 32;
        if ((mask & 0x02) != 0) return 24;
        if ((mask & 0x01) != 0) return 16;
        return 0;
    }

    private String mapBtBitrateLabel(int type, long spec1) {
        if (type == 4) {
            if (spec1 == 1000) return "990 kbps (En Yüksek Kalite)";
            if (spec1 == 1001) return "660 kbps (Standart LDAC)";
            if (spec1 == 1002) return "330 kbps (Bağlantı Öncelikli)";
            return "330-990 kbps (Adaptif LDAC)";
        }
        if (type == 3) return "576 kbps (24-Bit Hi-Res)";
        if (type == 2) return "384 kbps (aptX)";
        if (type == 1) return "256-320 kbps (AAC)";
        if (type == 0) return "328 kbps (SBC)";
        return "Dinamik Bit Hızı";
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "AURA Hi RES Müzik Çalar",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Çalan müzik ve ses motoru kontrolleri");
            channel.setShowBadge(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private boolean isNotificationGranted() {
        if (Build.VERSION.SDK_INT >= 33) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    == PackageManager.PERMISSION_GRANTED;
        }
        return NotificationManagerCompat.from(this).areNotificationsEnabled();
    }

    private boolean isStorageGranted() {
        if (Build.VERSION.SDK_INT >= 33) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_AUDIO)
                    == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isVideoStorageGranted() {
        if (Build.VERSION.SDK_INT >= 33) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_VIDEO)
                    == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void requestNativeAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= 26) {
                if (activeAudioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build();
                    activeAudioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                            .setAudioAttributes(attrs)
                            .setAcceptsDelayedFocusGain(true)
                            .setWillPauseWhenDucked(false)
                            .setOnAudioFocusChangeListener(audioFocusChangeListener)
                            .build();
                }
                am.requestAudioFocus(activeAudioFocusRequest);
            } else {
                am.requestAudioFocus(audioFocusChangeListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
            }
        } catch (Throwable ignored) {}
    }

    private void abandonNativeAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= 26) {
                if (activeAudioFocusRequest != null) {
                    am.abandonAudioFocusRequest(activeAudioFocusRequest);
                }
            } else {
                am.abandonAudioFocus(audioFocusChangeListener);
            }
        } catch (Throwable ignored) {}
    }

    private boolean isBluetoothAudioType(int t) {
        // 8 = TYPE_BLUETOOTH_A2DP, 23 = TYPE_HEARING_AID, 26 = TYPE_BLE_HEADSET, 27 = TYPE_BLE_SPEAKER, 30 = TYPE_BLE_BROADCAST
        return t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || t == 23 || t == 26 || t == 27 || t == 30;
    }

    private boolean isUsbAudioType(int t) {
        return t == AudioDeviceInfo.TYPE_USB_DEVICE
                || t == AudioDeviceInfo.TYPE_USB_HEADSET
                || t == AudioDeviceInfo.TYPE_USB_ACCESSORY;
    }

    private AudioDeviceInfo detectActiveOutputDeviceForDisplay(AudioManager am) {
        if (am == null || Build.VERSION.SDK_INT < 23) return null;
        AudioDeviceInfo[] outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
        AudioDeviceInfo usbDev = null;
        AudioDeviceInfo wiredDev = null;
        AudioDeviceInfo btDev = null;
        AudioDeviceInfo speakerDev = null;

        for (AudioDeviceInfo dev : outputs) {
            int t = dev.getType();
            if (isUsbAudioType(t) && usbDev == null) {
                usbDev = dev;
            } else if ((t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || t == AudioDeviceInfo.TYPE_WIRED_HEADSET) && wiredDev == null) {
                wiredDev = dev;
            } else if (isBluetoothAudioType(t) && btDev == null) {
                btDev = dev;
            } else if (t == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER && speakerDev == null) {
                speakerDev = dev;
            }
        }

        if ("usbdac".equals(preferredRoute) && usbDev != null) return usbDev;
        if ("bluetooth".equals(preferredRoute) && btDev != null) return btDev;
        if ("headphones".equals(preferredRoute) && wiredDev != null) return wiredDev;
        if ("speaker".equals(preferredRoute) && speakerDev != null) return speakerDev;

        if (usbDev != null) return usbDev;
        if (wiredDev != null) return wiredDev;
        if (btDev != null) return btDev;
        return speakerDev;
    }

    private AudioDeviceInfo selectPreferredAudioDevice(AudioManager am, boolean preferUsb, boolean preferBluetooth) {
        if (am == null || Build.VERSION.SDK_INT < 23) return null;
        AudioDeviceInfo[] outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
        AudioDeviceInfo usbDev = null;
        AudioDeviceInfo wiredDev = null;
        AudioDeviceInfo btDev = null;
        AudioDeviceInfo speakerDev = null;

        for (AudioDeviceInfo dev : outputs) {
            int t = dev.getType();
            if (isUsbAudioType(t) && usbDev == null) {
                usbDev = dev;
            } else if ((t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || t == AudioDeviceInfo.TYPE_WIRED_HEADSET) && wiredDev == null) {
                wiredDev = dev;
            } else if (isBluetoothAudioType(t) && btDev == null) {
                btDev = dev;
            } else if (t == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER && speakerDev == null) {
                speakerDev = dev;
            }
        }

        // Honor explicit manual route selection first
        if ("usbdac".equals(preferredRoute) && usbDev != null) return usbDev;
        if ("bluetooth".equals(preferredRoute) && btDev != null) return btDev;
        if ("headphones".equals(preferredRoute) && wiredDev != null) return wiredDev;
        if ("speaker".equals(preferredRoute) && speakerDev != null) return speakerDev;

        // In "auto" mode, only force routing when an external USB DAC is physically attached.
        // Returning null lets Android AudioSystem natively route Bluetooth (A2DP/LDAC/BLE), wired headphones, or speaker cleanly.
        if (preferUsb && usbDev != null) return usbDev;
        return null;
    }

    private void releaseFallbackMediaPlayer() {
        MediaPlayer mp = fallbackMediaPlayer;
        fallbackMediaPlayer = null;
        usingFallbackMediaPlayer = false;
        BassBoost bb = fallbackBassBoost;
        fallbackBassBoost = null;
        Equalizer eq = fallbackEqualizer;
        fallbackEqualizer = null;
        if (bb != null) {
            try { bb.release(); } catch (Exception ignored) {}
        }
        if (eq != null) {
            try { eq.release(); } catch (Exception ignored) {}
        }
        if (mp != null) {
            try { mp.stop(); } catch (Exception ignored) {}
            try { mp.release(); } catch (Exception ignored) {}
        }
    }

    private void syncFallbackAudioEffects() {
        if (!usingFallbackMediaPlayer) return;
        BassBoost bb = fallbackBassBoost;
        if (bb != null) {
            try {
                boolean subActive = dspSubEnabled || dspDynamicBassEnabled;
                bb.setEnabled(subActive);
                if (subActive && bb.getStrengthSupported()) {
                    double combined = Math.max(0.0, (dspSubEnabled ? dspSubGainDb : 0.0) + (dspDynamicBassEnabled ? dspDynamicBassLevel * 0.65 : 0.0));
                    short strength = (short) Math.max(0, Math.min(1000, Math.round((combined / 26.0) * 1000.0)));
                    bb.setStrength(strength);
                }
            } catch (Exception ignored) {}
        }
        Equalizer eq = fallbackEqualizer;
        if (eq != null) {
            try {
                eq.setEnabled(true);
                short bands = eq.getNumberOfBands();
                short[] range = eq.getBandLevelRange();
                if (range != null && range.length >= 2) {
                    for (short b = 0; b < bands; b++) {
                        int centerHz = eq.getCenterFreq(b) / 1000;
                        int nearestIdx = 0;
                        double bestDiff = Double.MAX_VALUE;
                        for (int i = 0; i < EQ_FREQS.length; i++) {
                            double d = Math.abs(EQ_FREQS[i] - centerHz);
                            if (d < bestDiff) {
                                bestDiff = d;
                                nearestIdx = i;
                            }
                        }
                        double gainDb = dspEqGains[nearestIdx] + dspPreAmpDb * 0.5;
                        short mb = (short) Math.max(range[0], Math.min(range[1], Math.round(gainDb * 100.0)));
                        eq.setBandLevel(b, mb);
                    }
                }
            } catch (Exception ignored) {}
        }
    }

    private void stopNativePlayback() {
        playbackSessionSeq++;
        stopRequested = true;
        if (NATIVE_CPP_LOADED) {
            try { nativeNdkCloseAAudio(); } catch (Throwable ignored) {}
            try { nativeNdkCloseOpenSl(); } catch (Throwable ignored) {}
        }
        AudioTrack activeTr = currentAudioTrack;
        if (activeTr != null) {
            try { activeTr.pause(); } catch (Exception ignored) {}
            try { activeTr.flush(); } catch (Exception ignored) {}
            try { activeTr.stop(); } catch (Exception ignored) {}
        }
        releaseFallbackMediaPlayer();
        Thread prev;
        synchronized (playerLock) {
            prev = playbackThread;
            playbackThread = null;
        }
        if (prev != null && prev != Thread.currentThread()) {
            prev.interrupt();
            try {
                prev.join(900);
            } catch (InterruptedException ignored) {}
        }
        nativeActive = false;
        nativePlaying = false;
        nativePaused = false;
        nativeDsdActive = false;
        nativeDsdDopLocked = false;
        nativeDsdFormatLabel = "";
        abandonNativeAudioFocus();
        resetMeters();
    }

    private void resetMeters() {
        meterLeftRms = 0f;
        meterRightRms = 0f;
        meterLeftPeak = 0f;
        meterRightPeak = 0f;
        meterSubEnergy = 0f;
        meterLimiterGrDb = 0f;
        meterDrDb = 0f;
        meterLufs = -70f;
        for (int i = 0; i < meterSpectrum.length; i++) {
            meterSpectrum[i] = 0f;
        }
    }

    private boolean isAudioFileName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase(Locale.ROOT);
        return lower.endsWith(".mp3")
                || lower.endsWith(".flac")
                || lower.endsWith(".wav")
                || lower.endsWith(".m4a")
                || lower.endsWith(".aac")
                || lower.endsWith(".alac")
                || lower.endsWith(".ogg")
                || lower.endsWith(".oga")
                || lower.endsWith(".opus")
                || lower.endsWith(".wma")
                || lower.endsWith(".aiff")
                || lower.endsWith(".aif")
                || lower.endsWith(".dsf")
                || lower.endsWith(".dff")
                || lower.endsWith(".ape")
                || lower.endsWith(".wv")
                || lower.endsWith(".mka")
                || lower.endsWith(".mp2")
                || lower.endsWith(".3gp")
                || lower.endsWith(".webm");
    }

    private boolean isSkippedAudioPath(String path) {
        if (path == null || path.isEmpty()) return true;
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.contains("/android/data/") || lower.contains("/android/obb/") || lower.contains("/.thumbnails/")) {
            return true;
        }
        if (lower.contains("/ringtones/") || lower.contains("/notifications/") || lower.contains("/alarms/") || lower.contains("/ui/") || lower.contains("/whatsapp voice notes/")) {
            return true;
        }
        return false;
    }

    private boolean isLyricFileName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase(Locale.ROOT);
        return lower.endsWith(".lrc") || lower.endsWith(".lrc.txt");
    }

    private boolean isVideoFileName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase(Locale.ROOT);
        return lower.endsWith(".mp4")
                || lower.endsWith(".m4v")
                || lower.endsWith(".mkv")
                || lower.endsWith(".webm")
                || lower.endsWith(".mov")
                || lower.endsWith(".avi")
                || lower.endsWith(".wmv")
                || lower.endsWith(".flv")
                || lower.endsWith(".f4v")
                || lower.endsWith(".ts")
                || lower.endsWith(".m2ts")
                || lower.endsWith(".mts")
                || lower.endsWith(".mpg")
                || lower.endsWith(".mpeg")
                || lower.endsWith(".3gp")
                || lower.endsWith(".3g2")
                || lower.endsWith(".ogv")
                || lower.endsWith(".vob")
                || lower.endsWith(".asf")
                || lower.endsWith(".divx")
                || lower.endsWith(".hevc")
                || lower.endsWith(".h265")
                || lower.endsWith(".265")
                || lower.endsWith(".av1")
                || lower.endsWith(".rmvb");
    }

    private boolean isSubtitleFileName(String name) {
        if (name == null) return false;
        String lower = name.toLowerCase(Locale.ROOT);
        return lower.endsWith(".srt")
                || lower.endsWith(".vtt")
                || lower.endsWith(".ass")
                || lower.endsWith(".ssa");
    }

    private String normalizeVideoStemKey(String name) {
        if (name == null) return "";
        String base = name.replaceFirst("\\\\.[^.]+$", "");
        return base.toLowerCase(Locale.ROOT)
                .replaceAll("[_\\\\-.]+", " ")
                .replaceAll("\\\\s+", " ")
                .trim();
    }

    private String readSmallTextFile(File f, int maxBytes) {
        if (f == null || !f.exists() || !f.isFile() || f.length() <= 0 || f.length() > maxBytes) return "";
        try (FileInputStream fis = new FileInputStream(f);
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int r;
            int total = 0;
            while ((r = fis.read(buf)) != -1 && total < maxBytes) {
                bos.write(buf, 0, r);
                total += r;
            }
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception ignored) {
            return "";
        }
    }

    private void collectVideosRecursive(
            File dir,
            int depth,
            Map<String, JSONObject> videoByPath,
            Map<String, String[]> subByKey,
            int[] metaBudget
    ) {
        if (dir == null || !dir.exists() || !dir.isDirectory() || depth > 8) return;
        String dirName = dir.getName();
        if (dirName.startsWith(".")) return;
        String dirLower = dir.getAbsolutePath().toLowerCase(Locale.ROOT);
        if (dirLower.contains("/android/data") || dirLower.contains("/android/obb") || dirLower.endsWith("/.thumbnails")) {
            return;
        }
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (f.isDirectory()) {
                collectVideosRecursive(f, depth + 1, videoByPath, subByKey, metaBudget);
                continue;
            }
            if (!f.isFile()) continue;
            String name = f.getName();
            String filePath = f.getAbsolutePath();
            String lower = name.toLowerCase(Locale.ROOT);
            if (isSubtitleFileName(lower)) {
                String k = normalizeVideoStemKey(name);
                if (!k.isEmpty() && !subByKey.containsKey(k)) {
                    String txt = readSmallTextFile(f, 2 * 1024 * 1024);
                    if (!txt.trim().isEmpty()) {
                        subByKey.put(k, new String[]{name, txt});
                    }
                }
                continue;
            }
            if (!isVideoFileName(lower)) continue;
            String canonical = filePath.toLowerCase(Locale.ROOT);
            if (videoByPath.containsKey(canonical)) continue;
            long size = f.length();
            if (size < 8192) continue;

            int vw = 0;
            int vh = 0;
            long durMs = 0L;
            String baseName = name.replaceFirst("\\\\.[^.]+$", "");
            String parsedTitle = baseName;

            if (metaBudget[0] > 0) {
                metaBudget[0]--;
                MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                try {
                    mmr.setDataSource(filePath);
                    String wStr = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH);
                    String hStr = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT);
                    String dStr = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                    String tStr = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);
                    if (wStr != null) vw = Integer.parseInt(wStr.trim());
                    if (hStr != null) vh = Integer.parseInt(hStr.trim());
                    if (dStr != null) durMs = Long.parseLong(dStr.trim());
                    if (tStr != null && !tStr.trim().isEmpty()) parsedTitle = tStr.trim();
                } catch (Exception ignored) {
                } finally {
                    try { mmr.release(); } catch (Exception ignored) {}
                }
            }

            try {
                String cUri = resolveContentUriForPath(filePath);
                JSONObject item = new JSONObject();
                item.put("id", "fs-vid-" + Math.abs(filePath.hashCode()));
                item.put("title", parsedTitle);
                item.put("fileName", name);
                item.put("width", vw);
                item.put("height", vh);
                item.put("durationMs", durMs);
                item.put("path", filePath);
                item.put("contentUri", cUri);
                item.put("mimeType", "video/*");
                item.put("sizeBytes", size);
                videoByPath.put(canonical, item);
            } catch (Exception ignored) {}
        }
    }

    private String resolveContentUriForPath(String filePath) {
        if (filePath == null || filePath.isEmpty()) return "";
        ContentResolver cr = getContentResolver();
        List<String> candidates = new ArrayList<>();
        candidates.add(filePath);
        if (filePath.startsWith("/sdcard/")) {
            candidates.add("/storage/emulated/0/" + filePath.substring("/sdcard/".length()));
        } else if (filePath.startsWith("/storage/emulated/0/")) {
            candidates.add("/sdcard/" + filePath.substring("/storage/emulated/0/".length()));
        }

        for (String cand : candidates) {
            try {
                String[] proj = {MediaStore.Audio.Media._ID};
                try (Cursor c = cr.query(
                        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                        proj,
                        MediaStore.Audio.Media.DATA + "=?",
                        new String[]{cand},
                        null
                )) {
                    if (c != null && c.moveToFirst()) {
                        long id = c.getLong(0);
                        return ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id).toString();
                    }
                }
            } catch (Exception ignored) {}
            try {
                Uri filesUri = MediaStore.Files.getContentUri("external");
                String[] proj = {MediaStore.Files.FileColumns._ID};
                try (Cursor c = cr.query(
                        filesUri,
                        proj,
                        MediaStore.Files.FileColumns.DATA + "=?",
                        new String[]{cand},
                        null
                )) {
                    if (c != null && c.moveToFirst()) {
                        long id = c.getLong(0);
                        return ContentUris.withAppendedId(filesUri, id).toString();
                    }
                }
            } catch (Exception ignored) {}
        }
        return "";
    }

    private List<File> collectStorageRoots() {
        Map<String, File> roots = new LinkedHashMap<>();
        try {
            File primary = Environment.getExternalStorageDirectory();
            if (primary != null && primary.exists()) {
                roots.put(primary.getAbsolutePath(), primary);
            }
        } catch (Exception ignored) {}

        try {
            File[] appDirs = getExternalFilesDirs(null);
            if (appDirs != null) {
                for (File d : appDirs) {
                    if (d == null) continue;
                    String p = d.getAbsolutePath();
                    int idx = p.indexOf("/Android/data/");
                    if (idx > 0) {
                        File root = new File(p.substring(0, idx));
                        if (root.exists() && root.isDirectory()) {
                            roots.put(root.getAbsolutePath(), root);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        try {
            File storageDir = new File("/storage");
            File[] children = storageDir.listFiles();
            if (children != null) {
                for (File child : children) {
                    if (child == null || !child.isDirectory()) continue;
                    String name = child.getName();
                    if ("emulated".equals(name) || "self".equals(name)) continue;
                    if (child.canRead()) {
                        roots.put(child.getAbsolutePath(), child);
                    }
                }
            }
        } catch (Exception ignored) {}

        return new ArrayList<>(roots.values());
    }

    private void collectAudioAndLrcRecursive(
            File dir,
            int depth,
            Map<String, JSONObject> audioByPath,
            Map<String, JSONObject> lrcByPath,
            int[] extraMetaBudget
    ) {
        if (dir == null || !dir.exists() || !dir.isDirectory() || depth > 8) return;
        String dirName = dir.getName();
        if (dirName.startsWith(".")) return;
        String dirPathLower = dir.getAbsolutePath().toLowerCase(Locale.ROOT);
        if (dirPathLower.contains("/android/data")
                || dirPathLower.contains("/android/obb")
                || dirPathLower.endsWith("/ringtones")
                || dirPathLower.endsWith("/notifications")
                || dirPathLower.endsWith("/alarms")
                || dirPathLower.endsWith("/whatsapp voice notes")) {
            return;
        }

        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (f.isDirectory()) {
                collectAudioAndLrcRecursive(f, depth + 1, audioByPath, lrcByPath, extraMetaBudget);
                continue;
            }
            if (!f.isFile()) continue;
            String name = f.getName();
            String filePath = f.getAbsolutePath();
            String lowerName = name.toLowerCase(Locale.ROOT);

            if (isLyricFileName(lowerName)) {
                if (!lrcByPath.containsKey(filePath)) {
                    try {
                        JSONObject obj = new JSONObject();
                        obj.put("name", name);
                        obj.put("path", filePath);
                        lrcByPath.put(filePath, obj);
                    } catch (Exception ignored) {}
                }
                continue;
            }

            if (isAudioFileName(lowerName)) {
                String canonicalKey = filePath.toLowerCase(Locale.ROOT);
                if (audioByPath.containsKey(canonicalKey)) continue;
                long size = f.length();
                if (size < 16384 && !lowerName.endsWith(".flac") && !lowerName.endsWith(".wav")) continue;

                try {
                    String baseName = name.replaceFirst("\\\\.[^.]+$", "");
                    String parsedTitle = baseName;
                    String parsedArtist = "Bilinmeyen Sanatçı";
                    String parsedAlbum = f.getParentFile() != null ? f.getParentFile().getName() : "Telefon Hafızası";
                    long parsedDurMs = 0L;

                    int dashIdx = baseName.indexOf(" - ");
                    if (dashIdx > 0 && dashIdx < baseName.length() - 3) {
                        parsedArtist = baseName.substring(0, dashIdx).trim();
                        parsedTitle = baseName.substring(dashIdx + 3).trim();
                    }

                    if (extraMetaBudget[0] > 0 && size > 0 && size < 100L * 1024L * 1024L) {
                        extraMetaBudget[0]--;
                        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                        try {
                            mmr.setDataSource(filePath);
                            String mt = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);
                            String ma = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);
                            String mal = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM);
                            String md = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                            if (mt != null && !mt.trim().isEmpty()) parsedTitle = mt.trim();
                            if (ma != null && !ma.trim().isEmpty()) parsedArtist = ma.trim();
                            if (mal != null && !mal.trim().isEmpty()) parsedAlbum = mal.trim();
                            if (md != null && !md.trim().isEmpty()) {
                                parsedDurMs = Long.parseLong(md.trim());
                            }
                        } catch (Exception ignored) {
                        } finally {
                            try { mmr.release(); } catch (Exception ignored) {}
                        }
                    }

                    String cUri = resolveContentUriForPath(filePath);
                    JSONObject item = new JSONObject();
                    item.put("id", "fs-" + Math.abs(filePath.hashCode()));
                    item.put("title", parsedTitle);
                    item.put("artist", parsedArtist);
                    item.put("album", parsedAlbum);
                    item.put("durationMs", parsedDurMs);
                    item.put("path", filePath);
                    item.put("contentUri", cUri);
                    item.put("mimeType", "audio/*");
                    item.put("sizeBytes", size);
                    item.put("albumId", "0");
                    audioByPath.put(canonicalKey, item);
                } catch (Exception ignored) {}
            }
        }
    }

    private String normalizeDirPath(String rawPath) {
        if (rawPath == null) return "";
        String p = rawPath.trim().replace('\\\\', '/');
        while (p.length() > 1 && p.endsWith("/")) {
            p = p.substring(0, p.length() - 1);
        }
        return p;
    }

    private boolean isFileInsideSelectedFolders(String filePath, List<String> selectedDirs, boolean includeSubfolders) {
        if (filePath == null || filePath.isEmpty() || selectedDirs.isEmpty()) return false;
        File f = new File(filePath);
        String parent = normalizeDirPath(f.getParent());
        if (parent.isEmpty()) return false;
        String parentLower = parent.toLowerCase(Locale.ROOT);
        for (String dir : selectedDirs) {
            String dirLower = dir.toLowerCase(Locale.ROOT);
            if (parentLower.equals(dirLower)) {
                return true;
            }
            if (includeSubfolders && parentLower.startsWith(dirLower + "/")) {
                return true;
            }
        }
        return false;
    }

    private void collectFolderStatsRecursive(
            File dir,
            int depth,
            Map<String, int[]> statsByDir,
            int[] visitedBudget
    ) {
        if (dir == null || !dir.exists() || !dir.isDirectory() || depth > 7 || visitedBudget[0] <= 0) return;
        String dirName = dir.getName();
        if (dirName.startsWith(".")) return;
        String dirPathLower = dir.getAbsolutePath().toLowerCase(Locale.ROOT);
        if (dirPathLower.contains("/android/data")
                || dirPathLower.contains("/android/obb")
                || dirPathLower.endsWith("/.thumbnails")
                || dirPathLower.endsWith("/ringtones")
                || dirPathLower.endsWith("/notifications")
                || dirPathLower.endsWith("/alarms")
                || dirPathLower.endsWith("/whatsapp voice notes")) {
            return;
        }
        visitedBudget[0]--;
        File[] files = dir.listFiles();
        if (files == null) return;
        int audioCount = 0;
        int lrcCount = 0;
        List<File> subDirs = new ArrayList<>();
        for (File f : files) {
            if (f.isDirectory()) {
                subDirs.add(f);
            } else if (f.isFile()) {
                String lower = f.getName().toLowerCase(Locale.ROOT);
                if (isLyricFileName(lower)) {
                    lrcCount++;
                } else if (isAudioFileName(lower)) {
                    if (f.length() >= 16384 || lower.endsWith(".flac") || lower.endsWith(".wav")) {
                        audioCount++;
                    }
                }
            }
        }
        if (audioCount > 0) {
            String norm = normalizeDirPath(dir.getAbsolutePath());
            int[] existing = statsByDir.get(norm);
            if (existing == null) {
                statsByDir.put(norm, new int[]{audioCount, lrcCount});
            } else {
                existing[0] = Math.max(existing[0], audioCount);
                existing[1] = Math.max(existing[1], lrcCount);
            }
        }
        for (File sub : subDirs) {
            collectFolderStatsRecursive(sub, depth + 1, statsByDir, visitedBudget);
        }
    }

    private void collectSelectedFolderAudioAndLrc(
            File dir,
            int depth,
            boolean includeSubfolders,
            Map<String, JSONObject> audioByPath,
            Map<String, JSONObject> lrcByPath,
            int[] extraMetaBudget
    ) {
        if (dir == null || !dir.exists() || !dir.isDirectory() || depth > 10) return;
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (f.isDirectory()) {
                if (includeSubfolders && !f.getName().startsWith(".")) {
                    collectSelectedFolderAudioAndLrc(f, depth + 1, true, audioByPath, lrcByPath, extraMetaBudget);
                }
                continue;
            }
            if (!f.isFile()) continue;
            String name = f.getName();
            String filePath = f.getAbsolutePath();
            String lowerName = name.toLowerCase(Locale.ROOT);

            if (isLyricFileName(lowerName)) {
                if (!lrcByPath.containsKey(filePath)) {
                    try {
                        JSONObject obj = new JSONObject();
                        obj.put("name", name);
                        obj.put("path", filePath);
                        lrcByPath.put(filePath, obj);
                    } catch (Exception ignored) {}
                }
                continue;
            }

            if (isAudioFileName(lowerName)) {
                String canonicalKey = filePath.toLowerCase(Locale.ROOT);
                if (audioByPath.containsKey(canonicalKey)) continue;
                long size = f.length();
                if (size < 16384 && !lowerName.endsWith(".flac") && !lowerName.endsWith(".wav")) continue;

                try {
                    String baseName = name.replaceFirst("\\\\.[^.]+$", "");
                    String parsedTitle = baseName;
                    String parsedArtist = "Bilinmeyen Sanatçı";
                    String parsedAlbum = f.getParentFile() != null ? f.getParentFile().getName() : "Telefon Hafızası";
                    long parsedDurMs = 0L;

                    int dashIdx = baseName.indexOf(" - ");
                    if (dashIdx > 0 && dashIdx < baseName.length() - 3) {
                        parsedArtist = baseName.substring(0, dashIdx).trim();
                        parsedTitle = baseName.substring(dashIdx + 3).trim();
                    }

                    if (extraMetaBudget[0] > 0) {
                        extraMetaBudget[0]--;
                        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                        try {
                            mmr.setDataSource(filePath);
                            String mt = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);
                            String ma = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);
                            String mal = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM);
                            String md = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                            if (mt != null && !mt.trim().isEmpty()) parsedTitle = mt.trim();
                            if (ma != null && !ma.trim().isEmpty()) parsedArtist = ma.trim();
                            if (mal != null && !mal.trim().isEmpty()) parsedAlbum = mal.trim();
                            if (md != null && !md.trim().isEmpty()) {
                                parsedDurMs = Long.parseLong(md.trim());
                            }
                        } catch (Exception ignored) {
                        } finally {
                            try { mmr.release(); } catch (Exception ignored) {}
                        }
                    }

                    String cUri = resolveContentUriForPath(filePath);
                    JSONObject item = new JSONObject();
                    item.put("id", "fs-" + Math.abs(filePath.hashCode()));
                    item.put("title", parsedTitle);
                    item.put("artist", parsedArtist);
                    item.put("album", parsedAlbum);
                    item.put("durationMs", parsedDurMs);
                    item.put("path", filePath);
                    item.put("contentUri", cUri);
                    item.put("mimeType", "audio/*");
                    item.put("sizeBytes", size);
                    item.put("albumId", "0");
                    audioByPath.put(canonicalKey, item);
                } catch (Exception ignored) {}
            }
        }
    }

    public class AuraSubNativeBridge {

        @JavascriptInterface
        public String getPermissionStatus() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("notificationsGranted", isNotificationGranted());
                obj.put("storageGranted", isStorageGranted());
                obj.put("videoStorageGranted", isVideoStorageGranted());
                obj.put("bluetoothGranted", isBluetoothConnectGranted());
            } catch (Exception ignored) {}
            return obj.toString();
        }

        @JavascriptInterface
        public void requestAllPermissions() {
            runOnUiThread(() -> {
                List<String> needed = new ArrayList<>();
                if (Build.VERSION.SDK_INT >= 33) {
                    if (!isNotificationGranted()) {
                        needed.add(Manifest.permission.POST_NOTIFICATIONS);
                    }
                    if (!isStorageGranted()) {
                        needed.add(Manifest.permission.READ_MEDIA_AUDIO);
                    }
                    if (!isVideoStorageGranted()) {
                        needed.add(Manifest.permission.READ_MEDIA_VIDEO);
                    }
                } else {
                    if (!isStorageGranted()) {
                        needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
                    }
                }
                if (Build.VERSION.SDK_INT >= 31 && !isBluetoothConnectGranted()) {
                    needed.add(Manifest.permission.BLUETOOTH_CONNECT);
                }
                if (!needed.isEmpty()) {
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            needed.toArray(new String[0]),
                            REQ_ALL_PERMS
                    );
                }
            });
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33) {
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.POST_NOTIFICATIONS},
                            REQ_NOTIF_PERM
                    );
                }
            });
        }

        @JavascriptInterface
        public boolean isBatteryOptimizationIgnored() {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null) {
                        return pm.isIgnoringBatteryOptimizations(getPackageName());
                    }
                }
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public void requestIgnoreBatteryOptimization() {
            runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                        String pkg = getPackageName();
                        if (pm != null && pm.isIgnoringBatteryOptimizations(pkg)) {
                            return;
                        }
                        try {
                            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                            intent.setData(Uri.parse("package:" + pkg));
                            startActivity(intent);
                        } catch (Throwable fallbackErr) {
                            Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                            startActivity(fallback);
                        }
                    }
                } catch (Throwable ignored) {}
            });
        }

        @JavascriptInterface
        public void requestStoragePermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33) {
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{
                                    Manifest.permission.READ_MEDIA_AUDIO,
                                    Manifest.permission.READ_MEDIA_VIDEO
                            },
                            REQ_STORAGE_PERM
                    );
                } else {
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.READ_EXTERNAL_STORAGE},
                            REQ_STORAGE_PERM
                    );
                }
            });
        }

        @JavascriptInterface
        public void requestVideoStoragePermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33) {
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.READ_MEDIA_VIDEO},
                            REQ_STORAGE_PERM
                    );
                } else {
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.READ_EXTERNAL_STORAGE},
                            REQ_STORAGE_PERM
                    );
                }
            });
        }

        @JavascriptInterface
        public void showPlaybackNotification(String title, String artist, String audioSpec, boolean isPlaying) {
            postMediaStyleNotification(title, artist, audioSpec, isPlaying, 0L, 0L, "");
        }

        @JavascriptInterface
        public void showMediaNotification(
                String title,
                String artist,
                String audioSpec,
                boolean isPlaying,
                long durationMs,
                long positionMs,
                String coverUrl
        ) {
            postMediaStyleNotification(title, artist, audioSpec, isPlaying, durationMs, positionMs, coverUrl);
        }

        @JavascriptInterface
        public void updatePlaybackPosition(long positionMs, long durationMs, boolean isPlaying) {
            runOnUiThread(() -> updateMediaSessionState(positionMs, durationMs, isPlaying));
        }

        @JavascriptInterface
        public void updateWidgetState(String title, String artist, boolean isPlaying) {
            updateWidgetState(title, artist, isPlaying, "");
        }

        @JavascriptInterface
        public void updateWidgetState(String title, String artist, boolean isPlaying, String coverUrl) {
            final String safeTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "AURA Hi RES Müzik Çalar";
            final String safeArtist = (artist != null && !artist.trim().isEmpty()) ? artist.trim() : "Hi-Res Audio";
            final String safeCoverUrl = sanitizeNotificationCoverUrl(coverUrl);
            final long gen = widgetArtGeneration.incrementAndGet();

            final boolean trackChanged = !safeTitle.equals(sharedTitle) || !safeArtist.equals(sharedArtist);
            final boolean coverChanged = !safeCoverUrl.isEmpty() && !safeCoverUrl.equals(sharedCoverUrl);

            sharedTitle = safeTitle;
            sharedArtist = safeArtist;
            sharedIsPlaying = isPlaying;

            Bitmap syncArt = null;
            if (!safeCoverUrl.isEmpty()) {
                syncArt = coverBitmapCache.get(safeCoverUrl);
                if ((syncArt == null || syncArt.isRecycled()) && isImmediateLocalCoverSource(safeCoverUrl)) {
                    syncArt = resolveArtworkBitmapReal(safeCoverUrl);
                }
                if (syncArt != null && !syncArt.isRecycled()) {
                    sharedArtwork = syncArt;
                    sharedCoverUrl = safeCoverUrl;
                } else if (trackChanged || coverChanged) {
                    sharedArtwork = null;
                    sharedCoverUrl = safeCoverUrl;
                }
            } else if (!trackChanged && sharedArtwork != null && !sharedArtwork.isRecycled()) {
                syncArt = sharedArtwork;
            } else if (trackChanged) {
                sharedArtwork = null;
                sharedCoverUrl = "";
            }

            final Bitmap immediateBitmap = (syncArt != null && !syncArt.isRecycled()) ? syncArt : null;
            final boolean needAsync = !safeCoverUrl.isEmpty() && immediateBitmap == null;
            final boolean clearCachedArt = trackChanged && safeCoverUrl.isEmpty() && immediateBitmap == null;

            runOnUiThread(() -> {
                if (gen != widgetArtGeneration.get()) return;
                AuraSubWidgetProvider.updateWidgetState(
                        MainActivity.this,
                        safeTitle,
                        safeArtist,
                        isPlaying,
                        immediateBitmap,
                        clearCachedArt
                );
            });

            if (!needAsync) return;

            new Thread(() -> {
                Bitmap artwork = resolveArtworkBitmapReal(safeCoverUrl);
                if (gen != widgetArtGeneration.get()) return;
                if (artwork != null && !artwork.isRecycled()) {
                    sharedArtwork = artwork;
                    sharedCoverUrl = safeCoverUrl;
                }
                final Bitmap finalArt = (artwork != null && !artwork.isRecycled()) ? artwork : null;
                runOnUiThread(() -> {
                    if (gen != widgetArtGeneration.get()) return;
                    AuraSubWidgetProvider.updateWidgetState(
                            MainActivity.this,
                            safeTitle,
                            safeArtist,
                            sharedIsPlaying,
                            finalArt,
                            false
                    );
                });
            }, "AuraSub-WidgetArt").start();
        }

        @JavascriptInterface
        public void widgetBridgeReady() {
            widgetBridgeReady = true;
            String queued = acceptWidgetCommand(null);
            if (queued != null) {
                dispatchMediaCommandToJs(queued, 0.0);
            }
            runOnUiThread(() ->
                    AuraSubWidgetProvider.updateWidgetState(
                            MainActivity.this,
                            sharedTitle,
                            sharedArtist,
                            sharedIsPlaying,
                            sharedArtwork,
                            false
                    )
            );
        }

        @JavascriptInterface
        public void hidePlaybackNotification() {
            updatePlaybackWakeLock(false);
            stopForegroundPlaybackService();
            runOnUiThread(() -> {
                try {
                    NotificationManagerCompat.from(MainActivity.this).cancel(NOTIFICATION_ID);
                } catch (Exception ignored) {}
                AuraSubWidgetProvider.updateWidgetState(
                        MainActivity.this,
                        sharedTitle,
                        sharedArtist,
                        false,
                        sharedArtwork,
                        false
                );
            });
        }

        @JavascriptInterface
        public void nativeSetRoutingPreference(String route, boolean bypassMixer) {
            preferredRoute = route != null ? route : "auto";
            nativeDirectBypassActive = bypassMixer;
            if (Build.VERSION.SDK_INT >= 23) {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                AudioDeviceInfo dev = selectPreferredAudioDevice(
                        am,
                        "usbdac".equals(preferredRoute),
                        "bluetooth".equals(preferredRoute)
                );
                if (dev != null) {
                    if (currentAudioTrack != null) {
                        try {
                            currentAudioTrack.setPreferredDevice(dev);
                            CharSequence pname = dev.getProductName();
                            nativeActiveDeviceName = pname != null && pname.length() > 0 ? pname.toString() : mapDeviceType(dev.getType());
                            nativeActiveDeviceType = mapDeviceType(dev.getType());
                        } catch (Exception ignored) {}
                    }
                    if (usingFallbackMediaPlayer && fallbackMediaPlayer != null && Build.VERSION.SDK_INT >= 28) {
                        try {
                            fallbackMediaPlayer.setPreferredDevice(dev);
                            CharSequence pname = dev.getProductName();
                            nativeActiveDeviceName = pname != null && pname.length() > 0 ? pname.toString() : mapDeviceType(dev.getType());
                            nativeActiveDeviceType = mapDeviceType(dev.getType());
                        } catch (Exception ignored) {}
                    }
                }
            }
        }

        private int[] getBtNegotiatedCodecParams() {
            // returns { sampleRateHz, bitsPerSample } or { 0, 0 }
            int[] res = new int[]{0, 0};
            if (!isBluetoothConnectGranted()) {
                lastBtStatusReason = "BLUETOOTH_CONNECT izni eksik";
                return res;
            }
            if (mBluetoothA2dp == null) {
                initBluetoothProfileProxy();
            }
            if (mBluetoothA2dp != null) {
                try {
                    List<BluetoothDevice> btDevices = mBluetoothA2dp.getConnectedDevices();
                    if (btDevices != null && !btDevices.isEmpty()) {
                        BluetoothDevice btDev = btDevices.get(0);
                        if (btDev.getName() != null && !btDev.getName().isEmpty()) {
                            cachedBtDeviceName = btDev.getName();
                        }
                        Method getCodecStatusMethod = BluetoothA2dp.class.getMethod("getCodecStatus", BluetoothDevice.class);
                        getCodecStatusMethod.setAccessible(true);
                        Object codecStatus = getCodecStatusMethod.invoke(mBluetoothA2dp, btDev);
                        if (codecStatus != null) {
                            parseAndCacheCodecStatus(codecStatus);
                        }
                    }
                } catch (Exception e) {
                    Throwable cause = e.getCause() != null ? e.getCause() : e;
                    if (cause instanceof SecurityException || e instanceof SecurityException) {
                        lastBtStatusReason = "ANDROID_PRIVILEGED";
                    } else {
                        lastBtStatusReason = cause.getClass().getSimpleName();
                    }
                }
            }
            if (cachedBtSampleRateHz > 0) res[0] = cachedBtSampleRateHz;
            if (cachedBtBitsPerSample > 0) res[1] = cachedBtBitsPerSample;
            return res;
        }

        private void populateLiveBtJsonFields(
                JSONObject target,
                String defaultName,
                int halSampleRate,
                int halBits
        ) throws Exception {
            getBtNegotiatedCodecParams();
            boolean verified = !cachedBtCodecName.isEmpty() && cachedBtBitsPerSample > 0;
            String devName = !cachedBtDeviceName.isEmpty() ? cachedBtDeviceName : defaultName;
            boolean privilegedRestricted = "ANDROID_PRIVILEGED".equals(lastBtStatusReason);
            target.put("connected", true);
            target.put("deviceName", devName);
            target.put("codecVerified", verified);
            target.put("privilegedBlocked", !verified && privilegedRestricted);
            if (verified) {
                target.put("codecName", cachedBtCodecName);
                target.put("sampleRateHz", cachedBtSampleRateHz > 0 ? cachedBtSampleRateHz : halSampleRate);
                target.put("bitsPerSample", cachedBtBitsPerSample);
                target.put("bitrateLabel", cachedBtBitrateLabel);
                target.put("diagnosticNote", "Canlı A2DP Codec Doğrulandı");
            } else {
                // AudioDeviceInfo for Bluetooth A2DP typically reports HAL 16-bit even when LDAC runs 24/32-bit;
                // never fake 16 Bit when real A2DP codec status wasn't accessible.
                target.put("codecName", "Bluetooth A2DP");
                target.put("sampleRateHz", halSampleRate > 0 ? halSampleRate : 48000);
                target.put("bitsPerSample", halBits >= 24 ? halBits : 0);
                if (!isBluetoothConnectGranted()) {
                    target.put("bitrateLabel", "Yakındaki Cihazlar (Bluetooth) İzni Gerekli");
                    target.put("diagnosticNote", "BLUETOOTH_CONNECT izni gerekli");
                } else if (privilegedRestricted) {
                    target.put("bitrateLabel", "Android 13+ BT Gizlilik Kısıtı (Geliştirici Ayarı Aktif)");
                    target.put("diagnosticNote", "Sistem Korumalı (A2DP)");
                } else {
                    target.put("bitrateLabel", "Sistem A2DP Modu");
                    target.put("diagnosticNote", "Sistem A2DP (Codec Gizli)");
                }
            }
        }

        private String resolveRouteKindFromDevice(AudioDeviceInfo dev) {
            if (dev == null || Build.VERSION.SDK_INT < 23) return "speaker";
            int dtype = dev.getType();
            if (isUsbAudioType(dtype)) return "usbdac";
            if (isBluetoothAudioType(dtype)) return "bluetooth";
            if (dtype == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || dtype == AudioDeviceInfo.TYPE_WIRED_HEADSET) return "headphones";
            return "speaker";
        }

        private String formatRateTag(int rateHz) {
            if (rateHz == 44100) return "44.1 kHz";
            if (rateHz == 88200) return "88.2 kHz";
            if (rateHz == 176400) return "176.4 kHz";
            return String.format(Locale.US, "%.1f kHz", rateHz / 1000.0);
        }

        private String formatBitsLabelFromAndroidEnc(int enc, boolean isQ8_24) {
            if (enc == AudioFormat.ENCODING_PCM_FLOAT) return "Float32";
            if (enc == 22) return isQ8_24 ? "32 (8.24) bit" : "32 bit";
            if (enc == 21) return "24 bit";
            return "16 bit";
        }

        private String formatSelectedModeLabel(String mode) {
            if ("codec".equals(mode)) return "Codec";
            if ("auto".equals(mode)) return "Otomatik";
            if ("16".equals(mode)) return "16 bit";
            if ("24".equals(mode)) return "24 bit";
            if ("32".equals(mode)) return "32 bit";
            if ("float32".equals(mode)) return "Float32";
            if ("32_8_24".equals(mode)) return "32 (8.24) bit";
            return dspTargetBits + " bit";
        }

        private AudioTrack createAudioTrackForEncoding(
                AudioAttributes attrs,
                int sampleRate,
                int channels,
                int channelMask,
                int encoding,
                boolean isHiResMode
        ) {
            if (encoding != AudioFormat.ENCODING_PCM_16BIT && Build.VERSION.SDK_INT < 21) return null;
            if ((encoding == 21 || encoding == 22) && Build.VERSION.SDK_INT < 31) return null;
            try {
                int minBuf = AudioTrack.getMinBufferSize(sampleRate, channelMask, encoding);
                if (minBuf <= 0) return null;
                int bps = (encoding == AudioFormat.ENCODING_PCM_FLOAT || encoding == 22) ? 4 : (encoding == 21 ? 3 : 2);
                int frameBytes = Math.max(2, bps * channels);
                int baseBuf = Math.max(minBuf * 2, encoding == AudioFormat.ENCODING_PCM_16BIT ? 16384 : 32768);
                int alignedBuf = ((baseBuf + frameBytes - 1) / frameBytes) * frameBytes;
                AudioFormat af = new AudioFormat.Builder()
                        .setSampleRate(sampleRate)
                        .setChannelMask(channelMask)
                        .setEncoding(encoding)
                        .build();

                AudioTrack tr = null;
                if (Build.VERSION.SDK_INT >= 26 && isHiResMode) {
                    try {
                        tr = new AudioTrack.Builder()
                                .setAudioAttributes(attrs)
                                .setAudioFormat(af)
                                .setBufferSizeInBytes(alignedBuf)
                                .setTransferMode(AudioTrack.MODE_STREAM)
                                .setPerformanceMode(AudioTrack.PERFORMANCE_MODE_NONE)
                                .build();
                    } catch (Exception ignored) {
                        tr = null;
                    }
                }
                if (tr == null) {
                    tr = new AudioTrack(
                            attrs,
                            af,
                            alignedBuf,
                            AudioTrack.MODE_STREAM,
                            AudioManager.AUDIO_SESSION_ID_GENERATE
                    );
                }
                if (tr.getState() == AudioTrack.STATE_INITIALIZED) {
                    return tr;
                }
                try { tr.release(); } catch (Exception ignored) {}
            } catch (Exception ignored) {}
            return null;
        }

        private boolean openExtractorDataSource(MediaExtractor extractor, String filePath, String contentUri) {
            boolean hasPath = filePath != null && !filePath.isEmpty();
            if (hasPath) {
                File f = new File(filePath);
                if (f.exists() && f.isFile() && f.canRead()) {
                    try (FileInputStream fis = new FileInputStream(f)) {
                        extractor.setDataSource(fis.getFD());
                        return true;
                    } catch (Exception ignored) {}
                }
                try {
                    extractor.setDataSource(filePath);
                    return true;
                } catch (Exception ignored) {}
            }
            String resolvedUri = (contentUri != null && !contentUri.isEmpty()) ? contentUri : resolveContentUriForPath(filePath);
            if (!resolvedUri.isEmpty()) {
                try (AssetFileDescriptor afd = getContentResolver().openAssetFileDescriptor(Uri.parse(resolvedUri), "r")) {
                    if (afd != null) {
                        if (afd.getDeclaredLength() < 0) {
                            extractor.setDataSource(afd.getFileDescriptor());
                        } else {
                            extractor.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                        }
                        return true;
                    }
                } catch (Exception ignored) {}
            }
            return false;
        }

        private boolean openMediaPlayerDataSource(MediaPlayer mp, String filePath, String contentUri) {
            boolean hasPath = filePath != null && !filePath.isEmpty();
            if (hasPath) {
                File f = new File(filePath);
                if (f.exists() && f.isFile() && f.canRead()) {
                    try (FileInputStream fis = new FileInputStream(f)) {
                        mp.setDataSource(fis.getFD());
                        return true;
                    } catch (Exception ignored) {}
                }
                try {
                    mp.setDataSource(filePath);
                    return true;
                } catch (Exception ignored) {}
            }
            String resolvedUri = (contentUri != null && !contentUri.isEmpty()) ? contentUri : resolveContentUriForPath(filePath);
            if (!resolvedUri.isEmpty()) {
                try {
                    mp.setDataSource(MainActivity.this, Uri.parse(resolvedUri));
                    return true;
                } catch (Exception ignored) {}
            }
            return false;
        }

        private boolean hasDsdExtension(String s) {
            if (s == null || s.isEmpty()) return false;
            String lower = s.toLowerCase(Locale.ROOT);
            return lower.endsWith(".dsf") || lower.endsWith(".dff")
                    || lower.contains(".dsf?") || lower.contains(".dff?");
        }

        private boolean isDsdSource(String filePath, String contentUri) {
            if (hasDsdExtension(filePath) || hasDsdExtension(contentUri)) return true;
            String resolvedUri = (contentUri != null && !contentUri.isEmpty()) ? contentUri : resolveContentUriForPath(filePath);
            if (!resolvedUri.isEmpty()) {
                try (Cursor c = getContentResolver().query(Uri.parse(resolvedUri), new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst()) {
                        String disp = c.getString(0);
                        if (hasDsdExtension(disp)) return true;
                    }
                } catch (Exception ignored) {}
            }
            return false;
        }

        private boolean isUsbAudioConnected() {
            try {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am != null && Build.VERSION.SDK_INT >= 23) {
                    for (AudioDeviceInfo dev : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                        if (isUsbAudioType(dev.getType())) return true;
                    }
                }
            } catch (Exception ignored) {}
            return false;
        }

        private boolean shouldUseDoP(boolean preferUsb, boolean bypassMixer) {
            String mode = dspDsdMode != null ? dspDsdMode : "auto";
            if ("dop".equals(mode)) return true;
            if ("dsd_to_pcm".equals(mode)) return false;
            return bypassMixer || preferUsb || isUsbAudioConnected();
        }

        private String formatDsdRateMultiplier(int dsdRateHz) {
            if (dsdRateHz >= 11289600) return "DSD256";
            if (dsdRateHz >= 5644800) return "DSD128";
            return "DSD64";
        }

        private final class DsdStreamSource implements AutoCloseable {
            RandomAccessFile raf;
            AssetFileDescriptor afd;
            FileInputStream fis;
            FileChannel channel;
            File tempCacheFile;
            long baseOffset = 0L;
            long streamLength = 0L;

            void open(String filePath, String contentUri) throws Exception {
                if (filePath != null && !filePath.isEmpty()) {
                    File f = new File(filePath);
                    if (f.exists() && f.isFile() && f.canRead()) {
                        raf = new RandomAccessFile(f, "r");
                        streamLength = raf.length();
                        return;
                    }
                }
                String resolvedUri = (contentUri != null && !contentUri.isEmpty()) ? contentUri : resolveContentUriForPath(filePath);
                if (!resolvedUri.isEmpty()) {
                    Uri u = Uri.parse(resolvedUri);
                    try {
                        afd = getContentResolver().openAssetFileDescriptor(u, "r");
                        if (afd != null) {
                            fis = new FileInputStream(afd.getFileDescriptor());
                            channel = fis.getChannel();
                            baseOffset = Math.max(0L, afd.getStartOffset());
                            long decl = afd.getDeclaredLength();
                            streamLength = decl > 0 ? decl : Math.max(0L, channel.size() - baseOffset);
                            if (streamLength > 0) {
                                channel.position(baseOffset);
                                return;
                            }
                        }
                    } catch (Exception ignored) {
                        closeStreamsOnly();
                    }

                    // Fallback: copy non-seekable content stream into private cache file
                    File cacheTmp = new File(getCacheDir(), "aurasub_dsd_stream.bin");
                    try (InputStream is = getContentResolver().openInputStream(u);
                         FileOutputStream fos = new FileOutputStream(cacheTmp)) {
                        if (is == null) throw new Exception("Unable to open DSD InputStream");
                        byte[] copyBuf = new byte[65536];
                        int n;
                        while ((n = is.read(copyBuf)) > 0) {
                            fos.write(copyBuf, 0, n);
                        }
                    }
                    tempCacheFile = cacheTmp;
                    raf = new RandomAccessFile(cacheTmp, "r");
                    streamLength = raf.length();
                    return;
                }
                throw new Exception("DSD source unavailable");
            }

            int readAt(long pos, byte[] dst, int off, int len) throws Exception {
                if (pos < 0 || pos >= streamLength || len <= 0) return -1;
                int toRead = (int) Math.min((long) len, streamLength - pos);
                if (raf != null) {
                    raf.seek(pos);
                    int total = 0;
                    while (total < toRead) {
                        int r = raf.read(dst, off + total, toRead - total);
                        if (r <= 0) break;
                        total += r;
                    }
                    return total > 0 ? total : -1;
                }
                if (channel != null) {
                    channel.position(baseOffset + pos);
                    ByteBuffer bb = ByteBuffer.wrap(dst, off, toRead);
                    int total = 0;
                    while (total < toRead) {
                        int r = channel.read(bb);
                        if (r <= 0) break;
                        total += r;
                    }
                    return total > 0 ? total : -1;
                }
                return -1;
            }

            private void closeStreamsOnly() {
                if (channel != null) { try { channel.close(); } catch (Exception ignored) {} channel = null; }
                if (fis != null) { try { fis.close(); } catch (Exception ignored) {} fis = null; }
                if (afd != null) { try { afd.close(); } catch (Exception ignored) {} afd = null; }
                if (raf != null) { try { raf.close(); } catch (Exception ignored) {} raf = null; }
            }

            @Override
            public void close() {
                closeStreamsOnly();
                if (tempCacheFile != null) {
                    try { tempCacheFile.delete(); } catch (Exception ignored) {}
                    tempCacheFile = null;
                }
            }
        }

        private long readU32LE(byte[] b, int o) {
            return ((long) (b[o] & 0xFF))
                    | (((long) (b[o + 1] & 0xFF)) << 8)
                    | (((long) (b[o + 2] & 0xFF)) << 16)
                    | (((long) (b[o + 3] & 0xFF)) << 24);
        }

        private long readU64LE(byte[] b, int o) {
            long lo = readU32LE(b, o);
            long hi = readU32LE(b, o + 4);
            return lo | (hi << 32);
        }

        private int readU16BE(byte[] b, int o) {
            return ((b[o] & 0xFF) << 8) | (b[o + 1] & 0xFF);
        }

        private long readU32BE(byte[] b, int o) {
            return (((long) (b[o] & 0xFF)) << 24)
                    | (((long) (b[o + 1] & 0xFF)) << 16)
                    | (((long) (b[o + 2] & 0xFF)) << 8)
                    | ((long) (b[o + 3] & 0xFF));
        }

        private long readU64BE(byte[] b, int o) {
            long hi = readU32BE(b, o);
            long lo = readU32BE(b, o + 4);
            return (hi << 32) | lo;
        }

        private void playNativeDsdStream(
                long mySession,
                String filePath,
                String contentUri,
                boolean preferUsb,
                boolean preferBluetooth,
                boolean bypassMixer,
                CountDownLatch startupLatch,
                boolean[] startedOk
        ) {
            AudioTrack track = null;
            boolean audioFramesOutput = false;
            try (DsdStreamSource src = new DsdStreamSource()) {
                src.open(filePath, contentUri);
                if (src.streamLength < 92) {
                    throw new Exception("DSD file header too short");
                }
                byte[] hdr = new byte[128];
                if (src.readAt(0L, hdr, 0, Math.min(128, (int) src.streamLength)) < 44) {
                    throw new Exception("Unable to read DSD header");
                }

                boolean isDsf = false;
                int channels = 2;
                int dsdRateHz = 2822400;
                long sampleCountPerChannel = 0L;
                int blockSizePerChannel = 4096;
                long dataOffset = 0L;
                long dataByteLength = 0L;

                String magic = new String(hdr, 0, 4, StandardCharsets.US_ASCII);
                if ("DSD ".equals(magic)) {
                    isDsf = true;
                    long dsdChunkSize = readU64LE(hdr, 4);
                    int fmtOff = (int) Math.max(28L, Math.min(64L, dsdChunkSize));
                    byte[] fmtBuf = new byte[64];
                    src.readAt(fmtOff, fmtBuf, 0, 52);
                    if (!"fmt ".equals(new String(fmtBuf, 0, 4, StandardCharsets.US_ASCII))) {
                        throw new Exception("Invalid DSF fmt chunk");
                    }
                    long fmtSize = readU64LE(fmtBuf, 4);
                    channels = Math.max(1, Math.min(2, (int) readU32LE(fmtBuf, 24)));
                    dsdRateHz = (int) Math.max(2822400L, readU32LE(fmtBuf, 28));
                    sampleCountPerChannel = Math.max(0L, readU64LE(fmtBuf, 36));
                    blockSizePerChannel = Math.max(1, (int) readU32LE(fmtBuf, 44));

                    long dataChunkOff = fmtOff + Math.max(52L, fmtSize);
                    byte[] dataHdr = new byte[16];
                    if (src.readAt(dataChunkOff, dataHdr, 0, 12) < 12 ||
                            !"data".equals(new String(dataHdr, 0, 4, StandardCharsets.US_ASCII))) {
                        throw new Exception("Invalid DSF data chunk");
                    }
                    long dataChunkSize = readU64LE(dataHdr, 4);
                    dataOffset = dataChunkOff + 12L;
                    dataByteLength = Math.max(0L, Math.min(dataChunkSize - 12L, src.streamLength - dataOffset));
                } else if ("FRM8".equals(magic)) {
                    isDsf = false;
                    long cursor = 12L;
                    byte[] ck = new byte[16];
                    while (cursor + 12L <= src.streamLength) {
                        if (src.readAt(cursor, ck, 0, 12) < 12) break;
                        String ckId = new String(ck, 0, 4, StandardCharsets.US_ASCII);
                        long ckSize = readU64BE(ck, 4);
                        long payloadStart = cursor + 12L;
                        if ("PROP".equals(ckId)) {
                            long subCursor = payloadStart + 4L; // skip "SND "
                            long propEnd = Math.min(src.streamLength, payloadStart + ckSize);
                            while (subCursor + 12L <= propEnd) {
                                if (src.readAt(subCursor, ck, 0, 12) < 12) break;
                                String subId = new String(ck, 0, 4, StandardCharsets.US_ASCII);
                                long subSize = readU64BE(ck, 4);
                                long subPayload = subCursor + 12L;
                                if ("FS  ".equals(subId) && subSize >= 4L) {
                                    byte[] fsb = new byte[4];
                                    if (src.readAt(subPayload, fsb, 0, 4) == 4) {
                                        dsdRateHz = (int) Math.max(2822400L, readU32BE(fsb, 0));
                                    }
                                } else if ("CHNL".equals(subId) && subSize >= 2L) {
                                    byte[] chb = new byte[2];
                                    if (src.readAt(subPayload, chb, 0, 2) == 2) {
                                        channels = Math.max(1, Math.min(2, readU16BE(chb, 0)));
                                    }
                                }
                                subCursor = subPayload + subSize + ((subSize & 1L) != 0L ? 1L : 0L);
                            }
                        } else if ("DSD ".equals(ckId)) {
                            dataOffset = payloadStart;
                            dataByteLength = Math.max(0L, Math.min(ckSize, src.streamLength - payloadStart));
                            break;
                        }
                        cursor = payloadStart + ckSize + ((ckSize & 1L) != 0L ? 1L : 0L);
                    }
                    if (dataOffset <= 0L || dataByteLength <= 0L) {
                        throw new Exception("DSDIFF DSD data chunk not found");
                    }
                    sampleCountPerChannel = (dataByteLength / Math.max(1, channels)) * 8L;
                } else {
                    throw new Exception("Unsupported DSD container");
                }

                long totalLogicalBytesPerCh = Math.max(0L, Math.min(
                        dataByteLength / Math.max(1, channels),
                        sampleCountPerChannel > 0 ? ((sampleCountPerChannel + 7L) / 8L) : (dataByteLength / Math.max(1, channels))
                ));
                if (totalLogicalBytesPerCh <= 0L) {
                    throw new Exception("Empty DSD audio stream");
                }

                nativeChannels = channels;
                nativeSourceSampleRate = dsdRateHz;
                nativeDurationSec = (double) (totalLogicalBytesPerCh * 8L) / (double) Math.max(1, dsdRateHz);
                String dsdMultLabel = formatDsdRateMultiplier(dsdRateHz);

                int trackChannelMask = channels == 1 ? AudioFormat.CHANNEL_OUT_MONO : AudioFormat.CHANNEL_OUT_STEREO;
                AudioAttributes trackAttrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build();

                boolean trackReady = false;
                boolean useDoP = false;
                int openedRate = 176400;
                int trackPcmEncoding = 21;
                boolean isQ8_24Mode = false;
                AudioDeviceInfo trackPrefDev = null;

                long logicalByteCursor = 0L;
                int dopMarkerToggle = 0; // 0 -> 0x05, 1 -> 0xFA
                double dsdAccumCursor = 0.0;
                double lpL1 = 0.0, lpL2 = 0.0, lpR1 = 0.0, lpR2 = 0.0;
                final double gainPlus6Db = Math.pow(10.0, 6.0 / 20.0);

                final int CHUNK_BYTES_PER_CH = 4096; // even number for clean 2-byte DoP pairs
                byte[] dsfCh0 = new byte[CHUNK_BYTES_PER_CH];
                byte[] dsfCh1 = new byte[CHUNK_BYTES_PER_CH];
                byte[] dffBlock = new byte[CHUNK_BYTES_PER_CH * 2];
                byte[] dopOutBytes = new byte[CHUNK_BYTES_PER_CH * 8];
                float[] dopOutFloats = new float[CHUNK_BYTES_PER_CH * 2];
                double[] pcmDoubleBuf = new double[32768];
                byte[] pcmOutBytes = new byte[131072];
                float[] pcmOutFloats = new float[32768];

                while (!stopRequested && mySession == playbackSessionSeq && logicalByteCursor < totalLogicalBytesPerCh) {
                    if (nativePaused) {
                        if (track != null && track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) {
                            try { track.pause(); } catch (Exception ignored) {}
                        }
                        try { Thread.sleep(25); } catch (InterruptedException ignored) { break; }
                        continue;
                    }

                    if (trackReconfigureRequested && trackReady) {
                        trackReconfigureRequested = false;
                        if (track != null) {
                            try { track.pause(); track.flush(); track.stop(); track.release(); } catch (Exception ignored) {}
                            track = null;
                            currentAudioTrack = null;
                        }
                        trackReady = false;
                    }

                    if (!trackReady) {
                        useDoP = shouldUseDoP(preferUsb, bypassMixer);
                        nativeDsdActive = true;
                        nativeDsdDopLocked = useDoP;

                        AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                        trackPrefDev = selectPreferredAudioDevice(am, preferUsb, preferBluetooth);
                        AudioDeviceInfo displayDev = trackPrefDev != null ? trackPrefDev : detectActiveOutputDeviceForDisplay(am);

                        int[] rateCandidates;
                        int[] encCandidates;
                        boolean wantHiRes = true;

                        if (useDoP) {
                            int dopRate = Math.max(176400, dsdRateHz / 16);
                            rateCandidates = dopRate > 176400 ? new int[]{dopRate, 176400, 96000, 48000} : new int[]{176400, 96000, 48000};
                            encCandidates = Build.VERSION.SDK_INT >= 31
                                    ? new int[]{21, 22, AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT}
                                    : (Build.VERSION.SDK_INT >= 21
                                        ? new int[]{AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT}
                                        : new int[]{AudioFormat.ENCODING_PCM_16BIT});
                        } else {
                            int reqRate = 176400;
                            if ("fixed".equals(dspSampleRateMode) && dspTargetSampleRate > 0) {
                                reqRate = Math.max(44100, Math.min(384000, dspTargetSampleRate));
                            }
                            rateCandidates = reqRate == 176400
                                    ? new int[]{176400, 96000, 48000}
                                    : new int[]{reqRate, 176400, 96000, 48000};
                            String fmtMode = dspSampleFormatMode != null ? dspSampleFormatMode : "auto";
                            isQ8_24Mode = "32_8_24".equals(fmtMode);
                            encCandidates = Build.VERSION.SDK_INT >= 31
                                    ? ("float32".equals(fmtMode)
                                        ? new int[]{AudioFormat.ENCODING_PCM_FLOAT, 22, 21, AudioFormat.ENCODING_PCM_16BIT}
                                        : ("32".equals(fmtMode) || isQ8_24Mode
                                            ? new int[]{22, AudioFormat.ENCODING_PCM_FLOAT, 21, AudioFormat.ENCODING_PCM_16BIT}
                                            : new int[]{21, AudioFormat.ENCODING_PCM_FLOAT, 22, AudioFormat.ENCODING_PCM_16BIT}))
                                    : (Build.VERSION.SDK_INT >= 21
                                        ? new int[]{AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT}
                                        : new int[]{AudioFormat.ENCODING_PCM_16BIT});
                        }

                        track = null;
                        dsdLoopTrack:
                        for (int candSr : rateCandidates) {
                            for (int candEnc : encCandidates) {
                                AudioTrack cand = createAudioTrackForEncoding(trackAttrs, candSr, channels, trackChannelMask, candEnc, wantHiRes);
                                if (cand != null) {
                                    track = cand;
                                    openedRate = candSr;
                                    trackPcmEncoding = candEnc;
                                    break dsdLoopTrack;
                                }
                            }
                        }
                        if (track == null) {
                            throw new Exception("Unable to initialize AudioTrack for DSD stream");
                        }

                        currentAudioTrack = track;
                        activeOutputDriverKind = "audiotrack";
                        nativeActiveDriver = useDoP ? "DoP AudioTrack (Bit-Perfect)" : "DSD-to-PCM 64-Bit";
                        try {
                            if (trackPrefDev != null && Build.VERSION.SDK_INT >= 23) {
                                track.setPreferredDevice(trackPrefDev);
                            }
                        } catch (Exception ignored) {}
                        track.setVolume(useDoP ? 1.0f : getEffectivePlaybackVolume());
                        track.play();

                        nativeSampleRate = openedRate;
                        nativePcmBits = trackPcmEncoding == 21 ? 24 : (trackPcmEncoding == 22 || trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT ? 32 : 16);
                        if (useDoP) {
                            nativePipeline64Active = false;
                            nativeSelectedFormatLabel = "DoP (Bit-Perfect)";
                            nativePcmEncodingLabel = "DoP 24-Bit · " + formatRateTag(openedRate) + " (0x05/0xFA)";
                            nativeUsedFormatLabel = "24 bit · " + formatRateTag(openedRate) + " (DoP 0x05/0xFA)";
                            nativeOutputFormatLabel = "DoP 24-Bit · " + formatRateTag(openedRate) + " (0x05/0xFA)";
                            nativeDsdFormatLabel = dsdMultLabel + " · DoP 24-Bit / " + formatRateTag(openedRate) + " (0x05/0xFA)";
                        } else {
                            nativePipeline64Active = !"disabled".equals(dspPipeline64Mode);
                            nativeSelectedFormatLabel = "DSD-to-PCM (+6 dB)";
                            nativePcmEncodingLabel = "DSD-to-PCM 64-Bit (+6 dB)";
                            nativeUsedFormatLabel = "64 bit DSP · " + formatRateTag(openedRate) + " (+6 dB)";
                            nativeOutputFormatLabel = formatBitsLabelFromAndroidEnc(trackPcmEncoding, isQ8_24Mode)
                                    + " · " + formatRateTag(openedRate) + " (DSD-to-PCM +6 dB)";
                            nativeDsdFormatLabel = dsdMultLabel + " · DSD-to-PCM 64-Bit (+6 dB)";
                        }

                        try {
                            if (displayDev != null && Build.VERSION.SDK_INT >= 23) {
                                CharSequence pname = displayDev.getProductName();
                                nativeActiveDeviceName = pname != null && pname.length() > 0 ? pname.toString() : mapDeviceType(displayDev.getType());
                                nativeActiveDeviceType = mapDeviceType(displayDev.getType());
                            } else {
                                nativeActiveDeviceName = nativeActiveDriver;
                                nativeActiveDeviceType = "Hi-Res DSD";
                            }
                        } catch (Exception ignored) {}

                        dsdAccumCursor = (double) logicalByteCursor;
                        trackReady = true;
                    }

                    if (track != null && track.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) {
                        try { track.play(); } catch (Exception ignored) {}
                    }

                    double seekTarget = pendingSeekSec;
                    if (seekTarget >= 0) {
                        pendingSeekSec = -1.0;
                        long targetByte = (long) Math.floor((seekTarget * dsdRateHz) / 8.0);
                        targetByte = Math.max(0L, Math.min(totalLogicalBytesPerCh - 2L, (targetByte / 2L) * 2L));
                        logicalByteCursor = targetByte;
                        dsdAccumCursor = (double) targetByte;
                        lpL1 = 0.0; lpL2 = 0.0; lpR1 = 0.0; lpR2 = 0.0;
                        if (track != null) {
                            try { track.flush(); } catch (Exception ignored) {}
                        }
                        resetAllDspFilters();
                        nativeCurrentTimeSec = seekTarget;
                    }

                    long remainingBytes = totalLogicalBytesPerCh - logicalByteCursor;
                    int spanBytes = (int) Math.min((long) CHUNK_BYTES_PER_CH, remainingBytes);
                    if (spanBytes < 2) break;
                    spanBytes = (spanBytes / 2) * 2;

                    if (isDsf) {
                        int blk = Math.max(1, blockSizePerChannel);
                        int chStride = blk * channels;
                        int filled = 0;
                        while (filled < spanBytes) {
                            long absLogical = logicalByteCursor + filled;
                            long blockIdx = absLogical / blk;
                            int inBlk = (int) (absLogical - blockIdx * blk);
                            int piece = Math.min(spanBytes - filled, blk - inBlk);
                            long baseBlockOffset = dataOffset + blockIdx * chStride;
                            int r0 = src.readAt(baseBlockOffset + inBlk, dsfCh0, filled, piece);
                            if (r0 <= 0) break;
                            if (channels > 1) {
                                src.readAt(baseBlockOffset + blk + inBlk, dsfCh1, filled, r0);
                            } else {
                                System.arraycopy(dsfCh0, filled, dsfCh1, filled, r0);
                            }
                            filled += r0;
                        }
                        spanBytes = (filled / 2) * 2;
                    } else {
                        int totalRead = src.readAt(dataOffset + logicalByteCursor * channels, dffBlock, 0, spanBytes * channels);
                        if (totalRead <= 0) break;
                        spanBytes = ((totalRead / Math.max(1, channels)) / 2) * 2;
                        for (int i = 0; i < spanBytes; i++) {
                            if (channels > 1) {
                                dsfCh0[i] = dffBlock[i * 2];
                                dsfCh1[i] = dffBlock[i * 2 + 1];
                            } else {
                                dsfCh0[i] = dffBlock[i];
                                dsfCh1[i] = dffBlock[i];
                            }
                        }
                    }

                    if (spanBytes < 2) break;

                    int written = 0;
                    if (useDoP) {
                        // DoP (Bit-Perfect): 2 DSD bytes per channel -> 1 24-bit frame prefixed with alternating 0x05 / 0xFA marker
                        int dopFrames = spanBytes / 2;
                        int totalNeededBytes = dopFrames * channels * 4 + 32;
                        if (dopOutBytes.length < totalNeededBytes) dopOutBytes = new byte[totalNeededBytes];
                        if (dopOutFloats.length < dopFrames * channels) dopOutFloats = new float[dopFrames * channels];

                        int bytePos = 0;
                        int floatPos = 0;
                        for (int f = 0; f < dopFrames; f++) {
                            int bIdx = f * 2;
                            int marker = (dopMarkerToggle == 0) ? 0x05 : 0xFA;
                            dopMarkerToggle ^= 1;

                            for (int c = 0; c < channels; c++) {
                                byte[] chSrc = (c == 0) ? dsfCh0 : dsfCh1;
                                int raw0 = chSrc[bIdx] & 0xFF;
                                int raw1 = chSrc[bIdx + 1] & 0xFF;
                                int hi = isDsf ? DSD_BIT_REV[raw0] : raw0;
                                int lo = isDsf ? DSD_BIT_REV[raw1] : raw1;

                                if (trackPcmEncoding == 21) {
                                    dopOutBytes[bytePos++] = (byte) lo;
                                    dopOutBytes[bytePos++] = (byte) hi;
                                    dopOutBytes[bytePos++] = (byte) marker;
                                } else if (trackPcmEncoding == 22) {
                                    dopOutBytes[bytePos++] = 0;
                                    dopOutBytes[bytePos++] = (byte) lo;
                                    dopOutBytes[bytePos++] = (byte) hi;
                                    dopOutBytes[bytePos++] = (byte) marker;
                                } else if (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                                    int word24 = (marker << 16) | (hi << 8) | lo;
                                    int s32 = (word24 << 8);
                                    dopOutFloats[floatPos++] = (float) (s32 / 2147483648.0);
                                } else {
                                    dopOutBytes[bytePos++] = (byte) lo;
                                    dopOutBytes[bytePos++] = (byte) hi;
                                }
                            }
                        }

                        if (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT && Build.VERSION.SDK_INT >= 21) {
                            written = track.write(dopOutFloats, 0, floatPos, AudioTrack.WRITE_BLOCKING);
                        } else {
                            written = track.write(dopOutBytes, 0, bytePos);
                        }
                        meterLeftRms = 0.25f;
                        meterRightRms = 0.25f;
                        meterLeftPeak = 0.35f;
                        meterRightPeak = 0.35f;
                        meterSubEnergy = 0.1f;
                    } else {
                        // DSD-to-PCM: 64-bit IEEE 754 +6 dB conversion -> full 64-bit DSP pipeline
                        double dsdBytesPerPcmSample = Math.max(1.0, (double) dsdRateHz / (double) Math.max(44100, openedRate * 8));
                        int estOutFrames = (int) Math.ceil((double) spanBytes / dsdBytesPerPcmSample) + 8;
                        if (pcmDoubleBuf.length < estOutFrames * 2) pcmDoubleBuf = new double[estOutFrames * 2];

                        double lpCutoff = Math.min(openedRate * 0.42, 32000.0);
                        double alpha = 1.0 - Math.exp((-2.0 * Math.PI * lpCutoff) / Math.max(44100.0, (double) openedRate));

                        int outFrames = 0;
                        double localCursor = 0.0;
                        while ((int) Math.floor(localCursor) < spanBytes && outFrames < estOutFrames) {
                            int startB = (int) Math.floor(localCursor);
                            double nextC = localCursor + dsdBytesPerPcmSample;
                            int endB = Math.min(spanBytes, Math.max(startB + 1, (int) Math.floor(nextC)));
                            double accL = 0.0;
                            double accR = 0.0;
                            int cnt = 0;
                            for (int bi = startB; bi < endB; bi++) {
                                accL += DSD_BYTE_SUM_LUT[dsfCh0[bi] & 0xFF];
                                accR += channels > 1 ? DSD_BYTE_SUM_LUT[dsfCh1[bi] & 0xFF] : DSD_BYTE_SUM_LUT[dsfCh0[bi] & 0xFF];
                                cnt += 8;
                            }
                            double rawL = cnt > 0 ? (accL / cnt) * gainPlus6Db : 0.0;
                            double rawR = cnt > 0 ? (accR / cnt) * gainPlus6Db : 0.0;

                            lpL1 += alpha * (rawL - lpL1);
                            lpL2 += alpha * (lpL1 - lpL2);
                            lpR1 += alpha * (rawR - lpR1);
                            lpR2 += alpha * (lpR1 - lpR2);

                            pcmDoubleBuf[outFrames * 2] = Math.max(-0.999, Math.min(0.999, lpL2));
                            pcmDoubleBuf[outFrames * 2 + 1] = Math.max(-0.999, Math.min(0.999, lpR2));
                            outFrames++;
                            localCursor = nextC;
                        }

                        if (outFrames > 0) {
                            processStereoDoubleDsp(pcmDoubleBuf, outFrames, channels, openedRate);
                            int needB = outFrames * channels * 4 + 64;
                            if (pcmOutBytes.length < needB) pcmOutBytes = new byte[needB];
                            if (pcmOutFloats.length < outFrames * channels) pcmOutFloats = new float[outFrames * channels];
                            int encSize = encodeStereoDoubleToTarget(
                                    pcmDoubleBuf,
                                    outFrames,
                                    channels,
                                    trackPcmEncoding,
                                    isQ8_24Mode,
                                    1.0,
                                    pcmOutBytes,
                                    trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT ? pcmOutFloats : null
                            );
                            if (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT && Build.VERSION.SDK_INT >= 21) {
                                written = track.write(pcmOutFloats, 0, outFrames * channels, AudioTrack.WRITE_BLOCKING);
                            } else {
                                written = track.write(pcmOutBytes, 0, encSize);
                            }
                        }
                    }

                    if (written < 0) {
                        if (!audioFramesOutput) {
                            throw new Exception("DSD AudioTrack initial write failed: " + written);
                        }
                        break;
                    }
                    if (!audioFramesOutput && written > 0) {
                        audioFramesOutput = true;
                        startedOk[0] = true;
                        startupLatch.countDown();
                    }

                    logicalByteCursor += spanBytes;
                    nativeCurrentTimeSec = (double) (logicalByteCursor * 8L) / (double) Math.max(1, dsdRateHz);
                }

                if (!stopRequested && mySession == playbackSessionSeq && logicalByteCursor >= totalLogicalBytesPerCh) {
                    nativeEnded = true;
                }
            } catch (Throwable dsdEx) {
                if (mySession == playbackSessionSeq && !audioFramesOutput) {
                    nativeActive = false;
                    nativePlaying = false;
                }
            } finally {
                startupLatch.countDown();
                if (mySession == playbackSessionSeq) {
                    currentAudioTrack = null;
                }
                if (track != null) {
                    try { track.stop(); track.release(); } catch (Exception ignored) {}
                }
                if (mySession == playbackSessionSeq) {
                    nativePlaying = false;
                    nativeDsdActive = false;
                    nativeDsdDopLocked = false;
                    if (stopRequested || !audioFramesOutput) {
                        nativeActive = false;
                    }
                    resetMeters();
                }
            }
        }

        @JavascriptInterface
        public boolean nativeLoadAndPlay(String filePath, boolean preferUsb, boolean preferBluetooth, boolean bypassMixer) {
            return nativeLoadAndPlayWithUri(filePath, "", preferUsb, preferBluetooth, bypassMixer);
        }

        @JavascriptInterface
        public boolean nativeLoadAndPlayWithUri(
                String filePath,
                String contentUri,
                boolean preferUsb,
                boolean preferBluetooth,
                boolean bypassMixer
        ) {
            boolean hasPath = filePath != null && !filePath.isEmpty();
            boolean hasUri = contentUri != null && !contentUri.isEmpty();
            if ((!hasPath && !hasUri) || !isStorageGranted()) return false;

            stopNativePlayback();
            resetAllDspFilters();

            final long mySession = ++playbackSessionSeq;
            stopRequested = false;
            trackReconfigureRequested = false;
            nativePaused = false;
            nativeEnded = false;
            usingFallbackMediaPlayer = false;
            pendingSeekSec = -1.0;
            nativeCurrentTimeSec = 0.0;
            nativeDirectBypassActive = bypassMixer;
            activeOutputDriverKind = dspOutputDriver != null ? dspOutputDriver : "audiotrack";
            nativeActive = true;
            nativePlaying = true;

            final CountDownLatch startupLatch = new CountDownLatch(1);
            final boolean[] startedOk = new boolean[]{false};

            requestNativeAudioFocus();

            Thread worker = new Thread(() -> {
                if (isDsdSource(filePath, contentUri)) {
                    playNativeDsdStream(mySession, filePath, contentUri, preferUsb, preferBluetooth, bypassMixer, startupLatch, startedOk);
                    return;
                }
                nativeDsdActive = false;
                nativeDsdDopLocked = false;
                nativeDsdFormatLabel = "";

                MediaExtractor extractor = null;
                MediaCodec codec = null;
                AudioTrack track = null;
                boolean playbackStarted = false;
                boolean audioFramesOutput = false;

                try {
                    extractor = new MediaExtractor();
                    if (!openExtractorDataSource(extractor, filePath, contentUri)) {
                        throw new Exception("Unable to open audio data source");
                    }

                    int trackIndex = -1;
                    MediaFormat format = null;
                    for (int i = 0; i < extractor.getTrackCount(); i++) {
                        MediaFormat mf = extractor.getTrackFormat(i);
                        String mime = mf.getString(MediaFormat.KEY_MIME);
                        if (mime != null && mime.startsWith("audio/")) {
                            trackIndex = i;
                            format = mf;
                            break;
                        }
                    }
                    if (trackIndex < 0 || format == null) {
                        throw new Exception("No audio track found in media");
                    }

                    extractor.selectTrack(trackIndex);
                    String mime = format.getString(MediaFormat.KEY_MIME);
                    if ("audio/raw".equalsIgnoreCase(mime)) {
                        try {
                            codec = MediaCodec.createDecoderByType(mime);
                        } catch (Exception rawEx) {
                            throw new Exception("Use MediaPlayer for raw container");
                        }
                    } else {
                        codec = MediaCodec.createDecoderByType(mime);
                    }

                    int sr = format.containsKey(MediaFormat.KEY_SAMPLE_RATE)
                            ? format.getInteger(MediaFormat.KEY_SAMPLE_RATE) : 48000;
                    int ch = format.containsKey(MediaFormat.KEY_CHANNEL_COUNT)
                            ? format.getInteger(MediaFormat.KEY_CHANNEL_COUNT) : 2;
                    long durUs = format.containsKey(MediaFormat.KEY_DURATION)
                            ? format.getLong(MediaFormat.KEY_DURATION) : 0L;
                    nativeDurationSec = durUs / 1_000_000.0;

                    // Configure MediaCodec with the stream's unmodified native format so vendor FLAC/MP3/AAC decoders never mismatch PCM layout
                    MediaFormat stdFmt = extractor.getTrackFormat(trackIndex);
                    codec.configure(stdFmt, null, null, 0);
                    codec.start();

                    int codecPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                    if (Build.VERSION.SDK_INT >= 24 && stdFmt.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                        codecPcmEncoding = stdFmt.getInteger(MediaFormat.KEY_PCM_ENCODING);
                    }
                    int trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                    boolean trackReady = false;
                    boolean isQ8_24Mode = false;
                    int activeOutSampleRate = sr > 0 ? sr : 48000;
                    AudioAttributes trackAttrs = new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build();
                    int trackChannelMask = AudioFormat.CHANNEL_OUT_STEREO;
                    AudioDeviceInfo trackPrefDev = null;
                    MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
                    boolean inputDone = false;
                    boolean outputDone = false;
                    byte[] tempBuf = new byte[65536];
                    double[] inDoubleBuf = new double[65536];
                    double[] extDoubleScratch = new double[65568];
                    double[] outDoubleBuf = new double[131072];
                    byte[] dspWorkBuf = new byte[524288];
                    float[] floatWriteBuf = new float[131072];
                    int idleOutputSpin = 0;

                    while (!stopRequested && mySession == playbackSessionSeq && !outputDone) {
                        if (nativePaused) {
                            if ("aaudio".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                try { nativeNdkPauseAAudio(); } catch (Throwable ignored) {}
                            } else if ("opensles".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                try { nativeNdkPauseOpenSl(); } catch (Throwable ignored) {}
                            } else if (track != null && track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) {
                                try { track.pause(); } catch (Exception ignored) {}
                            }
                            try { Thread.sleep(25); } catch (InterruptedException ignored) { break; }
                            continue;
                        }
                        if (trackReconfigureRequested && trackReady) {
                            trackReconfigureRequested = false;
                            if (NATIVE_CPP_LOADED) {
                                try { nativeNdkCloseAAudio(); } catch (Throwable ignored) {}
                                try { nativeNdkCloseOpenSl(); } catch (Throwable ignored) {}
                            }
                            if (track != null) {
                                try { track.pause(); track.flush(); track.stop(); track.release(); } catch (Exception ignored) {}
                                track = null;
                                currentAudioTrack = null;
                            }
                            trackReady = false;
                            java.util.Arrays.fill(resampPrev, 0.0);
                            resampPhase = 0.0;
                        }
                        if (trackReady) {
                            if ("aaudio".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                try { nativeNdkResumeAAudio(); } catch (Throwable ignored) {}
                            } else if ("opensles".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                try { nativeNdkResumeOpenSl(); } catch (Throwable ignored) {}
                            } else if (track != null && track.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) {
                                try { track.play(); } catch (Exception ignored) {}
                            }
                        }

                        double seekTarget = pendingSeekSec;
                        if (seekTarget >= 0) {
                            pendingSeekSec = -1.0;
                            extractor.seekTo((long) (seekTarget * 1_000_000.0), MediaExtractor.SEEK_TO_CLOSEST_SYNC);
                            codec.flush();
                            if ("aaudio".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                try { nativeNdkFlushAAudio(); } catch (Throwable ignored) {}
                            } else if ("opensles".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                try { nativeNdkFlushOpenSl(); } catch (Throwable ignored) {}
                            } else if (track != null) {
                                try { track.flush(); } catch (Exception ignored) {}
                            }
                            resetAllDspFilters();
                            inputDone = false;
                            nativeCurrentTimeSec = seekTarget;
                        }

                        if (!inputDone) {
                            int inIdx = codec.dequeueInputBuffer(8000);
                            if (inIdx >= 0) {
                                ByteBuffer inBuf = codec.getInputBuffer(inIdx);
                                if (inBuf != null) {
                                    int sampleSize = extractor.readSampleData(inBuf, 0);
                                    if (sampleSize < 0) {
                                        codec.queueInputBuffer(inIdx, 0, 0, 0L, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                                        inputDone = true;
                                    } else {
                                        long pts = extractor.getSampleTime();
                                        codec.queueInputBuffer(inIdx, 0, sampleSize, pts, 0);
                                        extractor.advance();
                                    }
                                }
                            }
                        }

                        int outIdx = codec.dequeueOutputBuffer(info, 8000);
                        if (outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                            MediaFormat outFmt = codec.getOutputFormat();
                            if (outFmt.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                                sr = outFmt.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                            }
                            if (outFmt.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                                ch = outFmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                            }
                            if (Build.VERSION.SDK_INT >= 24 && outFmt.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                                codecPcmEncoding = outFmt.getInteger(MediaFormat.KEY_PCM_ENCODING);
                            } else {
                                codecPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                            }
                            if (NATIVE_CPP_LOADED) {
                                try { nativeNdkCloseAAudio(); } catch (Throwable ignored) {}
                                try { nativeNdkCloseOpenSl(); } catch (Throwable ignored) {}
                            }
                            if (track != null) {
                                try { track.stop(); track.release(); } catch (Exception ignored) {}
                                track = null;
                                currentAudioTrack = null;
                            }
                            trackReady = false;
                            java.util.Arrays.fill(resampPrev, 0.0);
                            resampPhase = 0.0;
                        } else if (outIdx >= 0) {
                            idleOutputSpin = 0;
                            if (!trackReady) {
                                try {
                                    MediaFormat curFmt = codec.getOutputFormat();
                                    if (curFmt.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                                        sr = curFmt.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                                    }
                                    if (curFmt.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                                        ch = curFmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                                    }
                                    if (Build.VERSION.SDK_INT >= 24 && curFmt.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                                        codecPcmEncoding = curFmt.getInteger(MediaFormat.KEY_PCM_ENCODING);
                                    } else {
                                        codecPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                    }
                                } catch (Exception ignored) {}

                                int trackInRate = sr > 0 ? sr : 48000;
                                nativeChannels = Math.max(1, Math.min(2, ch));
                                trackChannelMask = nativeChannels == 1
                                        ? AudioFormat.CHANNEL_OUT_MONO
                                        : AudioFormat.CHANNEL_OUT_STEREO;

                                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                                trackPrefDev = selectPreferredAudioDevice(am, preferUsb, preferBluetooth);
                                AudioDeviceInfo displayDev = trackPrefDev != null ? trackPrefDev : detectActiveOutputDeviceForDisplay(am);
                                int[] btParams = getBtNegotiatedCodecParams();

                                // 1. Resolve Requested Sample Rate (Follow Track / Codec / Auto / Fixed)
                                String rateMode = dspSampleRateMode != null ? dspSampleRateMode : "follow";
                                int reqRate = trackInRate;
                                if ("codec".equals(rateMode)) {
                                    if (btParams[0] > 0) reqRate = btParams[0];
                                    else if (Build.VERSION.SDK_INT >= 23 && displayDev != null && displayDev.getSampleRates().length > 0) {
                                        int bestDevRate = trackInRate;
                                        for (int r : displayDev.getSampleRates()) {
                                            if (r <= 192000 && r > bestDevRate) bestDevRate = r;
                                        }
                                        reqRate = bestDevRate;
                                    }
                                } else if ("auto".equals(rateMode)) {
                                    if (btParams[0] > 0) {
                                        reqRate = Math.min(Math.max(trackInRate, btParams[0]), btParams[0]);
                                    } else if (Build.VERSION.SDK_INT >= 23 && displayDev != null && displayDev.getSampleRates().length > 0) {
                                        boolean supported = false;
                                        for (int r : displayDev.getSampleRates()) {
                                            if (r == trackInRate) { supported = true; break; }
                                        }
                                        reqRate = supported ? trackInRate : 48000;
                                    }
                                } else if ("fixed".equals(rateMode)) {
                                    reqRate = Math.max(44100, Math.min(768000, dspTargetSampleRate > 0 ? dspTargetSampleRate : trackInRate));
                                }
                                nativeSourceSampleRate = trackInRate;

                                // Build safe sample rate candidate chain so opening never crashes on device HAL limits
                                int[] rateCandidates;
                                if (reqRate > 384000) {
                                    rateCandidates = new int[]{reqRate, 384000, 192000, 96000, 48000, trackInRate};
                                } else if (reqRate > 192000) {
                                    rateCandidates = new int[]{reqRate, 192000, 96000, 48000, trackInRate};
                                } else if (reqRate != trackInRate) {
                                    rateCandidates = new int[]{reqRate, trackInRate, 96000, 48000};
                                } else {
                                    rateCandidates = new int[]{trackInRate, 48000};
                                }

                                // 2. Resolve Requested Sample Format (Codec / Auto / 16 / 24 / 32 / Float32 / 32 (8.24))
                                String fmtMode = dspSampleFormatMode != null ? dspSampleFormatMode : "auto";
                                isQ8_24Mode = "32_8_24".equals(fmtMode);
                                int resolvedBits = 24;
                                if ("codec".equals(fmtMode)) {
                                    if (btParams[1] > 0) resolvedBits = btParams[1];
                                    else resolvedBits = 24;
                                } else if ("16".equals(fmtMode)) {
                                    resolvedBits = 16;
                                } else if ("24".equals(fmtMode)) {
                                    resolvedBits = 24;
                                } else if ("32".equals(fmtMode)) {
                                    resolvedBits = 32;
                                } else if ("float32".equals(fmtMode)) {
                                    resolvedBits = 32;
                                } else if ("32_8_24".equals(fmtMode)) {
                                    resolvedBits = 32;
                                } else {
                                    resolvedBits = dspTargetBits == 16 ? 16 : (dspTargetBits == 32 ? 32 : 24);
                                }

                                int[] candidateEncodings;
                                if ("float32".equals(fmtMode)) {
                                    candidateEncodings = Build.VERSION.SDK_INT >= 31
                                            ? new int[]{AudioFormat.ENCODING_PCM_FLOAT, 22, 21, AudioFormat.ENCODING_PCM_16BIT}
                                            : (Build.VERSION.SDK_INT >= 21
                                                ? new int[]{AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT}
                                                : new int[]{AudioFormat.ENCODING_PCM_16BIT});
                                } else if ("32_8_24".equals(fmtMode) || resolvedBits == 32) {
                                    if (Build.VERSION.SDK_INT >= 31) {
                                        candidateEncodings = "32_8_24".equals(fmtMode)
                                                ? new int[]{22, 21, AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT}
                                                : new int[]{22, AudioFormat.ENCODING_PCM_FLOAT, 21, AudioFormat.ENCODING_PCM_16BIT};
                                    } else if (Build.VERSION.SDK_INT >= 21) {
                                        candidateEncodings = new int[]{AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT};
                                    } else {
                                        candidateEncodings = new int[]{AudioFormat.ENCODING_PCM_16BIT};
                                    }
                                } else if (resolvedBits == 24) {
                                    if (Build.VERSION.SDK_INT >= 31) {
                                        candidateEncodings = new int[]{21, AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT};
                                    } else if (Build.VERSION.SDK_INT >= 21) {
                                        candidateEncodings = new int[]{AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT};
                                    } else {
                                        candidateEncodings = new int[]{AudioFormat.ENCODING_PCM_16BIT};
                                    }
                                } else {
                                    candidateEncodings = new int[]{AudioFormat.ENCODING_PCM_16BIT};
                                }

                                // 3. Dispatch Selected Output Driver (AAudio / OpenSL ES / Hi-Res / AudioTrack)
                                String reqDriver = dspOutputDriver != null ? dspOutputDriver : "audiotrack";
                                boolean driverOpened = false;
                                int openedRate = trackInRate;

                                // 3A. Try AAudio C++ NDK Driver
                                if ("aaudio".equals(reqDriver) && NATIVE_CPP_LOADED && nativeNdkHasAAudio()) {
                                    int prefDevId = (trackPrefDev != null && Build.VERSION.SDK_INT >= 23) ? trackPrefDev.getId() : 0;
                                    int aaFmt = 1; // 1=I16, 2=FLOAT, 3=I24_PACKED, 4=I32
                                    if ("float32".equals(fmtMode)) aaFmt = 2;
                                    else if ("32_8_24".equals(fmtMode) || resolvedBits == 32) aaFmt = Build.VERSION.SDK_INT >= 31 ? 4 : 2;
                                    else if (resolvedBits == 24) aaFmt = Build.VERSION.SDK_INT >= 31 ? 3 : 2;
                                    int aaPerf = 10; // 10=AAUDIO_PERFORMANCE_MODE_NONE (Hi-Res Direct)

                                    for (int candSr : rateCandidates) {
                                        if (candSr <= 0) continue;
                                        if (nativeNdkOpenAAudio(candSr, nativeChannels, aaFmt, prefDevId, aaPerf)) {
                                            int realSr = nativeNdkGetAAudioSampleRate();
                                            int realFmt = nativeNdkGetAAudioFormat();
                                            openedRate = realSr > 0 ? realSr : candSr;
                                            if (realFmt == 2) trackPcmEncoding = AudioFormat.ENCODING_PCM_FLOAT;
                                            else if (realFmt == 3) trackPcmEncoding = 21;
                                            else if (realFmt == 4) trackPcmEncoding = 22;
                                            else trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;

                                            activeOutputDriverKind = "aaudio";
                                            nativeActiveDriver = "AAudio";
                                            driverOpened = true;
                                            break;
                                        }
                                    }
                                }

                                // 3B. Try OpenSL ES C++ NDK Driver
                                if (!driverOpened && "opensles".equals(reqDriver) && NATIVE_CPP_LOADED) {
                                    int slFmt = 1;
                                    if ("float32".equals(fmtMode)) slFmt = 2;
                                    else if ("32_8_24".equals(fmtMode) || resolvedBits == 32) slFmt = 4;
                                    else if (resolvedBits == 24) slFmt = 3;

                                    for (int candSr : rateCandidates) {
                                        if (candSr <= 0) continue;
                                        if (nativeNdkOpenOpenSl(candSr, nativeChannels, slFmt)) {
                                            int realSr = nativeNdkGetOpenSlSampleRate();
                                            int realFmt = nativeNdkGetOpenSlFormat();
                                            openedRate = realSr > 0 ? realSr : candSr;
                                            if (realFmt == 2) trackPcmEncoding = AudioFormat.ENCODING_PCM_FLOAT;
                                            else if (realFmt == 3) trackPcmEncoding = 21;
                                            else if (realFmt == 4) trackPcmEncoding = 22;
                                            else trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;

                                            try { nativeNdkSetOpenSlVolume(getEffectivePlaybackVolume()); } catch (Throwable ignored) {}
                                            activeOutputDriverKind = "opensles";
                                            nativeActiveDriver = "OpenSL ES";
                                            driverOpened = true;
                                            break;
                                        }
                                    }
                                }

                                // 3C. AudioTrack / Hi-Res Direct Driver (also serves as automatic safe fallback)
                                if (!driverOpened) {
                                    boolean wantHiRes = "hires".equals(reqDriver);
                                    track = null;
                                    trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                    outerLoop:
                                    for (int candSr : rateCandidates) {
                                        if (candSr <= 0) continue;
                                        for (int candEnc : candidateEncodings) {
                                            AudioTrack candTrack = createAudioTrackForEncoding(
                                                    trackAttrs, candSr, nativeChannels, trackChannelMask, candEnc, wantHiRes
                                            );
                                            if (candTrack != null) {
                                                track = candTrack;
                                                trackPcmEncoding = candEnc;
                                                openedRate = candSr;
                                                break outerLoop;
                                            }
                                        }
                                    }
                                    if (track == null) {
                                        throw new Exception("AudioTrack failed to initialize");
                                    }
                                    currentAudioTrack = track;
                                    activeOutputDriverKind = wantHiRes ? "hires" : "audiotrack";
                                    nativeActiveDriver = wantHiRes ? "Hi-Res Direct" : "AudioTrack";
                                    try {
                                        if (trackPrefDev != null && Build.VERSION.SDK_INT >= 23) {
                                            track.setPreferredDevice(trackPrefDev);
                                        }
                                    } catch (Exception ignored) {}
                                    track.setVolume(getEffectivePlaybackVolume());
                                    track.play();
                                    driverOpened = true;
                                }

                                activeOutSampleRate = openedRate;
                                nativeSampleRate = openedRate;
                                if (trackPcmEncoding == 21) {
                                    nativePcmBits = 24;
                                    nativePcmEncodingLabel = "PCM 24-Bit";
                                } else if (trackPcmEncoding == 22) {
                                    nativePcmBits = 32;
                                    nativePcmEncodingLabel = isQ8_24Mode ? "PCM 32 (8.24) Bit" : "PCM 32-Bit";
                                } else if (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                                    nativePcmBits = 32;
                                    nativePcmEncodingLabel = "PCM 32-Bit Float";
                                } else {
                                    nativePcmBits = 16;
                                    nativePcmEncodingLabel = "PCM 16-Bit";
                                }

                                nativeSelectedFormatLabel = formatSelectedModeLabel(fmtMode);
                                int usedBitsDisplay = resolvedBits;
                                nativeUsedFormatLabel = usedBitsDisplay + " bit · " + formatRateTag(reqRate);
                                nativeOutputFormatLabel = formatBitsLabelFromAndroidEnc(trackPcmEncoding, isQ8_24Mode)
                                        + " · " + formatRateTag(openedRate);

                                try {
                                    if (displayDev != null && Build.VERSION.SDK_INT >= 23) {
                                        CharSequence pname = displayDev.getProductName();
                                        nativeActiveDeviceName = pname != null && pname.length() > 0
                                                ? pname.toString() : mapDeviceType(displayDev.getType());
                                        nativeActiveDeviceType = mapDeviceType(displayDev.getType());
                                    } else {
                                        nativeActiveDeviceName = nativeActiveDriver + " " + nativeOutputFormatLabel;
                                        nativeActiveDeviceType = nativeActiveDriver;
                                    }
                                } catch (Exception ignored) {}

                                trackReady = true;
                                playbackStarted = true;
                            }

                            ByteBuffer outBuf = codec.getOutputBuffer(outIdx);
                            if (outBuf != null && info.size > 0) {
                                outBuf.position(info.offset);
                                outBuf.limit(info.offset + info.size);
                                if (tempBuf.length < info.size) {
                                    tempBuf = new byte[info.size];
                                }
                                outBuf.get(tempBuf, 0, info.size);

                                int codecBps = (codecPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT || codecPcmEncoding == 22) ? 4 : (codecPcmEncoding == 21 ? 3 : 2);
                                int approxInFrames = (info.size / Math.max(1, ch * codecBps)) + 16;
                                if (inDoubleBuf.length < approxInFrames * 2) {
                                    inDoubleBuf = new double[approxInFrames * 2];
                                }
                                if (extDoubleScratch.length < (approxInFrames + RESAMP_HIST_FRAMES + 4) * 2) {
                                    extDoubleScratch = new double[(approxInFrames + RESAMP_HIST_FRAMES + 4) * 2];
                                }

                                int inFrames = decodeBytesToStereoDouble(tempBuf, info.size, codecPcmEncoding, ch, inDoubleBuf);
                                int trackInRate = sr > 0 ? sr : 48000;
                                double rateScale = (activeOutSampleRate > 0 && trackInRate > 0)
                                        ? ((double) activeOutSampleRate / (double) trackInRate)
                                        : 1.0;
                                int maxOutFrames = (int) Math.ceil(inFrames * Math.max(1.0, rateScale)) + 64;
                                if (outDoubleBuf.length < maxOutFrames * 2) {
                                    outDoubleBuf = new double[maxOutFrames * 2];
                                }

                                int outFrames = resampleStereoDouble(
                                        inDoubleBuf, inFrames, trackInRate, activeOutSampleRate, extDoubleScratch, outDoubleBuf
                                );

                                if (outFrames > 0) {
                                    processStereoDoubleDsp(outDoubleBuf, outFrames, nativeChannels, activeOutSampleRate);

                                    int neededWorkBytes = outFrames * nativeChannels * 4 + 64;
                                    if (dspWorkBuf.length < neededWorkBytes) {
                                        dspWorkBuf = new byte[neededWorkBytes];
                                    }
                                    int floatNeeded = outFrames * nativeChannels;
                                    if (floatWriteBuf.length < floatNeeded) {
                                        floatWriteBuf = new float[floatNeeded];
                                    }

                                    double softVol = "aaudio".equals(activeOutputDriverKind) ? nativeVolume : 1.0;
                                    int workSize = encodeStereoDoubleToTarget(
                                            outDoubleBuf,
                                            outFrames,
                                            nativeChannels,
                                            trackPcmEncoding,
                                            isQ8_24Mode,
                                            softVol,
                                            dspWorkBuf,
                                            trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT ? floatWriteBuf : null
                                    );

                                    int written = -1;
                                    if ("aaudio".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                        written = nativeNdkWriteAAudio(dspWorkBuf, 0, outFrames);
                                        if (written < 0 && !audioFramesOutput) {
                                            // Automatic safe fallback to AudioTrack if AAudio write fails
                                            try { nativeNdkCloseAAudio(); } catch (Throwable ignored) {}
                                            AudioTrack fbTrack = createAudioTrackForEncoding(
                                                    trackAttrs, activeOutSampleRate, nativeChannels, trackChannelMask, AudioFormat.ENCODING_PCM_16BIT, false
                                            );
                                            if (fbTrack != null) {
                                                track = fbTrack;
                                                currentAudioTrack = track;
                                                activeOutputDriverKind = "audiotrack";
                                                nativeActiveDriver = "AudioTrack (Fallback)";
                                                trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                                nativePcmBits = 16;
                                                nativePcmEncodingLabel = "PCM 16-Bit";
                                                nativeOutputFormatLabel = "16 bit · " + formatRateTag(activeOutSampleRate);
                                                try {
                                                    if (trackPrefDev != null && Build.VERSION.SDK_INT >= 23) track.setPreferredDevice(trackPrefDev);
                                                } catch (Exception ignored) {}
                                                track.setVolume(getEffectivePlaybackVolume());
                                                track.play();
                                                workSize = encodeStereoDoubleToTarget(outDoubleBuf, outFrames, nativeChannels, trackPcmEncoding, false, 1.0, dspWorkBuf, null);
                                                written = track.write(dspWorkBuf, 0, workSize);
                                            }
                                        }
                                    } else if ("opensles".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                                        written = nativeNdkWriteOpenSl(dspWorkBuf, workSize);
                                        if (written < 0 && !audioFramesOutput) {
                                            try { nativeNdkCloseOpenSl(); } catch (Throwable ignored) {}
                                            AudioTrack fbTrack = createAudioTrackForEncoding(
                                                    trackAttrs, activeOutSampleRate, nativeChannels, trackChannelMask, AudioFormat.ENCODING_PCM_16BIT, false
                                            );
                                            if (fbTrack != null) {
                                                track = fbTrack;
                                                currentAudioTrack = track;
                                                activeOutputDriverKind = "audiotrack";
                                                nativeActiveDriver = "AudioTrack (Fallback)";
                                                trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                                nativePcmBits = 16;
                                                nativePcmEncodingLabel = "PCM 16-Bit";
                                                nativeOutputFormatLabel = "16 bit · " + formatRateTag(activeOutSampleRate);
                                                try {
                                                    if (trackPrefDev != null && Build.VERSION.SDK_INT >= 23) track.setPreferredDevice(trackPrefDev);
                                                } catch (Exception ignored) {}
                                                track.setVolume(getEffectivePlaybackVolume());
                                                track.play();
                                                workSize = encodeStereoDoubleToTarget(outDoubleBuf, outFrames, nativeChannels, trackPcmEncoding, false, 1.0, dspWorkBuf, null);
                                                written = track.write(dspWorkBuf, 0, workSize);
                                            }
                                        }
                                    } else if (track != null) {
                                        if (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT && Build.VERSION.SDK_INT >= 21) {
                                            written = track.write(floatWriteBuf, 0, floatNeeded, AudioTrack.WRITE_BLOCKING);
                                        } else {
                                            written = track.write(dspWorkBuf, 0, workSize);
                                        }
                                        if (written < 0 && !audioFramesOutput && trackPcmEncoding != AudioFormat.ENCODING_PCM_16BIT) {
                                            try { track.stop(); track.release(); } catch (Exception ignored) {}
                                            AudioTrack retryTrack = createAudioTrackForEncoding(
                                                    trackAttrs, activeOutSampleRate, nativeChannels, trackChannelMask, AudioFormat.ENCODING_PCM_16BIT, false
                                            );
                                            if (retryTrack != null) {
                                                track = retryTrack;
                                                trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                                nativePcmBits = 16;
                                                nativePcmEncodingLabel = "PCM 16-Bit";
                                                nativeOutputFormatLabel = "16 bit · " + formatRateTag(activeOutSampleRate);
                                                currentAudioTrack = track;
                                                try {
                                                    if (trackPrefDev != null && Build.VERSION.SDK_INT >= 23) {
                                                        track.setPreferredDevice(trackPrefDev);
                                                    }
                                                } catch (Exception ignored) {}
                                                track.setVolume(getEffectivePlaybackVolume());
                                                track.play();
                                                workSize = encodeStereoDoubleToTarget(outDoubleBuf, outFrames, nativeChannels, trackPcmEncoding, false, 1.0, dspWorkBuf, null);
                                                written = track.write(dspWorkBuf, 0, workSize);
                                            }
                                        }
                                    }

                                    if (written < 0) {
                                        codec.releaseOutputBuffer(outIdx, false);
                                        if (!audioFramesOutput) {
                                            throw new Exception("Output sink initial write failed: " + written);
                                        }
                                        break;
                                    }
                                    if (!audioFramesOutput && written > 0) {
                                        audioFramesOutput = true;
                                        startedOk[0] = true;
                                        startupLatch.countDown();
                                    }
                                }
                                nativeCurrentTimeSec = info.presentationTimeUs / 1_000_000.0;
                            }

                            codec.releaseOutputBuffer(outIdx, false);
                            if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                                outputDone = true;
                                nativeEnded = true;
                            }
                        } else if (!audioFramesOutput) {
                            idleOutputSpin++;
                            if (idleOutputSpin > 140) {
                                throw new Exception("MediaCodec output stalled before audio started");
                            }
                        }
                    }
                } catch (Throwable primaryEx) {
                    // Clean up primary decoder before trying Android MediaPlayer fallback
                    if (NATIVE_CPP_LOADED) {
                        try { nativeNdkCloseAAudio(); } catch (Throwable ignored) {}
                        try { nativeNdkCloseOpenSl(); } catch (Throwable ignored) {}
                    }
                    if (track != null) {
                        try { track.stop(); track.release(); } catch (Exception ignored) {}
                        track = null;
                        currentAudioTrack = null;
                    }
                    if (codec != null) {
                        try { codec.stop(); codec.release(); } catch (Exception ignored) {}
                        codec = null;
                    }
                    if (extractor != null) {
                        try { extractor.release(); } catch (Exception ignored) {}
                        extractor = null;
                    }

                    if (!stopRequested && mySession == playbackSessionSeq && !audioFramesOutput) {
                        try {
                            MediaPlayer mp = new MediaPlayer();
                            mp.setAudioAttributes(new AudioAttributes.Builder()
                                    .setUsage(AudioAttributes.USAGE_MEDIA)
                                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                    .build());

                            if (!openMediaPlayerDataSource(mp, filePath, contentUri)) {
                                mp.release();
                                throw new Exception("MediaPlayer source unavailable");
                            }

                            mp.prepare();
                            fallbackMediaPlayer = mp;
                            usingFallbackMediaPlayer = true;
                            nativeDurationSec = Math.max(0.0, mp.getDuration() / 1000.0);
                            nativeSampleRate = 48000;
                            nativeChannels = 2;
                            nativePcmBits = dspTargetBits;
                            nativePcmEncodingLabel = dspTargetBits == 32 ? "PCM 32-Bit" : (dspTargetBits == 24 ? "PCM 24-Bit" : "PCM 16-Bit");
                            nativeActiveDeviceName = "Android MediaPlayer (Otomatik)";
                            nativeActiveDeviceType = "Donanım Çözücü";

                            if (Build.VERSION.SDK_INT >= 28) {
                                try {
                                    AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                                    AudioDeviceInfo prefDev = selectPreferredAudioDevice(am, preferUsb, preferBluetooth);
                                    AudioDeviceInfo displayDev = prefDev != null ? prefDev : detectActiveOutputDeviceForDisplay(am);
                                    if (prefDev != null) {
                                        mp.setPreferredDevice(prefDev);
                                    }
                                    if (displayDev != null) {
                                        CharSequence pname = displayDev.getProductName();
                                        if (pname != null && pname.length() > 0) {
                                            nativeActiveDeviceName = pname.toString();
                                        }
                                        nativeActiveDeviceType = mapDeviceType(displayDev.getType());
                                    }
                                } catch (Exception ignored) {}
                            }

                            try {
                                int sess = mp.getAudioSessionId();
                                fallbackBassBoost = new BassBoost(0, sess);
                                fallbackEqualizer = new Equalizer(0, sess);
                                syncFallbackAudioEffects();
                            } catch (Exception ignored) {}

                            mp.setVolume(getEffectivePlaybackVolume(), getEffectivePlaybackVolume());
                            mp.setOnCompletionListener(p -> {
                                if (mySession == playbackSessionSeq) {
                                    nativeEnded = true;
                                    nativePlaying = false;
                                }
                            });
                            mp.setOnErrorListener((p, what, extra) -> {
                                if (mySession == playbackSessionSeq) {
                                    nativePlaying = false;
                                    nativeActive = false;
                                }
                                return true;
                            });
                            mp.start();
                            playbackStarted = true;
                            audioFramesOutput = true;
                            startedOk[0] = true;
                            startupLatch.countDown();
                            return;
                        } catch (Throwable fallbackEx) {
                            releaseFallbackMediaPlayer();
                        }
                    }
                } finally {
                    startupLatch.countDown();
                    if (!usingFallbackMediaPlayer) {
                        if (mySession == playbackSessionSeq) {
                            currentAudioTrack = null;
                        }
                        if (track != null) {
                            try { track.stop(); track.release(); } catch (Exception ignored) {}
                        }
                        if (codec != null) {
                            try { codec.stop(); codec.release(); } catch (Exception ignored) {}
                        }
                        if (extractor != null) {
                            try { extractor.release(); } catch (Exception ignored) {}
                        }
                        if (mySession == playbackSessionSeq) {
                            nativePlaying = false;
                            if (stopRequested || !audioFramesOutput) {
                                nativeActive = false;
                            }
                            resetMeters();
                        }
                    }
                }
            }, "AuraSub-DirectAudioTrack");

            synchronized (playerLock) {
                playbackThread = worker;
            }
            worker.start();

            try {
                startupLatch.await(2500, TimeUnit.MILLISECONDS);
            } catch (InterruptedException ignored) {}

            if (!startedOk[0]) {
                stopNativePlayback();
                return false;
            }
            return true;
        }

        private boolean dspDirectBypassActiveOrNot(boolean preferUsb) {
            return nativeDirectBypassActive || preferUsb;
        }

        @JavascriptInterface
        public void nativePause() {
            nativePaused = true;
            nativePlaying = false;
            if ("aaudio".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                try { nativeNdkPauseAAudio(); } catch (Throwable ignored) {}
            } else if ("opensles".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                try { nativeNdkPauseOpenSl(); } catch (Throwable ignored) {}
            }
            MediaPlayer mp = fallbackMediaPlayer;
            if (usingFallbackMediaPlayer && mp != null) {
                try {
                    if (mp.isPlaying()) mp.pause();
                } catch (Exception ignored) {}
            }
        }

        @JavascriptInterface
        public void nativeResume() {
            nativePaused = false;
            nativePlaying = true;
            if ("aaudio".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                try { nativeNdkResumeAAudio(); } catch (Throwable ignored) {}
            } else if ("opensles".equals(activeOutputDriverKind) && NATIVE_CPP_LOADED) {
                try { nativeNdkResumeOpenSl(); } catch (Throwable ignored) {}
            }
            MediaPlayer mp = fallbackMediaPlayer;
            if (usingFallbackMediaPlayer && mp != null) {
                try {
                    mp.start();
                } catch (Exception ignored) {}
            }
        }

        @JavascriptInterface
        public void nativeSeek(double seconds) {
            pendingSeekSec = Math.max(0.0, seconds);
            MediaPlayer mp = fallbackMediaPlayer;
            if (usingFallbackMediaPlayer && mp != null) {
                try {
                    mp.seekTo((int) Math.round(pendingSeekSec * 1000.0));
                    nativeCurrentTimeSec = pendingSeekSec;
                    pendingSeekSec = -1.0;
                } catch (Exception ignored) {}
            }
        }

        @JavascriptInterface
        public void nativeStop() {
            stopNativePlayback();
        }

        @JavascriptInterface
        public void nativeSetVolume(float vol) {
            nativeVolume = Math.max(0f, Math.min(1f, vol));
            applyEffectiveOutputVolumeNow();
        }

        @JavascriptInterface
        public void nativeSetDspConfig(String configJson) {
            if (configJson == null || configJson.isEmpty()) return;
            try {
                JSONObject cfg = new JSONObject(configJson);
                dspSubEnabled = cfg.optBoolean("subEnabled", false);
                dspSubGainDb = cfg.optDouble("subGainDb", 8.0);
                dspCutoffHz = cfg.optDouble("cutoffHz", 80.0);
                dspResonanceQ = cfg.optDouble("resonanceQ", 1.1);
                dspPhaseInvert = cfg.optBoolean("phaseInvert", false);
                dspDynamicBassEnabled = cfg.optBoolean("dynamicBassEnabled", false);
                dspDynamicBassLevel = cfg.optDouble("dynamicBassLevel", 6.0);
                dspDynamicBassPunch = cfg.optDouble("dynamicBassPunch", 65.0);
                dspDynamicThresholdDb = cfg.optDouble("dynamicThresholdDb", -18.0);
                dspPreAmpDb = cfg.optDouble("preAmpDb", 0.0);
                dspLimiterEnabled = cfg.optBoolean("limiterEnabled", true);

                int reqBits = cfg.optInt("targetBitDepth", dspTargetBits);
                if ((reqBits == 16 || reqBits == 24 || reqBits == 32) && reqBits != dspTargetBits) {
                    dspTargetBits = reqBits;
                    trackReconfigureRequested = true;
                }

                String reqDriver = cfg.optString("outputDriver", dspOutputDriver);
                if (reqDriver != null && !reqDriver.isEmpty() && !reqDriver.equals(dspOutputDriver)) {
                    dspOutputDriver = reqDriver;
                    trackReconfigureRequested = true;
                }

                String reqFmtMode = cfg.optString("sampleFormatMode", dspSampleFormatMode);
                if (reqFmtMode != null && !reqFmtMode.isEmpty() && !reqFmtMode.equals(dspSampleFormatMode)) {
                    dspSampleFormatMode = reqFmtMode;
                    trackReconfigureRequested = true;
                }

                String reqRateMode = cfg.optString("sampleRateMode", dspSampleRateMode);
                if (reqRateMode != null && !reqRateMode.isEmpty() && !reqRateMode.equals(dspSampleRateMode)) {
                    dspSampleRateMode = reqRateMode;
                    trackReconfigureRequested = true;
                }

                int reqSr = cfg.optInt("targetSampleRate", dspTargetSampleRate);
                if (reqSr > 0 && reqSr != dspTargetSampleRate) {
                    dspTargetSampleRate = reqSr;
                    if ("fixed".equals(dspSampleRateMode)) {
                        trackReconfigureRequested = true;
                    }
                }

                String reqP64 = cfg.optString("pipeline64Bit", dspPipeline64Mode);
                if (reqP64 != null && !reqP64.isEmpty()) {
                    dspPipeline64Mode = reqP64;
                }

                String reqDsdMode = cfg.optString("dsdMode", dspDsdMode);
                if (reqDsdMode != null && !reqDsdMode.isEmpty() && !reqDsdMode.equals(dspDsdMode)) {
                    dspDsdMode = reqDsdMode;
                    if (nativeDsdActive) {
                        trackReconfigureRequested = true;
                    }
                }

                boolean nextDuckEnabled = cfg.optBoolean("audioDuckingEnabled", dspAudioDuckingEnabled);
                int duckPct = Math.max(10, Math.min(50, cfg.optInt("audioDuckingLevelPct", Math.round(dspAudioDuckingFactor * 100f))));
                dspAudioDuckingEnabled = nextDuckEnabled;
                dspAudioDuckingFactor = duckPct / 100.0f;
                if (!nextDuckEnabled && focusDuckGain < 0.995f) {
                    rampFocusDuckGain(1.0f, 300);
                }

                JSONArray eqArr = cfg.optJSONArray("eqGains");
                if (eqArr != null) {
                    for (int i = 0; i < 10 && i < eqArr.length(); i++) {
                        dspEqGains[i] = eqArr.optDouble(i, 0.0);
                    }
                }

                dspDolbyEnabled = cfg.optBoolean("dolbyEnabled", false);
                String reqDolbyProf = cfg.optString("dolbyProfile", dspDolbyProfile);
                if (reqDolbyProf != null && !reqDolbyProf.isEmpty()) {
                    dspDolbyProfile = reqDolbyProf;
                }
                dspDolbySurround = cfg.optDouble("dolbySurroundVirtualizer", 55.0);
                dspDolbyDialogue = cfg.optDouble("dolbyDialogueEnhancer", 25.0);
                dspDolbyBass = cfg.optDouble("dolbyBassEnhancer", 60.0);
                dspDolbyVolumeLeveler = cfg.optBoolean("dolbyVolumeLeveler", false);
                dspDolbyIntelligentEq = cfg.optBoolean("dolbyIntelligentEq", true);

                dspViperEnabled = cfg.optBoolean("viperEnabled", false);
                dspViperConvolverEnabled = cfg.optBoolean("viperConvolverEnabled", false);
                String reqViperIr = cfg.optString("viperConvolverPreset", dspViperConvolverPreset);
                if (reqViperIr != null && !reqViperIr.isEmpty()) dspViperConvolverPreset = reqViperIr;
                dspViperConvolverMix = cfg.optDouble("viperConvolverMix", 35.0);
                dspViperBassEnabled = cfg.optBoolean("viperBassEnabled", false);
                String reqViperBassMode = cfg.optString("viperBassMode", dspViperBassMode);
                if (reqViperBassMode != null && !reqViperBassMode.isEmpty()) dspViperBassMode = reqViperBassMode;
                dspViperBassFreqHz = cfg.optDouble("viperBassFreqHz", 55.0);
                dspViperBassGainDb = cfg.optDouble("viperBassGainDb", 5.0);
                dspViperClarityEnabled = cfg.optBoolean("viperClarityEnabled", false);
                String reqViperClarityMode = cfg.optString("viperClarityMode", dspViperClarityMode);
                if (reqViperClarityMode != null && !reqViperClarityMode.isEmpty()) dspViperClarityMode = reqViperClarityMode;
                dspViperClarityGainDb = cfg.optDouble("viperClarityGainDb", 6.0);
                dspViperFieldEnabled = cfg.optBoolean("viperFieldSurroundEnabled", false);
                dspViperFieldDepth = cfg.optDouble("viperFieldSurroundDepth", 50.0);
                dspViperFieldMidImage = cfg.optDouble("viperFieldSurroundMidImage", 65.0);
                dspViperDiffEnabled = cfg.optBoolean("viperDiffSurroundEnabled", false);
                dspViperDiffDelayMs = cfg.optDouble("viperDiffDelayMs", 5.0);
                dspViperDynamicEnabled = cfg.optBoolean("viperDynamicSystemEnabled", false);
                dspViperDynamicStrength = cfg.optDouble("viperDynamicSystemStrength", 60.0);
                dspViperTubeEnabled = cfg.optBoolean("viperTubeSimulatorEnabled", false);
                dspViperCureEnabled = cfg.optBoolean("viperCureTechEnabled", false);
                dspViperDynBassEnabled = cfg.optBoolean("viperDynamicBassEnabled", false);
                dspViperDynBassGainDb = cfg.optDouble("viperDynamicBassGainDb", 4.5);
                dspViperDynBassPunch = cfg.optDouble("viperDynamicBassPunch", 45.0);
                dspViperDynBassCutoffHz = cfg.optDouble("viperDynamicBassCutoffHz", 75.0);

                String reqCfMode = cfg.optString("crossfeedMode", dspCrossfeedMode);
                if (reqCfMode != null && !reqCfMode.isEmpty()) dspCrossfeedMode = reqCfMode;
                dspDitherEnabled = cfg.optBoolean("ditherEnabled", dspDitherEnabled);
                dspNoiseShapingEnabled = cfg.optBoolean("noiseShapingEnabled", dspNoiseShapingEnabled);
                dspSincResamplerEnabled = cfg.optBoolean("sincResamplerEnabled", dspSincResamplerEnabled);
                dspMidSideEnabled = cfg.optBoolean("midSideEnabled", dspMidSideEnabled);
                dspMidGainDb = Math.max(-12.0, Math.min(12.0, cfg.optDouble("midGainDb", dspMidGainDb)));
                dspSideGainDb = Math.max(-12.0, Math.min(12.0, cfg.optDouble("sideGainDb", dspSideGainDb)));

                dspDirty = true;
                syncFallbackAudioEffects();
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String nativeGetPlaybackState() {
            MediaPlayer mp = fallbackMediaPlayer;
            if (usingFallbackMediaPlayer && mp != null) {
                try {
                    nativeCurrentTimeSec = mp.getCurrentPosition() / 1000.0;
                    int durMs = mp.getDuration();
                    if (durMs > 0) nativeDurationSec = durMs / 1000.0;
                    nativePlaying = mp.isPlaying();
                    if (nativePlaying) {
                        double t = nativeCurrentTimeSec * 4.2;
                        float base = (float) (0.34 + 0.16 * Math.sin(t) + 0.08 * Math.cos(t * 2.3));
                        meterLeftRms = Math.max(0.12f, Math.min(0.88f, base * nativeVolume));
                        meterRightRms = Math.max(0.12f, Math.min(0.88f, (base * 0.94f + 0.04f * (float) Math.sin(t * 1.7)) * nativeVolume));
                        meterLeftPeak = Math.min(1.0f, meterLeftRms * 1.25f);
                        meterRightPeak = Math.min(1.0f, meterRightRms * 1.25f);
                        meterSubEnergy = dspSubEnabled ? Math.min(0.95f, meterLeftRms * 1.15f) : meterLeftRms * 0.7f;
                        for (int i = 0; i < meterSpectrum.length; i++) {
                            float rolloff = 1.0f - (i / (float) meterSpectrum.length) * 0.6f;
                            float pulse = (float) (0.72 + 0.28 * Math.sin(i * 0.7 + nativeCurrentTimeSec * 8.0));
                            meterSpectrum[i] = Math.min(255f, meterLeftRms * 220f * rolloff * pulse);
                        }
                    }
                } catch (Exception ignored) {}
            }
            JSONObject obj = new JSONObject();
            try {
                String liveDeviceName = nativeActiveDeviceName;
                String liveDeviceType = nativeActiveDeviceType;
                String liveRouteKind = "speaker";
                boolean liveUsbConnected = false;
                String liveUsbName = "";
                boolean liveBtConnected = false;
                String liveBtDeviceName = "";
                String liveBtCodecName = "";
                int liveBtSampleRateHz = 0;
                int liveBtBits = 0;
                int liveBtHalMaxSr = 0;
                String liveBtBitrateLabel = "";
                boolean liveBtCodecVerified = false;
                boolean liveBtPrivilegedBlocked = false;

                try {
                    AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                    AudioDeviceInfo routedDev = null;
                    AudioTrack tr = currentAudioTrack;
                    if (tr != null && Build.VERSION.SDK_INT >= 24) {
                        routedDev = tr.getRoutedDevice();
                    }
                    if (routedDev == null && am != null) {
                        routedDev = detectActiveOutputDeviceForDisplay(am);
                    }
                    if (routedDev != null && Build.VERSION.SDK_INT >= 23) {
                        CharSequence pname = routedDev.getProductName();
                        String rName = (pname != null && pname.length() > 0) ? pname.toString() : mapDeviceType(routedDev.getType());
                        liveDeviceName = rName;
                        liveDeviceType = mapDeviceType(routedDev.getType());
                        liveRouteKind = resolveRouteKindFromDevice(routedDev);
                        if ("usbdac".equals(liveRouteKind)) {
                            liveUsbConnected = true;
                            liveUsbName = rName;
                        } else if ("bluetooth".equals(liveRouteKind)) {
                            liveBtConnected = true;
                            liveBtDeviceName = rName;
                            for (int srOpt : routedDev.getSampleRates()) {
                                if (srOpt > liveBtHalMaxSr) liveBtHalMaxSr = srOpt;
                            }
                        }
                    } else if ("usbdac".equals(preferredRoute)) {
                        liveRouteKind = "usbdac";
                    } else if ("bluetooth".equals(preferredRoute)) {
                        liveRouteKind = "bluetooth";
                    } else if ("headphones".equals(preferredRoute)) {
                        liveRouteKind = "headphones";
                    }

                    if (am != null && Build.VERSION.SDK_INT >= 23) {
                        for (AudioDeviceInfo dev : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                            int dt = dev.getType();
                            if (isUsbAudioType(dt) && !liveUsbConnected) {
                                liveUsbConnected = true;
                                CharSequence un = dev.getProductName();
                                liveUsbName = (un != null && un.length() > 0) ? un.toString() : mapDeviceType(dt);
                            } else if (isBluetoothAudioType(dt)) {
                                if (!liveBtConnected) {
                                    liveBtConnected = true;
                                    CharSequence bn = dev.getProductName();
                                    liveBtDeviceName = (bn != null && bn.length() > 0) ? bn.toString() : mapDeviceType(dt);
                                }
                                for (int srOpt : dev.getSampleRates()) {
                                    if (srOpt > liveBtHalMaxSr) liveBtHalMaxSr = srOpt;
                                }
                            }
                        }
                    }

                    if (liveBtConnected) {
                        JSONObject liveBtObj = new JSONObject();
                        populateLiveBtJsonFields(liveBtObj, liveBtDeviceName, liveBtHalMaxSr, 0);
                        liveBtDeviceName = liveBtObj.optString("deviceName", liveBtDeviceName);
                        liveBtCodecName = liveBtObj.optString("codecName", "Bluetooth A2DP");
                        liveBtSampleRateHz = liveBtObj.optInt("sampleRateHz", 0);
                        liveBtBits = liveBtObj.optInt("bitsPerSample", 0);
                        liveBtBitrateLabel = liveBtObj.optString("bitrateLabel", "");
                        liveBtCodecVerified = liveBtObj.optBoolean("codecVerified", false);
                        liveBtPrivilegedBlocked = liveBtObj.optBoolean("privilegedBlocked", false);
                    }
                } catch (Exception ignored) {}

                obj.put("active", nativeActive);
                obj.put("isPlaying", nativePlaying);
                obj.put("ended", nativeEnded);
                obj.put("currentTime", nativeCurrentTimeSec);
                obj.put("duration", nativeDurationSec);
                obj.put("sampleRate", nativeSampleRate);
                obj.put("sourceSampleRate", nativeSourceSampleRate);
                obj.put("channelCount", nativeChannels);
                obj.put("pcmBits", nativePcmBits);
                obj.put("pcmEncodingLabel", nativePcmEncodingLabel);
                obj.put("activeDriver", usingFallbackMediaPlayer ? "MediaPlayer" : nativeActiveDriver);
                obj.put("selectedFormatLabel", nativeSelectedFormatLabel);
                obj.put("usedFormatLabel", nativeUsedFormatLabel);
                obj.put("outputFormatLabel", nativeOutputFormatLabel);
                obj.put("pipeline64Active", nativePipeline64Active);
                obj.put("activeDeviceName", liveDeviceName);
                obj.put("activeDeviceType", liveDeviceType);
                obj.put("activeRouteKind", liveRouteKind);
                obj.put("usbConnected", liveUsbConnected);
                obj.put("usbDeviceName", liveUsbName);
                obj.put("btConnected", liveBtConnected);
                obj.put("btDeviceName", liveBtDeviceName);
                obj.put("btCodecName", liveBtCodecName);
                obj.put("btSampleRateHz", liveBtSampleRateHz);
                obj.put("btBitsPerSample", liveBtBits);
                obj.put("btBitrateLabel", liveBtBitrateLabel);
                obj.put("btCodecVerified", liveBtCodecVerified);
                obj.put("btPrivilegedBlocked", liveBtPrivilegedBlocked);
                obj.put("isDirectBypassActive", nativeDirectBypassActive);
                obj.put("dsdActive", nativeDsdActive);
                obj.put("dsdFormatLabel", nativeDsdFormatLabel);
                obj.put("dsdDopLocked", nativeDsdDopLocked);
            } catch (Exception ignored) {}
            return obj.toString();
        }

        @JavascriptInterface
        public String getNativeMeterTelemetry() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("leftRms", meterLeftRms);
                obj.put("rightRms", meterRightRms);
                obj.put("leftPeak", meterLeftPeak);
                obj.put("rightPeak", meterRightPeak);
                obj.put("subEnergy", meterSubEnergy);
                obj.put("limiterGrDb", meterLimiterGrDb);
                obj.put("drDb", meterDrDb);
                obj.put("lufs", meterLufs);
                JSONArray arr = new JSONArray();
                for (float v : meterSpectrum) {
                    arr.put(v);
                }
                obj.put("spectrum", arr);
            } catch (Exception ignored) {}
            return obj.toString();
        }

        @JavascriptInterface
        public String getAudioHardwareInfo() {
            JSONObject result = new JSONObject();
            try {
                result.put("manufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "Android");
                result.put("model", Build.MODEL != null ? Build.MODEL : "Cihaz");
                result.put("androidVersion", Build.VERSION.RELEASE != null ? Build.VERSION.RELEASE : "");

                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                int sampleRate = 48000;
                int framesPerBuffer = 192;
                int maxChannels = 2;

                JSONObject btInfo = new JSONObject();
                btInfo.put("connected", false);
                btInfo.put("deviceName", "");
                btInfo.put("codecName", "Bağlı Değil");
                btInfo.put("sampleRateHz", 0);
                btInfo.put("bitsPerSample", 0);
                btInfo.put("bitrateLabel", "");
                btInfo.put("codecVerified", false);
                btInfo.put("diagnosticNote", "");

                JSONObject usbInfo = new JSONObject();
                usbInfo.put("connected", false);
                usbInfo.put("deviceName", "");
                usbInfo.put("maxSampleRateHz", 0);
                usbInfo.put("maxBits", 0);
                usbInfo.put("isDirectRoutingActive", false);

                if (am != null) {
                    String srStr = am.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE);
                    String bufStr = am.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER);
                    if (srStr != null) {
                        try { sampleRate = Integer.parseInt(srStr); } catch (Exception ignored) {}
                    }
                    if (bufStr != null) {
                        try { framesPerBuffer = Integer.parseInt(bufStr); } catch (Exception ignored) {}
                    }

                    int btHalSampleRate = 0;
                    int btHalBits = 0;
                    String btHalName = "";

                    JSONArray devicesArr = new JSONArray();
                    if (Build.VERSION.SDK_INT >= 23) {
                        AudioDeviceInfo[] devices = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
                        for (AudioDeviceInfo dev : devices) {
                            JSONObject dObj = new JSONObject();
                            dObj.put("id", dev.getId());
                            CharSequence pname = dev.getProductName();
                            String devName = pname != null && pname.length() > 0 ? pname.toString() : "Ses Çıkışı #" + dev.getId();
                            dObj.put("name", devName);
                            int dtype = dev.getType();
                            dObj.put("type", mapDeviceType(dtype));

                            int devMaxSr = 48000;
                            JSONArray srArr = new JSONArray();
                            for (int sr : dev.getSampleRates()) {
                                srArr.put(sr);
                                if (sr > devMaxSr) devMaxSr = sr;
                            }
                            dObj.put("sampleRates", srArr);

                            int devMaxBits = 16;
                            JSONArray encArr = new JSONArray();
                            for (int enc : dev.getEncodings()) {
                                encArr.put(mapEncoding(enc));
                                if (enc == 22 || enc == AudioFormat.ENCODING_PCM_FLOAT) devMaxBits = 32;
                                else if (enc == 21 && devMaxBits < 24) devMaxBits = 24;
                            }
                            dObj.put("encodings", encArr);

                            JSONArray chArr = new JSONArray();
                            for (int ch : dev.getChannelCounts()) {
                                chArr.put(ch);
                                if (ch > maxChannels) maxChannels = ch;
                            }
                            dObj.put("channels", chArr);
                            devicesArr.put(dObj);

                            if (isUsbAudioType(dtype)) {
                                usbInfo.put("connected", true);
                                usbInfo.put("deviceName", devName);
                                usbInfo.put("maxSampleRateHz", devMaxSr);
                                usbInfo.put("maxBits", devMaxBits);
                                usbInfo.put("isDirectRoutingActive", nativeDirectBypassActive);
                            }

                            if (isBluetoothAudioType(dtype) && !btInfo.optBoolean("connected")) {
                                btInfo.put("connected", true);
                                btHalName = devName;
                                btHalSampleRate = devMaxSr;
                                btHalBits = devMaxBits;
                            }
                        }
                    }
                    result.put("outputDevices", devicesArr);

                    if (btInfo.optBoolean("connected")) {
                        populateLiveBtJsonFields(btInfo, btHalName, btHalSampleRate, btHalBits);
                    }
                } else {
                    result.put("outputDevices", new JSONArray());
                }

                // Also populate live BT info if A2DP profile reports connected device even when AudioManager lagged
                if (!btInfo.optBoolean("connected") && isBluetoothConnectGranted()) {
                    if (mBluetoothA2dp == null) initBluetoothProfileProxy();
                    if (mBluetoothA2dp != null) {
                        List<BluetoothDevice> btDevices = mBluetoothA2dp.getConnectedDevices();
                        if (btDevices != null && !btDevices.isEmpty()) {
                            String btName = btDevices.get(0).getName() != null ? btDevices.get(0).getName() : "Bluetooth";
                            populateLiveBtJsonFields(btInfo, btName, 48000, 0);
                        }
                    }
                }

                result.put("activeBluetooth", btInfo);
                result.put("activeUsbDac", usbInfo);
                result.put("nativeSampleRateHz", sampleRate);
                result.put("framesPerBuffer", framesPerBuffer);
                result.put("maxChannels", maxChannels);
            } catch (Exception ignored) {}
            return result.toString();
        }

        private String mapDeviceType(int type) {
            switch (type) {
                case AudioDeviceInfo.TYPE_BUILTIN_EARPIECE: return "Ahize";
                case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return "Dahili Hoparlör";
                case AudioDeviceInfo.TYPE_WIRED_HEADSET: return "Kablolu Kulaklık + Mic";
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: return "3.5mm Hi-Fi Kulaklık";
                case AudioDeviceInfo.TYPE_BLUETOOTH_SCO: return "Bluetooth SCO";
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: return "Bluetooth A2DP / LDAC";
                case 23: return "Bluetooth LE Hearing Aid";
                case 26: return "Bluetooth LE Audio Kulaklık";
                case 27: return "Bluetooth LE Hoparlör";
                case 30: return "Bluetooth Auracast";
                case AudioDeviceInfo.TYPE_HDMI: return "HDMI Ses Çıkışı";
                case AudioDeviceInfo.TYPE_USB_DEVICE: return "USB Audio DAC";
                case AudioDeviceInfo.TYPE_USB_ACCESSORY: return "USB Ses Aksesuarı";
                case AudioDeviceInfo.TYPE_USB_HEADSET: return "USB-C DAC Kulaklık";
                case AudioDeviceInfo.TYPE_LINE_ANALOG: return "Analog Hat Çıkışı";
                case AudioDeviceInfo.TYPE_LINE_DIGITAL: return "Dijital Hat Çıkışı";
                default: return "Ses Çıkışı (" + type + ")";
            }
        }

        private String mapEncoding(int enc) {
            switch (enc) {
                case AudioFormat.ENCODING_PCM_16BIT: return "PCM 16-Bit";
                case AudioFormat.ENCODING_PCM_8BIT: return "PCM 8-Bit";
                case AudioFormat.ENCODING_PCM_FLOAT: return "PCM 32-Bit Float";
                case 21: return "PCM 24-Bit";
                case 22: return "PCM 32-Bit";
                default: return "Codec (" + enc + ")";
            }
        }

        @JavascriptInterface
        public String scanInternalMusic() {
            JSONObject result = new JSONObject();
            JSONArray audioArr = new JSONArray();
            Map<String, JSONObject> audioByPath = new LinkedHashMap<>();
            Map<String, JSONObject> lrcByPath = new LinkedHashMap<>();
            Set<String> parentDirs = new HashSet<>();

            if (!isStorageGranted()) {
                try {
                    result.put("audio", audioArr);
                    result.put("lyrics", new JSONArray());
                } catch (Exception ignored) {}
                return result.toString();
            }

            ContentResolver cr = getContentResolver();

            // Layer 1: Query ALL MediaStore.Audio rows (do NOT restrict by IS_MUSIC!=0 or duration=0)
            try {
                String[] projection = {
                        MediaStore.Audio.Media._ID,
                        MediaStore.Audio.Media.TITLE,
                        MediaStore.Audio.Media.DISPLAY_NAME,
                        MediaStore.Audio.Media.ARTIST,
                        MediaStore.Audio.Media.ALBUM,
                        MediaStore.Audio.Media.DURATION,
                        MediaStore.Audio.Media.DATA,
                        MediaStore.Audio.Media.MIME_TYPE,
                        MediaStore.Audio.Media.SIZE,
                        MediaStore.Audio.Media.ALBUM_ID
                };
                try (Cursor c = cr.query(
                        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                        projection,
                        null,
                        null,
                        MediaStore.Audio.Media.TITLE + " ASC"
                )) {
                    if (c != null) {
                        int idCol = c.getColumnIndex(MediaStore.Audio.Media._ID);
                        int titleCol = c.getColumnIndex(MediaStore.Audio.Media.TITLE);
                        int dispCol = c.getColumnIndex(MediaStore.Audio.Media.DISPLAY_NAME);
                        int artistCol = c.getColumnIndex(MediaStore.Audio.Media.ARTIST);
                        int albumCol = c.getColumnIndex(MediaStore.Audio.Media.ALBUM);
                        int durCol = c.getColumnIndex(MediaStore.Audio.Media.DURATION);
                        int dataCol = c.getColumnIndex(MediaStore.Audio.Media.DATA);
                        int mimeCol = c.getColumnIndex(MediaStore.Audio.Media.MIME_TYPE);
                        int sizeCol = c.getColumnIndex(MediaStore.Audio.Media.SIZE);
                        int albIdCol = c.getColumnIndex(MediaStore.Audio.Media.ALBUM_ID);

                        while (c.moveToNext()) {
                            long rowId = idCol >= 0 ? c.getLong(idCol) : 0L;
                            String audioPath = dataCol >= 0 ? c.getString(dataCol) : "";
                            String dispName = dispCol >= 0 ? c.getString(dispCol) : "";
                            String mimeStr = mimeCol >= 0 ? c.getString(mimeCol) : "";
                            String cUri = rowId > 0
                                    ? ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, rowId).toString()
                                    : "";

                            String matchName = (audioPath != null && !audioPath.isEmpty()) ? audioPath : dispName;
                            if ((matchName == null || matchName.isEmpty()) && cUri.isEmpty()) continue;
                            if (audioPath != null && !audioPath.isEmpty() && isSkippedAudioPath(audioPath)) continue;
                            if (!isAudioFileName(matchName) && (mimeStr == null || !mimeStr.startsWith("audio/"))) {
                                continue;
                            }

                            long dur = durCol >= 0 ? c.getLong(durCol) : 0L;
                            long size = sizeCol >= 0 ? c.getLong(sizeCol) : 0L;
                            String lowerMatch = matchName != null ? matchName.toLowerCase(Locale.ROOT) : "";
                            if (dur > 0 && dur < 3000 && size < 65536 && !lowerMatch.endsWith(".flac") && !lowerMatch.endsWith(".wav")) {
                                continue;
                            }

                            String fallbackName = (dispName != null && !dispName.isEmpty())
                                    ? dispName.replaceFirst("\\\\.[^.]+$", "")
                                    : (audioPath != null ? new File(audioPath).getName().replaceFirst("\\\\.[^.]+$", "") : "Parça");
                            String rawTitle = titleCol >= 0 ? c.getString(titleCol) : "";
                            String finalTitle = (rawTitle != null && !rawTitle.trim().isEmpty()) ? rawTitle.trim() : fallbackName;

                            if (audioPath != null && !audioPath.isEmpty()) {
                                File audioFile = new File(audioPath);
                                if (audioFile.getParent() != null) {
                                    parentDirs.add(audioFile.getParent());
                                }
                            }

                            String mapKey = (audioPath != null && !audioPath.isEmpty())
                                    ? audioPath.toLowerCase(Locale.ROOT)
                                    : cUri.toLowerCase(Locale.ROOT);

                            JSONObject item = new JSONObject();
                            item.put("id", String.valueOf(rowId > 0 ? rowId : Math.abs(mapKey.hashCode())));
                            item.put("title", finalTitle);
                            item.put("artist", artistCol >= 0 ? c.getString(artistCol) : "");
                            item.put("album", albumCol >= 0 ? c.getString(albumCol) : "");
                            item.put("durationMs", dur);
                            item.put("path", audioPath != null ? audioPath : "");
                            item.put("contentUri", cUri);
                            item.put("mimeType", (mimeStr != null && !mimeStr.isEmpty()) ? mimeStr : "audio/*");
                            item.put("sizeBytes", size);
                            item.put("albumId", albIdCol >= 0 ? String.valueOf(c.getLong(albIdCol)) : "0");
                            audioByPath.put(mapKey, item);
                        }
                    }
                }
            } catch (Exception ignored) {}

            // Layer 2: Query MediaStore.Files for audio & .lrc files missed by MediaStore.Audio (incl. misclassified containers)
            try {
                Uri filesUri = MediaStore.Files.getContentUri("external");
                String[] fProj = {
                        MediaStore.Files.FileColumns._ID,
                        MediaStore.Files.FileColumns.DISPLAY_NAME,
                        MediaStore.Files.FileColumns.DATA,
                        MediaStore.Files.FileColumns.MIME_TYPE,
                        MediaStore.Files.FileColumns.SIZE,
                        MediaStore.Files.FileColumns.TITLE
                };
                String fSel = MediaStore.Files.FileColumns.DATA + " LIKE '%.lrc' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.lrc.txt' OR "
                        + MediaStore.Files.FileColumns.MEDIA_TYPE + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_AUDIO
                        + " OR " + MediaStore.Files.FileColumns.MIME_TYPE + " LIKE 'audio/%'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.mp3'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.flac'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.m4a'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.wav'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.aac'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.ogg'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.opus'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.wma'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.alac'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.aiff'"
                        + " OR " + MediaStore.Files.FileColumns.DATA + " LIKE '%.dsf'";
                try (Cursor fc = cr.query(filesUri, fProj, fSel, null, null)) {
                    if (fc != null) {
                        int idCol = fc.getColumnIndex(MediaStore.Files.FileColumns._ID);
                        int nameCol = fc.getColumnIndex(MediaStore.Files.FileColumns.DISPLAY_NAME);
                        int pathCol = fc.getColumnIndex(MediaStore.Files.FileColumns.DATA);
                        int mimeCol = fc.getColumnIndex(MediaStore.Files.FileColumns.MIME_TYPE);
                        int sizeCol = fc.getColumnIndex(MediaStore.Files.FileColumns.SIZE);
                        int titleCol = fc.getColumnIndex(MediaStore.Files.FileColumns.TITLE);

                        while (fc.moveToNext()) {
                            String fPath = pathCol >= 0 ? fc.getString(pathCol) : null;
                            if (fPath == null || fPath.isEmpty()) continue;
                            String fName = (nameCol >= 0 && fc.getString(nameCol) != null)
                                    ? fc.getString(nameCol)
                                    : new File(fPath).getName();

                            if (isLyricFileName(fPath)) {
                                if (!lrcByPath.containsKey(fPath)) {
                                    JSONObject obj = new JSONObject();
                                    obj.put("name", fName);
                                    obj.put("path", fPath);
                                    lrcByPath.put(fPath, obj);
                                }
                            } else if (!isSkippedAudioPath(fPath) && isAudioFileName(fPath)) {
                                String key = fPath.toLowerCase(Locale.ROOT);
                                if (!audioByPath.containsKey(key)) {
                                    long rowId = idCol >= 0 ? fc.getLong(idCol) : 0L;
                                    long size = sizeCol >= 0 ? fc.getLong(sizeCol) : 0L;
                                    String rawTitle = titleCol >= 0 ? fc.getString(titleCol) : "";
                                    String title = (rawTitle != null && !rawTitle.isEmpty())
                                            ? rawTitle
                                            : fName.replaceFirst("\\\\.[^.]+$", "");
                                    String cUri = rowId > 0
                                            ? ContentUris.withAppendedId(filesUri, rowId).toString()
                                            : "";
                                    File af = new File(fPath);
                                    if (af.getParent() != null) parentDirs.add(af.getParent());

                                    JSONObject item = new JSONObject();
                                    item.put("id", "mf-" + rowId);
                                    item.put("title", title);
                                    item.put("artist", "Bilinmeyen Sanatçı");
                                    item.put("album", af.getParentFile() != null ? af.getParentFile().getName() : "Telefon Hafızası");
                                    item.put("durationMs", 0L);
                                    item.put("path", fPath);
                                    item.put("contentUri", cUri);
                                    item.put("mimeType", mimeCol >= 0 ? fc.getString(mimeCol) : "audio/*");
                                    item.put("sizeBytes", size);
                                    item.put("albumId", "0");
                                    audioByPath.put(key, item);
                                }
                            }
                        }
                    }
                }
            } catch (Exception ignored) {}

            // Layer 3: Full recursive filesystem walk across Internal Storage + SD Cards (audio + .lrc)
            int[] extraMetaBudget = new int[]{40};
            for (File root : collectStorageRoots()) {
                collectAudioAndLrcRecursive(root, 0, audioByPath, lrcByPath, extraMetaBudget);
            }
            for (String pDir : parentDirs) {
                collectAudioAndLrcRecursive(new File(pDir), 5, audioByPath, lrcByPath, extraMetaBudget);
            }

            for (JSONObject obj : audioByPath.values()) {
                audioArr.put(obj);
            }

            JSONArray lrcArr = new JSONArray();
            for (JSONObject obj : lrcByPath.values()) {
                lrcArr.put(obj);
            }

            try {
                result.put("audio", audioArr);
                result.put("lyrics", lrcArr);
            } catch (Exception ignored) {}
            return result.toString();
        }

        @JavascriptInterface
        public String scanInternalVideos() {
            JSONObject result = new JSONObject();
            JSONArray videosArr = new JSONArray();
            if (!isVideoStorageGranted()) {
                try {
                    result.put("permissionDenied", true);
                    result.put("videos", videosArr);
                } catch (Exception ignored) {}
                return result.toString();
            }

            Map<String, JSONObject> videoByPath = new LinkedHashMap<>();
            Map<String, String[]> subByKey = new LinkedHashMap<>();
            ContentResolver cr = getContentResolver();

            // Layer 1: MediaStore.Video.Media
            try {
                String[] proj = {
                        MediaStore.Video.Media._ID,
                        MediaStore.Video.Media.DISPLAY_NAME,
                        MediaStore.Video.Media.TITLE,
                        MediaStore.Video.Media.DATA,
                        MediaStore.Video.Media.MIME_TYPE,
                        MediaStore.Video.Media.SIZE,
                        MediaStore.Video.Media.DURATION,
                        MediaStore.Video.Media.WIDTH,
                        MediaStore.Video.Media.HEIGHT
                };
                try (Cursor c = cr.query(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, proj, null, null,
                        MediaStore.Video.Media.DATE_MODIFIED + " DESC")) {
                    if (c != null) {
                        int idCol = c.getColumnIndex(MediaStore.Video.Media._ID);
                        int nameCol = c.getColumnIndex(MediaStore.Video.Media.DISPLAY_NAME);
                        int titleCol = c.getColumnIndex(MediaStore.Video.Media.TITLE);
                        int pathCol = c.getColumnIndex(MediaStore.Video.Media.DATA);
                        int mimeCol = c.getColumnIndex(MediaStore.Video.Media.MIME_TYPE);
                        int sizeCol = c.getColumnIndex(MediaStore.Video.Media.SIZE);
                        int durCol = c.getColumnIndex(MediaStore.Video.Media.DURATION);
                        int wCol = c.getColumnIndex(MediaStore.Video.Media.WIDTH);
                        int hCol = c.getColumnIndex(MediaStore.Video.Media.HEIGHT);

                        while (c.moveToNext()) {
                            long rowId = idCol >= 0 ? c.getLong(idCol) : 0L;
                            String vPath = pathCol >= 0 ? c.getString(pathCol) : "";
                            String vName = nameCol >= 0 ? c.getString(nameCol) : "";
                            if ((vName == null || vName.isEmpty()) && vPath != null && !vPath.isEmpty()) {
                                vName = new File(vPath).getName();
                            }
                            if (vPath != null && vPath.toLowerCase(Locale.ROOT).contains("/.thumbnails/")) continue;
                            String cUri = rowId > 0
                                    ? ContentUris.withAppendedId(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, rowId).toString()
                                    : "";
                            String mapKey = (vPath != null && !vPath.isEmpty()) ? vPath.toLowerCase(Locale.ROOT) : cUri;
                            if (mapKey.isEmpty() || videoByPath.containsKey(mapKey)) continue;

                            String rawTitle = titleCol >= 0 ? c.getString(titleCol) : "";
                            String finalTitle = (rawTitle != null && !rawTitle.trim().isEmpty())
                                    ? rawTitle.trim()
                                    : (vName != null ? vName.replaceFirst("\\\\.[^.]+$", "") : "Video");

                            JSONObject item = new JSONObject();
                            item.put("id", "ms-vid-" + (rowId > 0 ? rowId : Math.abs(mapKey.hashCode())));
                            item.put("title", finalTitle);
                            item.put("fileName", vName != null ? vName : finalTitle);
                            item.put("width", wCol >= 0 ? c.getInt(wCol) : 0);
                            item.put("height", hCol >= 0 ? c.getInt(hCol) : 0);
                            item.put("durationMs", durCol >= 0 ? c.getLong(durCol) : 0L);
                            item.put("path", vPath != null ? vPath : "");
                            item.put("contentUri", cUri);
                            item.put("mimeType", mimeCol >= 0 && c.getString(mimeCol) != null ? c.getString(mimeCol) : "video/*");
                            item.put("sizeBytes", sizeCol >= 0 ? c.getLong(sizeCol) : 0L);
                            videoByPath.put(mapKey, item);
                        }
                    }
                }
            } catch (Exception ignored) {}

            // Layer 2: MediaStore.Files for containers (MKV, AVI, TS, M2TS, FLV, VOB, RMVB, HEVC) & subtitles
            try {
                Uri filesUri = MediaStore.Files.getContentUri("external");
                String[] fProj = {
                        MediaStore.Files.FileColumns._ID,
                        MediaStore.Files.FileColumns.DISPLAY_NAME,
                        MediaStore.Files.FileColumns.DATA,
                        MediaStore.Files.FileColumns.MIME_TYPE,
                        MediaStore.Files.FileColumns.SIZE,
                        MediaStore.Files.FileColumns.TITLE
                };
                String fSel = MediaStore.Files.FileColumns.DATA + " LIKE '%.srt' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.vtt' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.ass' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.ssa' OR "
                        + MediaStore.Files.FileColumns.MIME_TYPE + " LIKE 'video/%' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.mkv' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.avi' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.mov' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.wmv' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.flv' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.ts' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.m2ts' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.vob' OR "
                        + MediaStore.Files.FileColumns.DATA + " LIKE '%.webm'";
                try (Cursor fc = cr.query(filesUri, fProj, fSel, null, null)) {
                    if (fc != null) {
                        int idCol = fc.getColumnIndex(MediaStore.Files.FileColumns._ID);
                        int nameCol = fc.getColumnIndex(MediaStore.Files.FileColumns.DISPLAY_NAME);
                        int pathCol = fc.getColumnIndex(MediaStore.Files.FileColumns.DATA);
                        int mimeCol = fc.getColumnIndex(MediaStore.Files.FileColumns.MIME_TYPE);
                        int sizeCol = fc.getColumnIndex(MediaStore.Files.FileColumns.SIZE);
                        int titleCol = fc.getColumnIndex(MediaStore.Files.FileColumns.TITLE);
                        while (fc.moveToNext()) {
                            String fPath = pathCol >= 0 ? fc.getString(pathCol) : null;
                            if (fPath == null || fPath.isEmpty()) continue;
                            String fName = (nameCol >= 0 && fc.getString(nameCol) != null)
                                    ? fc.getString(nameCol)
                                    : new File(fPath).getName();
                            if (isSubtitleFileName(fPath)) {
                                String k = normalizeVideoStemKey(fName);
                                if (!k.isEmpty() && !subByKey.containsKey(k)) {
                                    String txt = readSmallTextFile(new File(fPath), 2 * 1024 * 1024);
                                    if (!txt.trim().isEmpty()) {
                                        subByKey.put(k, new String[]{fName, txt});
                                    }
                                }
                            } else if (isVideoFileName(fPath) && !fPath.toLowerCase(Locale.ROOT).contains("/.thumbnails/")) {
                                String key = fPath.toLowerCase(Locale.ROOT);
                                if (!videoByPath.containsKey(key)) {
                                    long rowId = idCol >= 0 ? fc.getLong(idCol) : 0L;
                                    String cUri = rowId > 0 ? ContentUris.withAppendedId(filesUri, rowId).toString() : "";
                                    String rawTitle = titleCol >= 0 ? fc.getString(titleCol) : "";
                                    String title = (rawTitle != null && !rawTitle.isEmpty())
                                            ? rawTitle
                                            : fName.replaceFirst("\\\\.[^.]+$", "");
                                    JSONObject item = new JSONObject();
                                    item.put("id", "mf-vid-" + rowId);
                                    item.put("title", title);
                                    item.put("fileName", fName);
                                    item.put("width", 0);
                                    item.put("height", 0);
                                    item.put("durationMs", 0L);
                                    item.put("path", fPath);
                                    item.put("contentUri", cUri);
                                    item.put("mimeType", mimeCol >= 0 && fc.getString(mimeCol) != null ? fc.getString(mimeCol) : "video/*");
                                    item.put("sizeBytes", sizeCol >= 0 ? fc.getLong(sizeCol) : 0L);
                                    videoByPath.put(key, item);
                                }
                            }
                        }
                    }
                }
            } catch (Exception ignored) {}

            // Layer 3: Recursive walk on primary & SD roots
            int[] metaBudget = new int[]{35};
            for (File root : collectStorageRoots()) {
                collectVideosRecursive(root, 0, videoByPath, subByKey, metaBudget);
            }

            // Attach matched subtitles + probe audio track quality (for up to 35 videos)
            int audioProbeBudget = 35;
            for (JSONObject v : videoByPath.values()) {
                String fn = v.optString("fileName", "");
                String k = normalizeVideoStemKey(fn);
                if (!k.isEmpty() && subByKey.containsKey(k)) {
                    String[] pair = subByKey.get(k);
                    if (pair != null && pair.length == 2) {
                        try {
                            v.put("subtitleName", pair[0]);
                            v.put("subtitleText", pair[1]);
                        } catch (Exception ignored) {}
                    }
                }
                if (audioProbeBudget > 0) {
                    audioProbeBudget--;
                    try {
                        JSONObject aMeta = probeVideoAudioMetaJson(v.optString("path", ""), v.optString("contentUri", ""));
                        if (aMeta.has("audioCodec")) v.put("audioCodec", aMeta.optString("audioCodec", ""));
                        if (aMeta.optInt("audioSampleRate", 0) > 0) v.put("audioSampleRate", aMeta.optInt("audioSampleRate", 0));
                        if (aMeta.has("audioBitDepth")) v.put("audioBitDepth", aMeta.optString("audioBitDepth", ""));
                        if (aMeta.optInt("audioChannels", 0) > 0) v.put("audioChannels", aMeta.optInt("audioChannels", 0));
                        if (aMeta.optInt("audioBitrateKbps", 0) > 0) v.put("audioBitrateKbps", aMeta.optInt("audioBitrateKbps", 0));
                    } catch (Exception ignored) {}
                }
                videosArr.put(v);
            }

            try {
                result.put("permissionDenied", false);
                result.put("videos", videosArr);
            } catch (Exception ignored) {}
            return result.toString();
        }

        private String mapAndroidAudioMimeToCodec(String mime) {
            if (mime == null) return "";
            String m = mime.toLowerCase(Locale.ROOT);
            if (m.contains("flac")) return "FLAC";
            if (m.contains("alac")) return "ALAC";
            if (m.contains("opus")) return "Opus";
            if (m.contains("vorbis")) return "Vorbis";
            if (m.contains("eac3") || m.contains("e-ac-3")) return "Dolby E-AC-3";
            if (m.contains("ac3") || m.contains("ac-3")) return "Dolby AC-3";
            if (m.contains("truehd") || m.contains("true-hd")) return "Dolby TrueHD";
            if (m.contains("dts-hd") || m.contains("dtshd")) return "DTS-HD MA";
            if (m.contains("dts")) return "DTS";
            if (m.contains("mp4a") || m.contains("aac")) return "AAC";
            if (m.contains("mpeg")) return "MP3";
            if (m.contains("raw")) return "PCM";
            return m.replace("audio/", "").toUpperCase(Locale.ROOT);
        }

        private JSONObject probeVideoAudioMetaJson(String filePath, String contentUri) {
            JSONObject obj = new JSONObject();
            MediaExtractor extractor = new MediaExtractor();
            try {
                boolean opened = false;
                if (filePath != null && !filePath.isEmpty()) {
                    try {
                        File f = new File(filePath);
                        if (f.exists() && f.canRead()) {
                            extractor.setDataSource(filePath);
                            opened = true;
                        }
                    } catch (Exception ignored) {}
                }
                if (!opened && contentUri != null && !contentUri.isEmpty()) {
                    try {
                        extractor.setDataSource(MainActivity.this, Uri.parse(contentUri), null);
                        opened = true;
                    } catch (Exception ignored) {}
                }
                if (!opened) return obj;

                int trackCount = extractor.getTrackCount();
                for (int i = 0; i < trackCount; i++) {
                    MediaFormat fmt = extractor.getTrackFormat(i);
                    String mime = fmt.getString(MediaFormat.KEY_MIME);
                    if (mime != null && mime.startsWith("audio/")) {
                        String codec = mapAndroidAudioMimeToCodec(mime);
                        int sr = fmt.containsKey(MediaFormat.KEY_SAMPLE_RATE) ? fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE) : 0;
                        int ch = fmt.containsKey(MediaFormat.KEY_CHANNEL_COUNT) ? fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT) : 0;
                        int brBps = fmt.containsKey(MediaFormat.KEY_BIT_RATE) ? fmt.getInteger(MediaFormat.KEY_BIT_RATE) : 0;
                        String bitDepth = "16";
                        if (Build.VERSION.SDK_INT >= 24 && fmt.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                            int enc = fmt.getInteger(MediaFormat.KEY_PCM_ENCODING);
                            if (enc == AudioFormat.ENCODING_PCM_FLOAT || enc == 22) bitDepth = "32";
                            else if (enc == 21) bitDepth = "24";
                        } else if (fmt.containsKey("bits-per-sample")) {
                            int bps = fmt.getInteger("bits-per-sample");
                            if (bps >= 32) bitDepth = "32";
                            else if (bps >= 24) bitDepth = "24";
                        } else if ("FLAC".equals(codec) || "ALAC".equals(codec) || "Dolby TrueHD".equals(codec) || codec.startsWith("DTS") || "Opus".equals(codec)) {
                            bitDepth = "24";
                        }
                        if (!codec.isEmpty()) obj.put("audioCodec", codec);
                        if (sr > 0) obj.put("audioSampleRate", sr);
                        obj.put("audioBitDepth", bitDepth);
                        if (ch > 0) obj.put("audioChannels", ch);
                        if (brBps > 0) obj.put("audioBitrateKbps", Math.round(brBps / 1000f));
                        break;
                    }
                }
            } catch (Exception ignored) {
            } finally {
                try { extractor.release(); } catch (Exception ignored) {}
            }
            return obj;
        }

        @JavascriptInterface
        public String inspectVideoAudioTrack(String filePath, String contentUri) {
            return probeVideoAudioMetaJson(filePath, contentUri).toString();
        }

        @JavascriptInterface
        public boolean openVideoExternal(String filePath, String contentUri) {
            try {
                String resolvedUriStr = (contentUri != null && !contentUri.isEmpty()) ? contentUri : "";
                if (resolvedUriStr.isEmpty() && filePath != null && !filePath.isEmpty()) {
                    resolvedUriStr = resolveContentUriForPath(filePath);
                }
                Uri targetUri = !resolvedUriStr.isEmpty()
                        ? Uri.parse(resolvedUriStr)
                        : (filePath != null && !filePath.isEmpty() ? Uri.fromFile(new File(filePath)) : null);
                if (targetUri == null) return false;
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(targetUri, "video/*");
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(intent, "Video Oynatıcı Seçin"));
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public String listDeviceMusicFolders() {
            JSONObject result = new JSONObject();
            JSONArray rootsArr = new JSONArray();
            JSONArray foldersArr = new JSONArray();

            if (!isStorageGranted()) {
                try {
                    result.put("permissionDenied", true);
                    result.put("roots", rootsArr);
                    result.put("folders", foldersArr);
                } catch (Exception ignored) {}
                return result.toString();
            }

            List<File> storageRoots = collectStorageRoots();
            String primaryRootPath = "";
            for (int i = 0; i < storageRoots.size(); i++) {
                File r = storageRoots.get(i);
                String rp = normalizeDirPath(r.getAbsolutePath());
                if (i == 0) primaryRootPath = rp;
                try {
                    JSONObject rObj = new JSONObject();
                    rObj.put("path", rp);
                    rObj.put("name", i == 0 ? "Dahili Depolama" : ("Depolama (" + r.getName() + ")"));
                    rootsArr.put(rObj);
                } catch (Exception ignored) {}
            }

            Map<String, int[]> statsByDir = new LinkedHashMap<>();
            Map<String, Set<String>> seenMediaStorePaths = new java.util.HashMap<>();

            // Fast index via MediaStore.Audio
            ContentResolver cr = getContentResolver();
            try {
                String[] projection = {
                        MediaStore.Audio.Media.DATA,
                        MediaStore.Audio.Media.DISPLAY_NAME
                };
                try (Cursor c = cr.query(
                        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                        projection,
                        null,
                        null,
                        null
                )) {
                    if (c != null) {
                        int dataCol = c.getColumnIndex(MediaStore.Audio.Media.DATA);
                        while (c.moveToNext()) {
                            String audioPath = dataCol >= 0 ? c.getString(dataCol) : null;
                            if (audioPath == null || audioPath.isEmpty() || isSkippedAudioPath(audioPath)) continue;
                            if (!isAudioFileName(audioPath)) continue;
                            File af = new File(audioPath);
                            String parent = normalizeDirPath(af.getParent());
                            if (parent.isEmpty()) continue;
                            Set<String> seen = seenMediaStorePaths.get(parent);
                            if (seen == null) {
                                seen = new HashSet<>();
                                seenMediaStorePaths.put(parent, seen);
                            }
                            if (seen.add(audioPath.toLowerCase(Locale.ROOT))) {
                                int[] cnt = statsByDir.get(parent);
                                if (cnt == null) {
                                    statsByDir.put(parent, new int[]{1, 0});
                                } else {
                                    cnt[0]++;
                                }
                            }
                        }
                    }
                }
            } catch (Exception ignored) {}

            // Filesystem pass across storage roots so unindexed folders & .lrc counts appear immediately
            int[] dirBudget = new int[]{600};
            for (File root : storageRoots) {
                collectFolderStatsRecursive(root, 0, statsByDir, dirBudget);
            }

            List<Map.Entry<String, int[]>> sortedEntries = new ArrayList<>(statsByDir.entrySet());
            java.util.Collections.sort(sortedEntries, (a, b) -> a.getKey().compareToIgnoreCase(b.getKey()));

            for (Map.Entry<String, int[]> entry : sortedEntries) {
                String dirPath = entry.getKey();
                int[] counts = entry.getValue();
                if (counts[0] <= 0) continue;
                File df = new File(dirPath);
                String displayPath = dirPath;
                if (!primaryRootPath.isEmpty() && dirPath.startsWith(primaryRootPath)) {
                    displayPath = dirPath.substring(primaryRootPath.length());
                    if (displayPath.startsWith("/")) displayPath = displayPath.substring(1);
                    if (displayPath.isEmpty()) displayPath = "Dahili Depolama (Kök)";
                }
                try {
                    JSONObject fObj = new JSONObject();
                    fObj.put("path", dirPath);
                    fObj.put("name", df.getName().isEmpty() ? dirPath : df.getName());
                    fObj.put("displayPath", displayPath);
                    fObj.put("audioCount", counts[0]);
                    fObj.put("lrcCount", counts[1]);
                    foldersArr.put(fObj);
                } catch (Exception ignored) {}
            }

            try {
                result.put("permissionDenied", false);
                result.put("roots", rootsArr);
                result.put("folders", foldersArr);
            } catch (Exception ignored) {}
            return result.toString();
        }

        @JavascriptInterface
        public String listDirectoryChildren(String dirPath) {
            JSONObject result = new JSONObject();
            JSONArray dirsArr = new JSONArray();
            if (!isStorageGranted()) {
                try {
                    result.put("permissionDenied", true);
                    result.put("directories", dirsArr);
                } catch (Exception ignored) {}
                return result.toString();
            }

            File targetDir;
            if (dirPath == null || dirPath.trim().isEmpty()) {
                List<File> roots = collectStorageRoots();
                targetDir = !roots.isEmpty() ? roots.get(0) : Environment.getExternalStorageDirectory();
            } else {
                targetDir = new File(dirPath);
            }

            String currentPath = targetDir != null ? normalizeDirPath(targetDir.getAbsolutePath()) : "";
            String parentPath = (targetDir != null && targetDir.getParentFile() != null)
                    ? normalizeDirPath(targetDir.getParentFile().getAbsolutePath())
                    : "";

            int currentAudioCount = 0;
            if (targetDir != null && targetDir.exists() && targetDir.isDirectory()) {
                File[] children = targetDir.listFiles();
                if (children != null) {
                    List<File> subDirs = new ArrayList<>();
                    for (File child : children) {
                        if (child.isDirectory() && !child.getName().startsWith(".")) {
                            subDirs.add(child);
                        } else if (child.isFile() && isAudioFileName(child.getName())) {
                            currentAudioCount++;
                        }
                    }
                    java.util.Collections.sort(subDirs, (a, b) -> a.getName().compareToIgnoreCase(b.getName()));
                    for (File sub : subDirs) {
                        int directAudio = 0;
                        boolean hasSubdirs = false;
                        File[] grandChildren = sub.listFiles();
                        if (grandChildren != null) {
                            for (File gc : grandChildren) {
                                if (gc.isDirectory() && !gc.getName().startsWith(".")) {
                                    hasSubdirs = true;
                                } else if (gc.isFile() && isAudioFileName(gc.getName())) {
                                    directAudio++;
                                }
                            }
                        }
                        try {
                            JSONObject dObj = new JSONObject();
                            dObj.put("path", normalizeDirPath(sub.getAbsolutePath()));
                            dObj.put("name", sub.getName());
                            dObj.put("hasSubdirs", hasSubdirs);
                            dObj.put("directAudioCount", directAudio);
                            dirsArr.put(dObj);
                        } catch (Exception ignored) {}
                    }
                }
            }

            try {
                result.put("permissionDenied", false);
                result.put("path", currentPath);
                result.put("parentPath", parentPath);
                result.put("currentAudioCount", currentAudioCount);
                result.put("directories", dirsArr);
            } catch (Exception ignored) {}
            return result.toString();
        }

        @JavascriptInterface
        public String scanSpecificFolders(String folderPathsJson, boolean includeSubfolders) {
            JSONObject result = new JSONObject();
            JSONArray audioArr = new JSONArray();
            JSONArray lrcArr = new JSONArray();
            Map<String, JSONObject> audioByPath = new LinkedHashMap<>();
            Map<String, JSONObject> lrcByPath = new LinkedHashMap<>();

            if (!isStorageGranted()) {
                try {
                    result.put("audio", audioArr);
                    result.put("lyrics", lrcArr);
                } catch (Exception ignored) {}
                return result.toString();
            }

            List<String> selectedDirs = new ArrayList<>();
            try {
                JSONArray arr = new JSONArray(folderPathsJson != null ? folderPathsJson : "[]");
                for (int i = 0; i < arr.length(); i++) {
                    String p = normalizeDirPath(arr.optString(i, ""));
                    if (!p.isEmpty()) selectedDirs.add(p);
                }
            } catch (Exception ignored) {}

            if (selectedDirs.isEmpty()) {
                try {
                    result.put("audio", audioArr);
                    result.put("lyrics", lrcArr);
                } catch (Exception ignored) {}
                return result.toString();
            }

            ContentResolver cr = getContentResolver();

            // Layer 1: MediaStore.Audio filtered strictly to selected folder(s)
            try {
                String[] projection = {
                        MediaStore.Audio.Media._ID,
                        MediaStore.Audio.Media.TITLE,
                        MediaStore.Audio.Media.DISPLAY_NAME,
                        MediaStore.Audio.Media.ARTIST,
                        MediaStore.Audio.Media.ALBUM,
                        MediaStore.Audio.Media.DURATION,
                        MediaStore.Audio.Media.DATA,
                        MediaStore.Audio.Media.MIME_TYPE,
                        MediaStore.Audio.Media.SIZE,
                        MediaStore.Audio.Media.ALBUM_ID
                };
                try (Cursor c = cr.query(
                        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                        projection,
                        null,
                        null,
                        MediaStore.Audio.Media.TITLE + " ASC"
                )) {
                    if (c != null) {
                        int idCol = c.getColumnIndex(MediaStore.Audio.Media._ID);
                        int titleCol = c.getColumnIndex(MediaStore.Audio.Media.TITLE);
                        int dispCol = c.getColumnIndex(MediaStore.Audio.Media.DISPLAY_NAME);
                        int artistCol = c.getColumnIndex(MediaStore.Audio.Media.ARTIST);
                        int albumCol = c.getColumnIndex(MediaStore.Audio.Media.ALBUM);
                        int durCol = c.getColumnIndex(MediaStore.Audio.Media.DURATION);
                        int dataCol = c.getColumnIndex(MediaStore.Audio.Media.DATA);
                        int mimeCol = c.getColumnIndex(MediaStore.Audio.Media.MIME_TYPE);
                        int sizeCol = c.getColumnIndex(MediaStore.Audio.Media.SIZE);
                        int albIdCol = c.getColumnIndex(MediaStore.Audio.Media.ALBUM_ID);

                        while (c.moveToNext()) {
                            String audioPath = dataCol >= 0 ? c.getString(dataCol) : "";
                            if (audioPath == null || audioPath.isEmpty()) continue;
                            if (!isFileInsideSelectedFolders(audioPath, selectedDirs, includeSubfolders)) continue;

                            String dispName = dispCol >= 0 ? c.getString(dispCol) : "";
                            String mimeStr = mimeCol >= 0 ? c.getString(mimeCol) : "";
                            if (!isAudioFileName(audioPath) && (mimeStr == null || !mimeStr.startsWith("audio/"))) {
                                continue;
                            }

                            long rowId = idCol >= 0 ? c.getLong(idCol) : 0L;
                            long dur = durCol >= 0 ? c.getLong(durCol) : 0L;
                            long size = sizeCol >= 0 ? c.getLong(sizeCol) : 0L;
                            String cUri = rowId > 0
                                    ? ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, rowId).toString()
                                    : "";

                            String fallbackName = (dispName != null && !dispName.isEmpty())
                                    ? dispName.replaceFirst("\\\\.[^.]+$", "")
                                    : new File(audioPath).getName().replaceFirst("\\\\.[^.]+$", "");
                            String rawTitle = titleCol >= 0 ? c.getString(titleCol) : "";
                            String finalTitle = (rawTitle != null && !rawTitle.trim().isEmpty()) ? rawTitle.trim() : fallbackName;

                            JSONObject item = new JSONObject();
                            item.put("id", String.valueOf(rowId > 0 ? rowId : Math.abs(audioPath.hashCode())));
                            item.put("title", finalTitle);
                            item.put("artist", artistCol >= 0 ? c.getString(artistCol) : "");
                            item.put("album", albumCol >= 0 ? c.getString(albumCol) : "");
                            item.put("durationMs", dur);
                            item.put("path", audioPath);
                            item.put("contentUri", cUri);
                            item.put("mimeType", (mimeStr != null && !mimeStr.isEmpty()) ? mimeStr : "audio/*");
                            item.put("sizeBytes", size);
                            item.put("albumId", albIdCol >= 0 ? String.valueOf(c.getLong(albIdCol)) : "0");
                            audioByPath.put(audioPath.toLowerCase(Locale.ROOT), item);
                        }
                    }
                }
            } catch (Exception ignored) {}

            // Layer 2: Direct filesystem scan strictly inside selected folder(s)
            int[] extraMetaBudget = new int[]{40};
            for (String dirPath : selectedDirs) {
                collectSelectedFolderAudioAndLrc(
                        new File(dirPath),
                        0,
                        includeSubfolders,
                        audioByPath,
                        lrcByPath,
                        extraMetaBudget
                );
            }

            for (JSONObject obj : audioByPath.values()) {
                audioArr.put(obj);
            }
            for (JSONObject obj : lrcByPath.values()) {
                lrcArr.put(obj);
            }

            try {
                result.put("audio", audioArr);
                result.put("lyrics", lrcArr);
            } catch (Exception ignored) {}
            return result.toString();
        }

        @JavascriptInterface
        public String readLyricText(String filePath) {
            if (filePath == null || filePath.isEmpty()) return "";
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(
                    new InputStreamReader(new FileInputStream(new File(filePath)), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    sb.append(line).append("\\n");
                }
            } catch (Exception ignored) {}
            return sb.toString();
        }

        @JavascriptInterface
        public String extractEmbeddedCoverDataUrl(String filePath) {
            if (filePath == null || filePath.isEmpty() || !isStorageGranted()) return "";
            MediaMetadataRetriever mmr = new MediaMetadataRetriever();
            Bitmap bmp = null;
            try {
                if (filePath.startsWith("content://")) {
                    mmr.setDataSource(MainActivity.this, Uri.parse(filePath));
                } else {
                    try {
                        mmr.setDataSource(filePath);
                    } catch (Exception pathEx) {
                        String resolvedUri = resolveContentUriForPath(filePath);
                        if (resolvedUri.isEmpty()) return "";
                        mmr.setDataSource(MainActivity.this, Uri.parse(resolvedUri));
                    }
                }
                byte[] art = mmr.getEmbeddedPicture();
                if (art == null || art.length == 0) return "";
                bmp = decodeSampledBitmapFromBytes(art, 512);
                if (bmp == null) return "";
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                bmp.compress(Bitmap.CompressFormat.JPEG, 85, baos);
                return "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            } catch (Throwable ignored) {
                return "";
            } finally {
                if (bmp != null) {
                    try { bmp.recycle(); } catch (Throwable ignored) {}
                }
                try { mmr.release(); } catch (Throwable ignored) {}
            }
        }

        private String httpGetString(String targetUrl) {
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(targetUrl).openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(4500);
                conn.setReadTimeout(4500);
                conn.setRequestProperty("Accept", "application/json");
                conn.setRequestProperty("User-Agent", "AuraSubPlayer/1.0 Android");
                if (conn.getResponseCode() != 200) return "";
                try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                    StringBuilder sb = new StringBuilder();
                    String line;
                    while ((line = br.readLine()) != null) {
                        sb.append(line);
                    }
                    return sb.toString();
                }
            } catch (Exception ignored) {
                return "";
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        private String queryItunesNative(String query, String country) {
            try {
                String encoded = URLEncoder.encode(query, "UTF-8");
                String url = "https://itunes.apple.com/search?term=" + encoded + "&entity=song&limit=5"
                        + (country != null && !country.isEmpty() ? "&country=" + country : "");
                String body = httpGetString(url);
                if (body.isEmpty()) return "";
                JSONObject json = new JSONObject(body);
                JSONArray results = json.optJSONArray("results");
                if (results == null || results.length() == 0) return "";
                JSONObject first = results.optJSONObject(0);
                if (first == null) return "";
                String art100 = first.optString("artworkUrl100", first.optString("artworkUrl60", ""));
                if (art100.isEmpty()) return "";
                String artHiRes = art100
                        .replace("/100x100bb.jpg", "/1000x1000bb.jpg")
                        .replace("/60x60bb.jpg", "/1000x1000bb.jpg")
                        .replace("/100x100bb.png", "/1000x1000bb.png");
                JSONObject out = new JSONObject();
                out.put("coverUrl", artHiRes);
                out.put("artist", first.optString("artistName", ""));
                out.put("album", first.optString("collectionName", ""));
                out.put("title", first.optString("trackName", ""));
                return out.toString();
            } catch (Exception ignored) {
                return "";
            }
        }

        private String queryDeezerNative(String query) {
            try {
                String encoded = URLEncoder.encode(query, "UTF-8");
                String url = "https://api.deezer.com/search?q=" + encoded + "&limit=5";
                String body = httpGetString(url);
                if (body.isEmpty()) return "";
                JSONObject json = new JSONObject(body);
                JSONArray data = json.optJSONArray("data");
                if (data == null || data.length() == 0) return "";
                JSONObject first = data.optJSONObject(0);
                if (first == null) return "";
                JSONObject albumObj = first.optJSONObject("album");
                JSONObject artistObj = first.optJSONObject("artist");
                String cover = "";
                if (albumObj != null) {
                    cover = albumObj.optString("cover_xl", albumObj.optString("cover_big", albumObj.optString("cover_medium", "")));
                }
                if (cover.isEmpty()) return "";
                JSONObject out = new JSONObject();
                out.put("coverUrl", cover);
                out.put("artist", artistObj != null ? artistObj.optString("name", "") : "");
                out.put("album", albumObj != null ? albumObj.optString("title", "") : "");
                out.put("title", first.optString("title", ""));
                return out.toString();
            } catch (Exception ignored) {
                return "";
            }
        }

        @JavascriptInterface
        public String fetchOnlineCoverNative(String title, String artist) {
            String safeTitle = title != null ? title.trim() : "";
            String safeArtist = artist != null ? artist.trim() : "";
            if (safeTitle.isEmpty()) return "";

            String combined = safeArtist.isEmpty() ? safeTitle : (safeArtist + " " + safeTitle);
            String res = queryItunesNative(combined, "tr");
            if (!res.isEmpty()) return res;

            res = queryItunesNative(combined, "");
            if (!res.isEmpty()) return res;

            res = queryDeezerNative(combined);
            if (!res.isEmpty()) return res;

            if (!safeArtist.isEmpty()) {
                res = queryItunesNative(safeTitle, "tr");
                if (!res.isEmpty()) return res;
                res = queryDeezerNative(safeTitle);
                if (!res.isEmpty()) return res;
            }
            return "";
        }

        @JavascriptInterface
        public void setSystemBarTheme(final boolean isLight) {
            runOnUiThread(() -> applySystemBarTheme(isLight));
        }

        @JavascriptInterface
        public boolean saveNativeLibraryJson(final String json) {
            if (json == null) return false;
            new Thread(() -> {
                synchronized (libraryFileLock) {
                    try {
                        File target = new File(getFilesDir(), "aurasub_library.json");
                        File tmp = new File(getFilesDir(), "aurasub_library.json.tmp");
                        try (FileOutputStream fos = new FileOutputStream(tmp)) {
                            fos.write(json.getBytes(StandardCharsets.UTF_8));
                        }
                        if (!tmp.renameTo(target)) {
                            try (FileOutputStream fos2 = new FileOutputStream(target)) {
                                fos2.write(json.getBytes(StandardCharsets.UTF_8));
                            }
                            tmp.delete();
                        }
                    } catch (Throwable ignored) {}
                }
            }, "AuraSub-SaveLib").start();
            return true;
        }

        @JavascriptInterface
        public String loadNativeLibraryJson() {
            synchronized (libraryFileLock) {
                File target = new File(getFilesDir(), "aurasub_library.json");
                if (!target.exists() || !target.isFile()) return "";
                try (FileInputStream fis = new FileInputStream(target);
                     ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                    byte[] buf = new byte[16384];
                    int read;
                    while ((read = fis.read(buf)) != -1) {
                        baos.write(buf, 0, read);
                    }
                    return new String(baos.toByteArray(), StandardCharsets.UTF_8);
                } catch (Throwable ignored) {
                    return "";
                }
            }
        }
    }
}
`;

const playbackServiceJava = `package app.aurasub.hiresplayer;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

public class AuraPlaybackService extends Service {
    private static final String CHANNEL_ID = "aurasub_playback_channel";
    private static final int NOTIFICATION_ID = 2026;
    private PowerManager.WakeLock wakeLock = null;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "AURA Hi RES Müzik Çalar",
                    NotificationManager.IMPORTANCE_LOW
            );
            ch.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && intent.getAction() != null) {
            String action = intent.getAction();
            if ("app.aurasub.hiresplayer.ACTION_PREV".equals(action)
                    || "app.aurasub.hiresplayer.ACTION_PLAY_PAUSE".equals(action)
                    || "app.aurasub.hiresplayer.ACTION_NEXT".equals(action)) {
                MainActivity.dispatchViaMediaSessionOrStatic(action);
                return START_NOT_STICKY;
            } else if ("app.aurasub.hiresplayer.ACTION_CLOSE".equals(action)) {
                releaseWakeLock();
                try {
                    if (Build.VERSION.SDK_INT >= 24) {
                        stopForeground(STOP_FOREGROUND_REMOVE);
                    } else {
                        stopForeground(true);
                    }
                    NotificationManager nm = getSystemService(NotificationManager.class);
                    if (nm != null) {
                        nm.cancel(NOTIFICATION_ID);
                    }
                } catch (Throwable ignored) {}
                MainActivity.closeStaticAppAndStopPlayback();
                stopSelf();
                return START_NOT_STICKY;
            }
        }

        boolean isPlaying = intent != null ? intent.getBooleanExtra("isPlaying", MainActivity.sharedIsPlaying) : MainActivity.sharedIsPlaying;
        String title = intent != null && intent.getStringExtra("title") != null
                ? intent.getStringExtra("title") : MainActivity.sharedTitle;
        String artist = intent != null && intent.getStringExtra("artist") != null
                ? intent.getStringExtra("artist") : MainActivity.sharedArtist;
        String spec = intent != null && intent.getStringExtra("spec") != null
                ? intent.getStringExtra("spec") : MainActivity.sharedSpec;

        boolean trackChanged = intent != null && intent.getBooleanExtra("trackChanged", false);
        try {
            Notification mediaNotif = MainActivity.buildPlaybackNotification(
                    this,
                    title,
                    artist,
                    spec,
                    isPlaying,
                    MainActivity.sharedArtwork,
                    MainActivity.sharedSessionToken
            );

            if (isPlaying) {
                if (Build.VERSION.SDK_INT >= 29) {
                    startForeground(NOTIFICATION_ID, mediaNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                } else {
                    startForeground(NOTIFICATION_ID, mediaNotif);
                }
                acquireWakeLock(trackChanged);
            } else {
                releaseWakeLock();
                if (Build.VERSION.SDK_INT >= 24) {
                    stopForeground(STOP_FOREGROUND_DETACH);
                } else {
                    stopForeground(false);
                }
                NotificationManager nm = getSystemService(NotificationManager.class);
                if (nm != null) {
                    nm.notify(NOTIFICATION_ID, mediaNotif);
                }
            }
        } catch (Throwable ignored) {}

        return START_NOT_STICKY;
    }

    private void acquireWakeLock(boolean renew) {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AuraSub:ServiceAudioLock");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null) {
                if (renew && wakeLock.isHeld()) {
                    wakeLock.release();
                }
                if (!wakeLock.isHeld()) {
                    wakeLock.acquire(4 * 60 * 60 * 1000L);
                }
            }
        } catch (Throwable ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Throwable ignored) {}
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        releaseWakeLock();
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        releaseWakeLock();
        super.onDestroy();
    }
}
`;

const javaFilePath = path.join(javaDir, 'MainActivity.java');
fs.writeFileSync(javaFilePath, mainActivityJava, 'utf8');
const serviceFilePath = path.join(javaDir, 'AuraPlaybackService.java');
fs.writeFileSync(serviceFilePath, playbackServiceJava, 'utf8');

const widgetCommandReceiverJava = `package app.aurasub.hiresplayer;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class AuraSubWidgetCommandReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        if (!AuraSubWidgetProvider.ACTION_WIDGET_COMMAND.equals(intent.getAction())) return;
        String command = intent.getStringExtra(AuraSubWidgetProvider.EXTRA_COMMAND);
        if (command == null || command.isEmpty()) return;
        MainActivity.dispatchWidgetCommand(context, command);
    }
}
`;

const widgetProviderJava = `package app.aurasub.hiresplayer;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Build;
import android.widget.RemoteViews;

import java.io.File;
import java.io.FileOutputStream;

public class AuraSubWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_WIDGET_COMMAND = "app.aurasub.hiresplayer.ACTION_WIDGET_COMMAND";
    public static final String EXTRA_COMMAND = "command";
    private static final String PREFS_NAME = "aurasub_widget_prefs";
    private static final String KEY_TITLE = "title";
    private static final String KEY_ARTIST = "artist";
    private static final String CACHE_FILE_NAME = "aurasub_widget_art.jpg";
    private static final int ART_TARGET_PX = 220;
    private static final float ART_CORNER_PX = 30f;

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (context == null || appWidgetManager == null || appWidgetIds == null) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String fallbackTitle = prefs.getString(KEY_TITLE, "AURA Hi RES Müzik Çalar");
        String fallbackArtist = prefs.getString(KEY_ARTIST, "Hi-Res Audio");
        String title = (MainActivity.sharedTitle != null && !MainActivity.sharedTitle.isEmpty())
                ? MainActivity.sharedTitle
                : fallbackTitle;
        String artist = (MainActivity.sharedArtist != null && !MainActivity.sharedArtist.isEmpty())
                ? MainActivity.sharedArtist
                : fallbackArtist;
        boolean isPlaying = MainActivity.activeInstance != null && MainActivity.sharedIsPlaying;
        Bitmap art = resolveBestBitmap(context, MainActivity.sharedArtwork);
        RemoteViews views = buildRemoteViews(context, title, artist, isPlaying, art);
        for (int appWidgetId : appWidgetIds) {
            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }

    public static void updateWidgetState(Context context, String title, String artist, boolean isPlaying) {
        updateWidgetState(context, title, artist, isPlaying, MainActivity.sharedArtwork, false);
    }

    public static void updateWidgetState(
            Context context,
            String title,
            String artist,
            boolean isPlaying,
            Bitmap artwork,
            boolean clearCachedArt
    ) {
        if (context == null) return;
        String safeTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "AURA Hi RES Müzik Çalar";
        String safeArtist = (artist != null && !artist.trim().isEmpty()) ? artist.trim() : "Hi-Res Audio";

        try {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_TITLE, safeTitle)
                    .putString(KEY_ARTIST, safeArtist)
                    .apply();
        } catch (Throwable ignored) {}

        if (clearCachedArt) {
            deleteCachedArtFile(context);
        } else if (artwork != null && !artwork.isRecycled()) {
            persistArtFileAsync(context.getApplicationContext(), artwork);
        }

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;
        ComponentName provider = new ComponentName(context, AuraSubWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(provider);
        if (ids == null || ids.length == 0) return;

        Bitmap resolvedArt = clearCachedArt ? null : resolveBestBitmap(context, artwork);
        RemoteViews views = buildRemoteViews(context, safeTitle, safeArtist, isPlaying, resolvedArt);
        for (int id : ids) {
            manager.updateAppWidget(id, views);
        }
    }

    private static Bitmap resolveBestBitmap(Context context, Bitmap candidate) {
        if (candidate != null && !candidate.isRecycled()) {
            return candidate;
        }
        try {
            File f = new File(context.getFilesDir(), CACHE_FILE_NAME);
            if (f.exists() && f.isFile() && f.length() > 0) {
                return BitmapFactory.decodeFile(f.getAbsolutePath());
            }
        } catch (Throwable ignored) {}
        return null;
    }

    private static void deleteCachedArtFile(Context context) {
        try {
            File f = new File(context.getFilesDir(), CACHE_FILE_NAME);
            if (f.exists()) {
                f.delete();
            }
        } catch (Throwable ignored) {}
    }

    private static void persistArtFileAsync(Context appCtx, Bitmap source) {
        final Bitmap rounded = createRoundedCoverBitmap(source);
        if (rounded == null) return;
        new Thread(() -> {
            File target = new File(appCtx.getFilesDir(), CACHE_FILE_NAME);
            try (FileOutputStream fos = new FileOutputStream(target)) {
                rounded.compress(Bitmap.CompressFormat.JPEG, 90, fos);
            } catch (Throwable ignored) {
            } finally {
                try { rounded.recycle(); } catch (Throwable ignored) {}
            }
        }, "AuraSub-WidgetCache").start();
    }

    private static Bitmap createRoundedCoverBitmap(Bitmap source) {
        if (source == null || source.isRecycled() || source.getWidth() <= 0 || source.getHeight() <= 0) {
            return null;
        }
        try {
            int sw = source.getWidth();
            int sh = source.getHeight();
            int cropSize = Math.min(sw, sh);
            int cropX = Math.max(0, (sw - cropSize) / 2);
            int cropY = Math.max(0, (sh - cropSize) / 2);

            Bitmap square = Bitmap.createBitmap(source, cropX, cropY, cropSize, cropSize);
            Bitmap scaled = (cropSize == ART_TARGET_PX)
                    ? square
                    : Bitmap.createScaledBitmap(square, ART_TARGET_PX, ART_TARGET_PX, true);
            if (scaled != square && square != source) {
                square.recycle();
            }

            Bitmap output = Bitmap.createBitmap(ART_TARGET_PX, ART_TARGET_PX, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(output);
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            paint.setShader(new BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
            RectF rect = new RectF(0f, 0f, ART_TARGET_PX, ART_TARGET_PX);
            canvas.drawRoundRect(rect, ART_CORNER_PX, ART_CORNER_PX, paint);

            if (scaled != source) {
                scaled.recycle();
            }
            return output;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static PendingIntent buildOpenAppIntent(Context context) {
        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        int flags = Build.VERSION.SDK_INT >= 23
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
        return PendingIntent.getActivity(context, 200, launchIntent, flags);
    }

    private static PendingIntent buildCommandIntent(Context context, String command, int requestCode) {
        Intent intent = new Intent(context, AuraSubWidgetCommandReceiver.class);
        intent.setAction(ACTION_WIDGET_COMMAND);
        intent.putExtra(EXTRA_COMMAND, command);
        int flags = Build.VERSION.SDK_INT >= 23
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
        return PendingIntent.getBroadcast(context, requestCode, intent, flags);
    }

    private static RemoteViews buildRemoteViews(
            Context context,
            String title,
            String artist,
            boolean isPlaying,
            Bitmap artwork
    ) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_aurasub_player);
        views.setTextViewText(R.id.widget_track_title, title);
        views.setTextViewText(R.id.widget_track_artist, artist);
        views.setImageViewResource(
                R.id.widget_btn_play_pause,
                isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play
        );

        Bitmap roundedArt = createRoundedCoverBitmap(artwork);
        if (roundedArt != null) {
            views.setImageViewBitmap(R.id.widget_album_art, roundedArt);
        } else {
            views.setImageViewResource(R.id.widget_album_art, R.drawable.ic_widget_cover_placeholder);
        }

        PendingIntent openAppPi = buildOpenAppIntent(context);
        views.setOnClickPendingIntent(R.id.widget_art_container, openAppPi);
        views.setOnClickPendingIntent(R.id.widget_info_container, openAppPi);

        views.setOnClickPendingIntent(R.id.widget_btn_prev, buildCommandIntent(context, "prev", 201));
        views.setOnClickPendingIntent(R.id.widget_btn_play_pause, buildCommandIntent(context, "toggle", 202));
        views.setOnClickPendingIntent(R.id.widget_btn_next, buildCommandIntent(context, "next", 203));
        return views;
    }
}
`;

fs.writeFileSync(path.join(javaDir, 'AuraSubWidgetCommandReceiver.java'), widgetCommandReceiverJava, 'utf8');
fs.writeFileSync(path.join(javaDir, 'AuraSubWidgetProvider.java'), widgetProviderJava, 'utf8');

const resDir = path.join('android', 'app', 'src', 'main', 'res');
const drawableDir = path.join(resDir, 'drawable');
const layoutDir = path.join(resDir, 'layout');
const xmlDir = path.join(resDir, 'xml');
fs.mkdirSync(drawableDir, { recursive: true });
fs.mkdirSync(layoutDir, { recursive: true });
fs.mkdirSync(xmlDir, { recursive: true });

fs.writeFileSync(
  path.join(drawableDir, 'widget_aurasub_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:angle="135"
        android:startColor="#F2141821"
        android:endColor="#F20B0D12" />
    <corners android:radius="24dp" />
    <stroke android:width="1dp" android:color="#2EFFFFFF" />
</shape>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'widget_aurasub_cover_bg.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:angle="135"
        android:startColor="#FF231B12"
        android:endColor="#FF12151E" />
    <corners android:radius="14dp" />
    <stroke android:width="1dp" android:color="#3AF59E0B" />
</shape>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'widget_aurasub_button.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#1AFFFFFF" />
    <stroke android:width="1dp" android:color="#2EFFFFFF" />
</shape>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'widget_aurasub_play_button.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#33F59E0B" />
    <stroke android:width="1.25dp" android:color="#AAF59E0B" />
</shape>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(drawableDir, 'ic_widget_cover_placeholder.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="86dp"
    android:height="86dp"
    android:viewportWidth="86"
    android:viewportHeight="86">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#3AF59E0B"
        android:strokeWidth="2"
        android:pathData="M43,19 A24,24 0 1,0 43,67 A24,24 0 1,0 43,19 Z" />
    <path
        android:fillColor="#F59E0B"
        android:pathData="M48,26 L48,47.2 C46.8,46.4 45.2,46 43.5,46 C39.4,46 36,49.1 36,53 C36,56.9 39.4,60 43.5,60 C47.6,60 51,56.9 51,53 L51,33 L58,35 L58,29 L48,26 Z" />
</vector>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(layoutDir, 'widget_aurasub_player.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_aurasub_background"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:padding="12dp">

    <FrameLayout
        android:id="@+id/widget_art_container"
        android:layout_width="86dp"
        android:layout_height="86dp"
        android:layout_marginEnd="12dp"
        android:background="@drawable/widget_aurasub_cover_bg">

        <ImageView
            android:id="@+id/widget_album_art"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:contentDescription="@string/widget_aurasub_cover_desc"
            android:scaleType="centerCrop"
            android:src="@drawable/ic_widget_cover_placeholder" />
    </FrameLayout>

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:gravity="center_vertical"
        android:orientation="vertical">

        <LinearLayout
            android:id="@+id/widget_info_container"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="vertical">

            <TextView
                android:id="@+id/widget_brand_tag"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:letterSpacing="0.1"
                android:maxLines="1"
                android:text="AURA HI-RES"
                android:textColor="#FBBF24"
                android:textSize="9sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_track_title"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="1dp"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="AURA Hi RES Müzik Çalar"
                android:textColor="#FFFFFF"
                android:textSize="15sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_track_artist"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="1dp"
                android:ellipsize="end"
                android:maxLines="1"
                android:text="Hi-Res Audio"
                android:textColor="#B8C0CC"
                android:textSize="12sp" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <ImageButton
                android:id="@+id/widget_btn_prev"
                android:layout_width="38dp"
                android:layout_height="38dp"
                android:background="@drawable/widget_aurasub_button"
                android:contentDescription="@string/widget_aurasub_prev"
                android:padding="9dp"
                android:scaleType="centerInside"
                android:src="@android:drawable/ic_media_previous"
                android:tint="#F3F4F6" />

            <ImageButton
                android:id="@+id/widget_btn_play_pause"
                android:layout_width="44dp"
                android:layout_height="44dp"
                android:layout_marginStart="10dp"
                android:layout_marginEnd="10dp"
                android:background="@drawable/widget_aurasub_play_button"
                android:contentDescription="@string/widget_aurasub_play_pause"
                android:padding="10dp"
                android:scaleType="centerInside"
                android:src="@android:drawable/ic_media_play"
                android:tint="#FFFFFF" />

            <ImageButton
                android:id="@+id/widget_btn_next"
                android:layout_width="38dp"
                android:layout_height="38dp"
                android:background="@drawable/widget_aurasub_button"
                android:contentDescription="@string/widget_aurasub_next"
                android:padding="9dp"
                android:scaleType="centerInside"
                android:src="@android:drawable/ic_media_next"
                android:tint="#F3F4F6" />
        </LinearLayout>
    </LinearLayout>
</LinearLayout>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(xmlDir, 'aurasub_widget_info.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="96dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:minResizeWidth="180dp"
    android:minResizeHeight="72dp"
    android:maxResizeWidth="520dp"
    android:maxResizeHeight="260dp"
    android:updatePeriodMillis="0"
    android:initialLayout="@layout/widget_aurasub_player"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_aurasub_description" />
`,
  'utf8'
);

console.log('Successfully generated native MainActivity.java, AuraPlaybackService.java, and AURA Home Widget resources at:', javaDir);
