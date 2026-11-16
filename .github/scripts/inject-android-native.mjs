import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');

if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const permissionsBlock = [
    '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
    '    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
    '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />',
    '    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />',
    '    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
    '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
    '    <uses-permission android:name="android.permission.WAKE_LOCK" />',
  ].join('\n');

  if (!manifest.includes('android.permission.POST_NOTIFICATIONS')) {
    manifest = manifest.replace('<application', `${permissionsBlock}\n    <application`);
  }
  if (!manifest.includes('android:requestLegacyExternalStorage')) {
    manifest = manifest.replace(/<application\b/, '<application android:requestLegacyExternalStorage="true"');
  }
  if (!manifest.includes('android:largeHeap')) {
    manifest = manifest.replace(/<application\b/, '<application android:largeHeap="true"');
  }
  if (!manifest.includes('AuraPlaybackService')) {
    manifest = manifest.replace(
      '</application>',
      '    <service android:name=".AuraPlaybackService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n    </application>'
    );
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml with largeHeap, AuraPlaybackService, audio, storage, bluetooth & notification permissions.');
}

const stringsXmlPath = path.join('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
if (fs.existsSync(stringsXmlPath)) {
  let stringsXml = fs.readFileSync(stringsXmlPath, 'utf8');
  stringsXml = stringsXml
    .replace(/<string name="app_name">.*?<\/string>/g, '<string name="app_name">AURA Hi RES Müzik Çalar</string>')
    .replace(/<string name="title_activity_main">.*?<\/string>/g, '<string name="title_activity_main">AURA Hi RES Müzik Çalar</string>');
  fs.writeFileSync(stringsXmlPath, stringsXml, 'utf8');
  console.log('Updated Android strings.xml app_name to AURA Hi RES Müzik Çalar.');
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
import android.os.IBinder;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.util.Base64;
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
import java.lang.reflect.Method;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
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

public class MainActivity extends BridgeActivity {
    private static final String CHANNEL_ID = "aurasub_playback_channel";
    private static final int NOTIFICATION_ID = 2026;
    private static final int REQ_ALL_PERMS = 1001;
    private static final int REQ_NOTIF_PERM = 1002;
    private static final int REQ_STORAGE_PERM = 1003;

    private static final String ACTION_MEDIA_PREV = "app.aurasub.hiresplayer.ACTION_PREV";
    private static final String ACTION_MEDIA_PLAY_PAUSE = "app.aurasub.hiresplayer.ACTION_PLAY_PAUSE";
    private static final String ACTION_MEDIA_NEXT = "app.aurasub.hiresplayer.ACTION_NEXT";

    public static volatile MainActivity activeInstance = null;
    public static volatile MediaSession.Token sharedSessionToken = null;
    public static volatile String sharedTitle = "AURA Hi RES Müzik Çalar";
    public static volatile String sharedArtist = "Hi-Res Audio";
    public static volatile String sharedSpec = "24-Bit Lossless";
    public static volatile boolean sharedIsPlaying = false;
    public static volatile Bitmap sharedArtwork = null;

    private volatile BluetoothA2dp mBluetoothA2dp = null;
    private BluetoothAdapter mBluetoothAdapter = null;
    private MediaSession mediaSession = null;
    private BroadcastReceiver mediaActionReceiver = null;
    private volatile String cachedCoverUrl = "";
    private volatile Bitmap cachedCoverBitmap = null;
    private final Object libraryFileLock = new Object();
    private final Object dspLock = new Object();
    private PowerManager.WakeLock playbackWakeLock = null;
    private AudioFocusRequest activeAudioFocusRequest = null;
    private final AudioManager.OnAudioFocusChangeListener audioFocusChangeListener = focusChange -> {
        // Keep playback uninterrupted on transient ducks; handle permanent loss gracefully if needed
    };

    // Native Direct AudioTrack Bypass Player State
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
    private volatile int nativeChannels = 2;
    private volatile int nativePcmBits = 16;
    private volatile String nativeActiveDeviceName = "Android AudioTrack";
    private volatile String nativeActiveDeviceType = "Sistem Çıkışı";
    private volatile boolean nativeDirectBypassActive = true;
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
    private final float[] meterSpectrum = new float[32];

    // Native Real-Time DSP Engine State (Subwoofer, Dynamic Bass, 10-Band EQ, PreAmp, Limiter)
    private static final double[] EQ_FREQS = {31.0, 63.0, 125.0, 250.0, 500.0, 1000.0, 2000.0, 4000.0, 8000.0, 16000.0};
    private volatile boolean dspSubEnabled = true;
    private volatile double dspSubGainDb = 8.0;
    private volatile double dspCutoffHz = 80.0;
    private volatile double dspResonanceQ = 1.1;
    private volatile boolean dspPhaseInvert = false;
    private volatile boolean dspDynamicBassEnabled = true;
    private volatile double dspDynamicBassLevel = 6.0;
    private volatile double dspDynamicBassPunch = 65.0;
    private volatile double dspDynamicThresholdDb = -18.0;
    private volatile double dspPreAmpDb = 0.0;
    private volatile boolean dspLimiterEnabled = true;
    private final double[] dspEqGains = new double[10];
    private volatile boolean dspDirty = true;

    private int dspLastSampleRate = 0;
    private final Biquad dspSubLp1 = new Biquad();
    private final Biquad dspSubLp2 = new Biquad();
    private final Biquad[] dspEqBiquads = new Biquad[10];
    private double dspDynEnv = 0.0;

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
            for (Biquad bq : dspEqBiquads) {
                bq.reset();
            }
            dspDynEnv = 0.0;
            lastSubBranchRms = 0f;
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

    private void processPcmWithDsp(byte[] pcm, int sizeBytes, int channels, int encoding, int sampleRate) {
        if (pcm == null || sizeBytes <= 0 || channels <= 0) return;
        refreshDspCoefficientsIfNeeded(sampleRate);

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

        final boolean isFloat = (encoding == AudioFormat.ENCODING_PCM_FLOAT);
        final int bytesPerSample = isFloat ? 4 : 2;
        final int bytesPerFrame = channels * bytesPerSample;
        if (bytesPerFrame <= 0) return;
        final int frameCount = sizeBytes / bytesPerFrame;
        if (frameCount <= 0) return;

        ByteBuffer bb = ByteBuffer.wrap(pcm, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
        double subSqSum = 0.0;

        for (int f = 0; f < frameCount; f++) {
            int base = f * bytesPerFrame;
            double inL;
            double inR;

            if (isFloat) {
                inL = bb.getFloat(base);
                inR = channels > 1 ? bb.getFloat(base + 4) : inL;
            } else {
                inL = bb.getShort(base) / 32768.0;
                inR = channels > 1 ? (bb.getShort(base + 2) / 32768.0) : inL;
            }

            double eqL = inL * preAmpLin;
            double eqR = inR * preAmpLin;
            for (int b = 0; b < 10; b++) {
                Biquad bq = dspEqBiquads[b];
                eqL = bq.processL(eqL);
                if (channels > 1) {
                    eqR = bq.processR(eqR);
                } else {
                    eqR = eqL;
                }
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

            if (limiterOn) {
                double aL = Math.abs(outL);
                if (aL > 0.85) {
                    outL = Math.signum(outL) * (0.85 + 0.14 * Math.tanh((aL - 0.85) / 0.15));
                }
                double aR = Math.abs(outR);
                if (aR > 0.85) {
                    outR = Math.signum(outR) * (0.85 + 0.14 * Math.tanh((aR - 0.85) / 0.15));
                }
            }

            outL = Math.max(-0.999, Math.min(0.999, outL));
            outR = Math.max(-0.999, Math.min(0.999, outR));

            if (isFloat) {
                bb.putFloat(base, (float) outL);
                if (channels > 1) {
                    bb.putFloat(base + 4, (float) outR);
                }
            } else {
                short sL = (short) Math.max(-32768, Math.min(32767, Math.round(outL * 32767.0)));
                bb.putShort(base, sL);
                if (channels > 1) {
                    short sR = (short) Math.max(-32768, Math.min(32767, Math.round(outR * 32767.0)));
                    bb.putShort(base + 2, sR);
                }
            }
        }

        lastSubBranchRms = subOn ? (float) Math.min(1.2, Math.sqrt(subSqSum / frameCount)) : 0f;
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
    }

    private synchronized void updatePlaybackWakeLock(boolean active) {
        try {
            if (active) {
                if (playbackWakeLock == null) {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null) {
                        playbackWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AuraSub:AudioPlaybackLock");
                        playbackWakeLock.setReferenceCounted(false);
                    }
                }
                if (playbackWakeLock != null && !playbackWakeLock.isHeld()) {
                    playbackWakeLock.acquire(4 * 60 * 60 * 1000L);
                }
            } else {
                if (playbackWakeLock != null && playbackWakeLock.isHeld()) {
                    playbackWakeLock.release();
                }
            }
        } catch (Throwable ignored) {}
    }

    private void updateForegroundPlaybackService(boolean isPlaying, String title, String artist, String spec) {
        try {
            Intent svc = new Intent(MainActivity.this, AuraPlaybackService.class);
            svc.putExtra("isPlaying", isPlaying);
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
        }
    }

    @Override
    public void onDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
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
                    }
                }
            };
            IntentFilter filter = new IntentFilter();
            filter.addAction(ACTION_MEDIA_PREV);
            filter.addAction(ACTION_MEDIA_PLAY_PAUSE);
            filter.addAction(ACTION_MEDIA_NEXT);
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(mediaActionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(mediaActionReceiver, filter);
            }
        } catch (Exception ignored) {}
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

    private Bitmap resolveArtworkBitmap(String coverUrl) {
        if (coverUrl != null && !coverUrl.isEmpty() && coverUrl.equals(cachedCoverUrl) && cachedCoverBitmap != null) {
            return cachedCoverBitmap;
        }
        Bitmap loaded = null;
        if (coverUrl != null && !coverUrl.isEmpty() && !coverUrl.startsWith("data:image/svg")) {
            try {
                if (coverUrl.startsWith("content://")) {
                    try (InputStream is = getContentResolver().openInputStream(Uri.parse(coverUrl))) {
                        loaded = decodeStreamBytesSafe(is, 6 * 1024 * 1024);
                    }
                } else if (coverUrl.startsWith("http://") || coverUrl.startsWith("https://")) {
                    HttpURLConnection conn = (HttpURLConnection) new URL(coverUrl).openConnection();
                    conn.setConnectTimeout(3000);
                    conn.setReadTimeout(3000);
                    conn.setDoInput(true);
                    conn.connect();
                    try (InputStream is = conn.getInputStream()) {
                        loaded = decodeStreamBytesSafe(is, 6 * 1024 * 1024);
                    }
                    conn.disconnect();
                } else if (coverUrl.startsWith("data:image/")) {
                    int commaIdx = coverUrl.indexOf(',');
                    if (commaIdx > 0 && coverUrl.length() < 4_000_000) {
                        byte[] decoded = Base64.decode(coverUrl.substring(commaIdx + 1), Base64.DEFAULT);
                        loaded = decodeSampledBitmapFromBytes(decoded, 512);
                    }
                }
            } catch (Throwable ignored) {}
        }
        if (loaded == null) {
            try {
                loaded = BitmapFactory.decodeResource(getResources(), getApplicationInfo().icon);
            } catch (Throwable ignored) {}
        }
        if (loaded != null && (loaded.getWidth() > 512 || loaded.getHeight() > 512)) {
            try {
                Bitmap scaled = Bitmap.createScaledBitmap(loaded, 512, 512, true);
                if (scaled != loaded) {
                    loaded.recycle();
                }
                loaded = scaled;
            } catch (Throwable ignored) {}
        }
        if (loaded != null && coverUrl != null) {
            cachedCoverUrl = coverUrl;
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
                .setContentIntent(pendingIntent);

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
        } else {
            builder.addAction(android.R.drawable.ic_media_previous, "Önceki", prevPi);
            builder.addAction(playPauseIcon, playPauseLabel, playPausePi);
            builder.addAction(android.R.drawable.ic_media_next, "Sonraki", nextPi);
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
                    | PlaybackState.ACTION_SEEK_TO;
            PlaybackState state = new PlaybackState.Builder()
                    .setActions(actions)
                    .setState(
                            isPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                            Math.max(0L, positionMs),
                            isPlaying ? 1.0f : 0.0f
                    )
                    .build();
            mediaSession.setPlaybackState(state);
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

        sharedTitle = safeTitle;
        sharedArtist = safeArtist;
        sharedSpec = safeSpec;
        sharedIsPlaying = isPlaying;

        updatePlaybackWakeLock(isPlaying);

        Bitmap immediateArt = (coverUrl != null && !coverUrl.isEmpty() && coverUrl.equals(cachedCoverUrl))
                ? cachedCoverBitmap : null;
        if (immediateArt != null) {
            sharedArtwork = immediateArt;
        }

        if (mediaSession != null) {
            try {
                MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                        .putString(MediaMetadata.METADATA_KEY_TITLE, safeTitle)
                        .putString(MediaMetadata.METADATA_KEY_ARTIST, safeArtist)
                        .putString(MediaMetadata.METADATA_KEY_ALBUM, safeSpec)
                        .putLong(MediaMetadata.METADATA_KEY_DURATION, Math.max(0L, durationMs));
                if (sharedArtwork != null) {
                    metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, sharedArtwork);
                }
                mediaSession.setMetadata(metaBuilder.build());
                mediaSession.setActive(true);
                sharedSessionToken = mediaSession.getSessionToken();
                updateMediaSessionState(positionMs, durationMs, isPlaying);
            } catch (Exception ignored) {}
        }

        updateForegroundPlaybackService(isPlaying, safeTitle, safeArtist, safeSpec);
        if (!isNotificationGranted()) return;

        // Post immediate full MediaStyle notification if cover already cached or unavailable, then refresh artwork async if needed
        final boolean needAsyncArt = coverUrl != null && !coverUrl.isEmpty()
                && !coverUrl.startsWith("data:image/svg")
                && !coverUrl.equals(cachedCoverUrl);

        if (!needAsyncArt) {
            runOnUiThread(() -> {
                try {
                    Notification notif = buildPlaybackNotification(
                            MainActivity.this, safeTitle, safeArtist, safeSpec, isPlaying, sharedArtwork, sharedSessionToken
                    );
                    NotificationManagerCompat.from(MainActivity.this).notify(NOTIFICATION_ID, notif);
                } catch (Exception ignored) {}
            });
            return;
        }

        new Thread(() -> {
            Bitmap artwork = resolveArtworkBitmap(coverUrl);
            if (artwork != null) {
                sharedArtwork = artwork;
            }
            runOnUiThread(() -> {
                try {
                    if (mediaSession != null && artwork != null) {
                        MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                                .putString(MediaMetadata.METADATA_KEY_TITLE, safeTitle)
                                .putString(MediaMetadata.METADATA_KEY_ARTIST, safeArtist)
                                .putString(MediaMetadata.METADATA_KEY_ALBUM, safeSpec)
                                .putLong(MediaMetadata.METADATA_KEY_DURATION, Math.max(0L, durationMs))
                                .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artwork);
                        mediaSession.setMetadata(metaBuilder.build());
                    }
                    Notification notif = buildPlaybackNotification(
                            MainActivity.this, safeTitle, safeArtist, safeSpec, sharedIsPlaying, artwork, sharedSessionToken
                    );
                    NotificationManagerCompat.from(MainActivity.this).notify(NOTIFICATION_ID, notif);
                } catch (Exception ignored) {}
            });
        }, "AuraSub-NotifArt").start();
    }

    private void initBluetoothProfileProxy() {
        try {
            BluetoothManager bm = (BluetoothManager) getSystemService(Context.BLUETOOTH_SERVICE);
            mBluetoothAdapter = bm != null ? bm.getAdapter() : BluetoothAdapter.getDefaultAdapter();
            if (mBluetoothAdapter != null && mBluetoothAdapter.isEnabled()) {
                mBluetoothAdapter.getProfileProxy(this, new BluetoothProfile.ServiceListener() {
                    @Override
                    public void onServiceConnected(int profile, BluetoothProfile proxy) {
                        if (profile == BluetoothProfile.A2DP && proxy instanceof BluetoothA2dp) {
                            mBluetoothA2dp = (BluetoothA2dp) proxy;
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
        } catch (Exception ignored) {}
    }

    private boolean isBluetoothConnectGranted() {
        if (Build.VERSION.SDK_INT >= 31) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT)
                    == PackageManager.PERMISSION_GRANTED;
        }
        return true;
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
        abandonNativeAudioFocus();
        resetMeters();
    }

    private void resetMeters() {
        meterLeftRms = 0f;
        meterRightRms = 0f;
        meterLeftPeak = 0f;
        meterRightPeak = 0f;
        meterSubEnergy = 0f;
        for (int i = 0; i < meterSpectrum.length; i++) {
            meterSpectrum[i] = 0f;
        }
    }

    private void updatePcmTelemetry(byte[] pcm, int sizeBytes, int channels, int encoding) {
        if (pcm == null || sizeBytes <= 0) return;
        double leftSq = 0;
        double rightSq = 0;
        float lPeak = 0;
        float rPeak = 0;
        int samplesCount = 0;

        if (encoding == AudioFormat.ENCODING_PCM_FLOAT) {
            int bytesPerFrame = Math.max(4, channels * 4);
            ByteBuffer bb = ByteBuffer.wrap(pcm, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
            int step = Math.max(1, (sizeBytes / bytesPerFrame) / 128);
            int frameIdx = 0;
            while (bb.remaining() >= bytesPerFrame) {
                float l = bb.getFloat();
                float r = channels > 1 ? bb.getFloat() : l;
                for (int c = 2; c < channels && bb.remaining() >= 4; c++) bb.getFloat();
                if (frameIdx % step == 0) {
                    float al = Math.abs(l);
                    float ar = Math.abs(r);
                    leftSq += al * al;
                    rightSq += ar * ar;
                    if (al > lPeak) lPeak = al;
                    if (ar > rPeak) rPeak = ar;
                    samplesCount++;
                }
                frameIdx++;
            }
        } else {
            // Standard 16-bit PCM
            int bytesPerFrame = Math.max(2, channels * 2);
            ByteBuffer bb = ByteBuffer.wrap(pcm, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
            while (bb.remaining() >= bytesPerFrame) {
                float l = bb.getShort() / 32768.0f;
                float r = channels > 1 ? (bb.getShort() / 32768.0f) : l;
                for (int c = 2; c < channels && bb.remaining() >= 2; c++) bb.getShort();
                float al = Math.abs(l);
                float ar = Math.abs(r);
                leftSq += al * al;
                rightSq += ar * ar;
                if (al > lPeak) lPeak = al;
                if (ar > rPeak) rPeak = ar;
                samplesCount++;
            }
        }

        if (samplesCount > 0) {
            float lRms = (float) Math.sqrt(leftSq / samplesCount);
            float rRms = (float) Math.sqrt(rightSq / samplesCount);
            meterLeftRms = Math.min(1.0f, lRms * 1.45f);
            meterRightRms = Math.min(1.0f, rRms * 1.45f);
            meterLeftPeak = Math.min(1.2f, lPeak);
            meterRightPeak = Math.min(1.2f, rPeak);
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
        public void requestStoragePermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33) {
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.READ_MEDIA_AUDIO},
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
        public void hidePlaybackNotification() {
            updatePlaybackWakeLock(false);
            stopForegroundPlaybackService();
            runOnUiThread(() -> {
                try {
                    NotificationManagerCompat.from(MainActivity.this).cancel(NOTIFICATION_ID);
                } catch (Exception ignored) {}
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

        private int convertPcmToFloat(byte[] src, int sizeBytes, int srcEncoding, int srcChannels, byte[] dstFloat) {
            int outChannels = Math.min(2, Math.max(1, srcChannels));
            if (srcEncoding == AudioFormat.ENCODING_PCM_FLOAT && srcChannels <= 2) {
                System.arraycopy(src, 0, dstFloat, 0, sizeBytes);
                return sizeBytes;
            }
            ByteBuffer dst = ByteBuffer.wrap(dstFloat).order(ByteOrder.LITTLE_ENDIAN);
            int bps = srcEncoding == AudioFormat.ENCODING_PCM_FLOAT || srcEncoding == 22 ? 4 : (srcEncoding == 21 ? 3 : 2);
            int srcFrameBytes = Math.max(bps, srcChannels * bps);
            int frames = sizeBytes / srcFrameBytes;

            if (srcEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
                for (int f = 0; f < frames; f++) {
                    int base = f * srcFrameBytes;
                    dst.putFloat(sbb.getFloat(base));
                    if (outChannels > 1) dst.putFloat(sbb.getFloat(base + 4));
                }
                return frames * outChannels * 4;
            }
            if (srcEncoding == 21) { // AudioFormat.ENCODING_PCM_24BIT_PACKED
                for (int f = 0; f < frames; f++) {
                    int base = f * srcFrameBytes;
                    for (int c = 0; c < outChannels; c++) {
                        int off = base + c * 3;
                        int val = (src[off] & 0xFF) | ((src[off + 1] & 0xFF) << 8) | (src[off + 2] << 16);
                        dst.putFloat(val / 8388608.0f);
                    }
                }
                return frames * outChannels * 4;
            }
            if (srcEncoding == 22) { // AudioFormat.ENCODING_PCM_32BIT
                ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
                for (int f = 0; f < frames; f++) {
                    int base = f * srcFrameBytes;
                    dst.putFloat(sbb.getInt(base) / 2147483648.0f);
                    if (outChannels > 1) dst.putFloat(sbb.getInt(base + 4) / 2147483648.0f);
                }
                return frames * outChannels * 4;
            }
            // Default: AudioFormat.ENCODING_PCM_16BIT
            ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
            for (int f = 0; f < frames; f++) {
                int base = f * srcFrameBytes;
                dst.putFloat(sbb.getShort(base) / 32768.0f);
                if (outChannels > 1) dst.putFloat(sbb.getShort(base + 2) / 32768.0f);
            }
            return frames * outChannels * 4;
        }

        private int convertPcmTo16Bit(byte[] src, int sizeBytes, int srcEncoding, int srcChannels, byte[] dst16) {
            int outChannels = Math.min(2, Math.max(1, srcChannels));
            if (srcEncoding == AudioFormat.ENCODING_PCM_16BIT && srcChannels <= 2) {
                System.arraycopy(src, 0, dst16, 0, sizeBytes);
                return sizeBytes;
            }
            ByteBuffer dst = ByteBuffer.wrap(dst16).order(ByteOrder.LITTLE_ENDIAN);
            int bps = srcEncoding == AudioFormat.ENCODING_PCM_FLOAT || srcEncoding == 22 ? 4 : (srcEncoding == 21 ? 3 : 2);
            int srcFrameBytes = Math.max(bps, srcChannels * bps);
            int frames = sizeBytes / srcFrameBytes;

            if (srcEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
                for (int f = 0; f < frames; f++) {
                    int base = f * srcFrameBytes;
                    for (int c = 0; c < outChannels; c++) {
                        float v = Math.max(-1.0f, Math.min(1.0f, sbb.getFloat(base + c * 4)));
                        dst.putShort((short) Math.round(v * 32767.0f));
                    }
                }
                return frames * outChannels * 2;
            }
            if (srcEncoding == 21) {
                for (int f = 0; f < frames; f++) {
                    int base = f * srcFrameBytes;
                    for (int c = 0; c < outChannels; c++) {
                        int off = base + c * 3;
                        int s = (src[off + 1] & 0xFF) | (src[off + 2] << 8);
                        dst.putShort((short) s);
                    }
                }
                return frames * outChannels * 2;
            }
            if (srcEncoding == 22) {
                ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
                for (int f = 0; f < frames; f++) {
                    int base = f * srcFrameBytes;
                    dst.putShort((short) (sbb.getInt(base) >> 16));
                    if (outChannels > 1) dst.putShort((short) (sbb.getInt(base + 4) >> 16));
                }
                return frames * outChannels * 2;
            }
            // 16-bit with >2 channels
            ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
            for (int f = 0; f < frames; f++) {
                int base = f * srcFrameBytes;
                dst.putShort(sbb.getShort(base));
                if (outChannels > 1) dst.putShort(sbb.getShort(base + 2));
            }
            return frames * outChannels * 2;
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
            nativePaused = false;
            nativeEnded = false;
            usingFallbackMediaPlayer = false;
            pendingSeekSec = -1.0;
            nativeCurrentTimeSec = 0.0;
            nativeDirectBypassActive = bypassMixer;
            nativeActive = true;
            nativePlaying = true;

            final CountDownLatch startupLatch = new CountDownLatch(1);
            final boolean[] startedOk = new boolean[]{false};

            requestNativeAudioFocus();

            Thread worker = new Thread(() -> {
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
                    MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
                    boolean inputDone = false;
                    boolean outputDone = false;
                    byte[] tempBuf = new byte[65536];
                    byte[] dspWorkBuf = new byte[131072];
                    float[] floatWriteBuf = new float[32768];
                    int idleOutputSpin = 0;

                    while (!stopRequested && mySession == playbackSessionSeq && !outputDone) {
                        if (nativePaused) {
                            if (track != null && track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) {
                                try { track.pause(); } catch (Exception ignored) {}
                            }
                            try { Thread.sleep(25); } catch (InterruptedException ignored) { break; }
                            continue;
                        } else if (track != null && track.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) {
                            try { track.play(); } catch (Exception ignored) {}
                        }

                        double seekTarget = pendingSeekSec;
                        if (seekTarget >= 0) {
                            pendingSeekSec = -1.0;
                            extractor.seekTo((long) (seekTarget * 1_000_000.0), MediaExtractor.SEEK_TO_CLOSEST_SYNC);
                            codec.flush();
                            if (track != null) track.flush();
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
                            if (track != null) {
                                try { track.stop(); track.release(); } catch (Exception ignored) {}
                                track = null;
                                currentAudioTrack = null;
                            }
                        } else if (outIdx >= 0) {
                            idleOutputSpin = 0;
                            if (track == null) {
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

                                nativeSampleRate = sr > 0 ? sr : 48000;
                                nativeChannels = Math.max(1, Math.min(2, ch));
                                int channelMask = nativeChannels == 1
                                        ? AudioFormat.CHANNEL_OUT_MONO
                                        : AudioFormat.CHANNEL_OUT_STEREO;

                                AudioAttributes attrs = new AudioAttributes.Builder()
                                        .setUsage(AudioAttributes.USAGE_MEDIA)
                                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                        .build();

                                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                                AudioDeviceInfo prefDev = selectPreferredAudioDevice(am, preferUsb, preferBluetooth);
                                AudioDeviceInfo displayDev = prefDev != null ? prefDev : detectActiveOutputDeviceForDisplay(am);

                                // Only use 32-bit float AudioTrack when an external USB DAC is active or decoder outputs >16-bit PCM directly
                                boolean isUsbActive = prefDev != null && isUsbAudioType(prefDev.getType());
                                boolean wantFloatTrack = isUsbActive
                                        && (bypassMixer || codecPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT || codecPcmEncoding == 21 || codecPcmEncoding == 22);

                                trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                if (wantFloatTrack && Build.VERSION.SDK_INT >= 21) {
                                    int floatMinBuf = AudioTrack.getMinBufferSize(nativeSampleRate, channelMask, AudioFormat.ENCODING_PCM_FLOAT);
                                    if (floatMinBuf > 0) {
                                        try {
                                            AudioFormat floatAf = new AudioFormat.Builder()
                                                    .setSampleRate(nativeSampleRate)
                                                    .setChannelMask(channelMask)
                                                    .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                                                    .build();
                                            track = new AudioTrack(
                                                    attrs,
                                                    floatAf,
                                                    Math.max(floatMinBuf * 2, 32768),
                                                    AudioTrack.MODE_STREAM,
                                                    AudioManager.AUDIO_SESSION_ID_GENERATE
                                            );
                                            if (track.getState() == AudioTrack.STATE_INITIALIZED) {
                                                trackPcmEncoding = AudioFormat.ENCODING_PCM_FLOAT;
                                            } else {
                                                try { track.release(); } catch (Exception ignored) {}
                                                track = null;
                                            }
                                        } catch (Exception ignored) {
                                            track = null;
                                        }
                                    }
                                }

                                if (track == null) {
                                    trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                    int minBuf = AudioTrack.getMinBufferSize(nativeSampleRate, channelMask, trackPcmEncoding);
                                    if (minBuf <= 0) {
                                        minBuf = nativeSampleRate * nativeChannels * 2 / 10;
                                    }
                                    int bufSize = Math.max(minBuf * 2, 16384);
                                    AudioFormat af = new AudioFormat.Builder()
                                            .setSampleRate(nativeSampleRate)
                                            .setChannelMask(channelMask)
                                            .setEncoding(trackPcmEncoding)
                                            .build();
                                    track = new AudioTrack(
                                            attrs,
                                            af,
                                            bufSize,
                                            AudioTrack.MODE_STREAM,
                                            AudioManager.AUDIO_SESSION_ID_GENERATE
                                    );
                                    if (track.getState() != AudioTrack.STATE_INITIALIZED) {
                                        try { track.release(); } catch (Exception ignored) {}
                                        throw new Exception("AudioTrack failed to initialize");
                                    }
                                }

                                nativePcmBits = (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT || codecPcmEncoding == 22)
                                        ? 32 : (codecPcmEncoding == 21 ? 24 : 16);
                                currentAudioTrack = track;

                                try {
                                    if (prefDev != null && Build.VERSION.SDK_INT >= 23) {
                                        track.setPreferredDevice(prefDev);
                                    }
                                    if (displayDev != null && Build.VERSION.SDK_INT >= 23) {
                                        CharSequence pname = displayDev.getProductName();
                                        nativeActiveDeviceName = pname != null && pname.length() > 0
                                                ? pname.toString() : mapDeviceType(displayDev.getType());
                                        nativeActiveDeviceType = mapDeviceType(displayDev.getType());
                                    } else {
                                        nativeActiveDeviceName = "Android Direct PCM (" + (nativeSampleRate / 1000.0) + "kHz)";
                                        nativeActiveDeviceType = "AudioTrack Direct";
                                    }
                                } catch (Exception ignored) {}

                                track.setVolume(nativeVolume);
                                track.play();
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

                                int neededWorkBytes = trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT
                                        ? (info.size * 2 + 16)
                                        : (info.size + 16);
                                if (dspWorkBuf.length < neededWorkBytes) {
                                    dspWorkBuf = new byte[neededWorkBytes];
                                }

                                int workSize = trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT
                                        ? convertPcmToFloat(tempBuf, info.size, codecPcmEncoding, ch, dspWorkBuf)
                                        : convertPcmTo16Bit(tempBuf, info.size, codecPcmEncoding, ch, dspWorkBuf);

                                if (workSize > 0) {
                                    processPcmWithDsp(dspWorkBuf, workSize, nativeChannels, trackPcmEncoding, nativeSampleRate);
                                    updatePcmTelemetry(dspWorkBuf, workSize, nativeChannels, trackPcmEncoding);
                                    int written;
                                    if (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT && Build.VERSION.SDK_INT >= 21) {
                                        int floatCount = workSize / 4;
                                        if (floatWriteBuf.length < floatCount) {
                                            floatWriteBuf = new float[floatCount];
                                        }
                                        ByteBuffer.wrap(dspWorkBuf, 0, workSize)
                                                .order(ByteOrder.LITTLE_ENDIAN)
                                                .asFloatBuffer()
                                                .get(floatWriteBuf, 0, floatCount);
                                        written = track.write(floatWriteBuf, 0, floatCount, AudioTrack.WRITE_BLOCKING);
                                    } else {
                                        written = track.write(dspWorkBuf, 0, workSize);
                                    }
                                    if (written < 0) {
                                        codec.releaseOutputBuffer(outIdx, false);
                                        if (!audioFramesOutput) {
                                            throw new Exception("AudioTrack initial write failed: " + written);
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
                            nativePcmBits = 24;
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

                            mp.setVolume(nativeVolume, nativeVolume);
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

        @JavascriptInterface
        public void nativePause() {
            nativePaused = true;
            nativePlaying = false;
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
            AudioTrack tr = currentAudioTrack;
            if (tr != null) {
                try { tr.setVolume(nativeVolume); } catch (Exception ignored) {}
            }
            MediaPlayer mp = fallbackMediaPlayer;
            if (usingFallbackMediaPlayer && mp != null) {
                try { mp.setVolume(nativeVolume, nativeVolume); } catch (Exception ignored) {}
            }
        }

        @JavascriptInterface
        public void nativeSetDspConfig(String configJson) {
            if (configJson == null || configJson.isEmpty()) return;
            try {
                JSONObject cfg = new JSONObject(configJson);
                dspSubEnabled = cfg.optBoolean("subEnabled", true);
                dspSubGainDb = cfg.optDouble("subGainDb", 8.0);
                dspCutoffHz = cfg.optDouble("cutoffHz", 80.0);
                dspResonanceQ = cfg.optDouble("resonanceQ", 1.1);
                dspPhaseInvert = cfg.optBoolean("phaseInvert", false);
                dspDynamicBassEnabled = cfg.optBoolean("dynamicBassEnabled", true);
                dspDynamicBassLevel = cfg.optDouble("dynamicBassLevel", 6.0);
                dspDynamicBassPunch = cfg.optDouble("dynamicBassPunch", 65.0);
                dspDynamicThresholdDb = cfg.optDouble("dynamicThresholdDb", -18.0);
                dspPreAmpDb = cfg.optDouble("preAmpDb", 0.0);
                dspLimiterEnabled = cfg.optBoolean("limiterEnabled", true);

                JSONArray eqArr = cfg.optJSONArray("eqGains");
                if (eqArr != null) {
                    for (int i = 0; i < 10 && i < eqArr.length(); i++) {
                        dspEqGains[i] = eqArr.optDouble(i, 0.0);
                    }
                }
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
                obj.put("active", nativeActive);
                obj.put("isPlaying", nativePlaying);
                obj.put("ended", nativeEnded);
                obj.put("currentTime", nativeCurrentTimeSec);
                obj.put("duration", nativeDurationSec);
                obj.put("sampleRate", nativeSampleRate);
                obj.put("channelCount", nativeChannels);
                obj.put("pcmBits", nativePcmBits);
                obj.put("activeDeviceName", nativeActiveDeviceName);
                obj.put("activeDeviceType", nativeActiveDeviceType);
                obj.put("isDirectBypassActive", nativeDirectBypassActive);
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

                            if (dtype == AudioDeviceInfo.TYPE_USB_DEVICE || dtype == AudioDeviceInfo.TYPE_USB_HEADSET || dtype == AudioDeviceInfo.TYPE_USB_ACCESSORY) {
                                usbInfo.put("connected", true);
                                usbInfo.put("deviceName", devName);
                                usbInfo.put("maxSampleRateHz", devMaxSr);
                                usbInfo.put("maxBits", devMaxBits);
                                usbInfo.put("isDirectRoutingActive", nativeDirectBypassActive);
                            }

                            if (dtype == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP && !btInfo.optBoolean("connected")) {
                                btInfo.put("connected", true);
                                btInfo.put("deviceName", devName);
                                btInfo.put("codecName", "Bluetooth A2DP");
                                btInfo.put("sampleRateHz", devMaxSr);
                                btInfo.put("bitsPerSample", devMaxBits);
                                btInfo.put("bitrateLabel", "Sistem A2DP Akışı");
                            }
                        }
                    }
                    result.put("outputDevices", devicesArr);
                } else {
                    result.put("outputDevices", new JSONArray());
                }

                if (mBluetoothA2dp == null) {
                    initBluetoothProfileProxy();
                }

                // Enrich Bluetooth Info with live negotiated A2DP codec via reflection if available
                if (mBluetoothA2dp != null && isBluetoothConnectGranted()) {
                    try {
                        List<BluetoothDevice> btDevices = mBluetoothA2dp.getConnectedDevices();
                        if (btDevices != null && !btDevices.isEmpty()) {
                            BluetoothDevice btDev = btDevices.get(0);
                            btInfo.put("connected", true);
                            if (btDev.getName() != null) {
                                btInfo.put("deviceName", btDev.getName());
                            }
                            Method getCodecStatusMethod = BluetoothA2dp.class.getMethod("getCodecStatus", BluetoothDevice.class);
                            Object codecStatus = getCodecStatusMethod.invoke(mBluetoothA2dp, btDev);
                            if (codecStatus != null) {
                                Method getCodecConfigMethod = codecStatus.getClass().getMethod("getCodecConfig");
                                Object cfg = getCodecConfigMethod.invoke(codecStatus);
                                if (cfg != null) {
                                    int cType = (int) cfg.getClass().getMethod("getCodecType").invoke(cfg);
                                    int srMask = (int) cfg.getClass().getMethod("getSampleRate").invoke(cfg);
                                    int bitsMask = (int) cfg.getClass().getMethod("getBitsPerSample").invoke(cfg);
                                    long spec1 = (long) cfg.getClass().getMethod("getCodecSpecific1").invoke(cfg);

                                    btInfo.put("codecName", mapBtCodecName(cType));
                                    int decodedSr = mapBtSampleRate(srMask);
                                    if (decodedSr > 0) btInfo.put("sampleRateHz", decodedSr);
                                    int decodedBits = mapBtBits(bitsMask);
                                    if (decodedBits > 0) btInfo.put("bitsPerSample", decodedBits);
                                    btInfo.put("bitrateLabel", mapBtBitrateLabel(cType, spec1));
                                }
                            }
                        }
                    } catch (Exception ignored) {}
                }

                result.put("activeBluetooth", btInfo);
                result.put("activeUsbDac", usbInfo);
                result.put("nativeSampleRateHz", sampleRate);
                result.put("framesPerBuffer", framesPerBuffer);
                result.put("maxChannels", maxChannels);
            } catch (Exception ignored) {}
            return result.toString();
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
            return 48000;
        }

        private int mapBtBits(int mask) {
            if ((mask & 0x04) != 0) return 32;
            if ((mask & 0x02) != 0) return 24;
            if ((mask & 0x01) != 0) return 16;
            return 16;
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
                try {
                    mmr.setDataSource(filePath);
                } catch (Exception pathEx) {
                    String resolvedUri = resolveContentUriForPath(filePath);
                    if (resolvedUri.isEmpty()) return "";
                    mmr.setDataSource(MainActivity.this, Uri.parse(resolvedUri));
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
            if ("app.aurasub.hiresplayer.ACTION_PREV".equals(action)) {
                MainActivity.dispatchStaticMediaCommand("prev", 0.0);
                return START_NOT_STICKY;
            } else if ("app.aurasub.hiresplayer.ACTION_PLAY_PAUSE".equals(action)) {
                MainActivity.dispatchStaticMediaCommand("toggle", 0.0);
                return START_NOT_STICKY;
            } else if ("app.aurasub.hiresplayer.ACTION_NEXT".equals(action)) {
                MainActivity.dispatchStaticMediaCommand("next", 0.0);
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
                acquireWakeLock();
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

    private void acquireWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AuraSub:ServiceAudioLock");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(4 * 60 * 60 * 1000L);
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
console.log('Successfully generated native MainActivity.java & AuraPlaybackService.java at:', javaDir);
