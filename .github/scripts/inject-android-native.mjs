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
    manifest = manifest.replace('<application ', '<application android:requestLegacyExternalStorage="true" ');
  }
  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml with audio, storage, bluetooth & notification permissions.');
}

const javaDir = path.join('android', 'app', 'src', 'main', 'java', 'app', 'aurasub', 'hiresplayer');
fs.mkdirSync(javaDir, { recursive: true });

const mainActivityJava = `package app.aurasub.hiresplayer;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.bluetooth.BluetoothA2dp;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadata;
import android.media.MediaMetadataRetriever;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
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
import java.util.Map;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private static final String CHANNEL_ID = "aurasub_playback_channel";
    private static final int NOTIFICATION_ID = 2026;
    private static final int REQ_ALL_PERMS = 1001;
    private static final int REQ_NOTIF_PERM = 1002;
    private static final int REQ_STORAGE_PERM = 1003;

    private static final String ACTION_MEDIA_PREV = "app.aurasub.hiresplayer.ACTION_PREV";
    private static final String ACTION_MEDIA_PLAY_PAUSE = "app.aurasub.hiresplayer.ACTION_PLAY_PAUSE";
    private static final String ACTION_MEDIA_NEXT = "app.aurasub.hiresplayer.ACTION_NEXT";

    private volatile BluetoothA2dp mBluetoothA2dp = null;
    private BluetoothAdapter mBluetoothAdapter = null;
    private MediaSession mediaSession = null;
    private BroadcastReceiver mediaActionReceiver = null;
    private volatile String cachedCoverUrl = "";
    private volatile Bitmap cachedCoverBitmap = null;

    // Native Direct AudioTrack Bypass Player State
    private final Object playerLock = new Object();
    private Thread playbackThread = null;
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
        dspSubLp1.reset();
        dspSubLp2.reset();
        for (Biquad bq : dspEqBiquads) {
            bq.reset();
        }
        dspDynEnv = 0.0;
        lastSubBranchRms = 0f;
    }

    private void refreshDspCoefficientsIfNeeded(int sampleRate) {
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

    @Override
    public void onDestroy() {
        stopNativePlayback();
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

    private Bitmap resolveArtworkBitmap(String coverUrl) {
        if (coverUrl != null && !coverUrl.isEmpty() && coverUrl.equals(cachedCoverUrl) && cachedCoverBitmap != null) {
            return cachedCoverBitmap;
        }
        Bitmap loaded = null;
        if (coverUrl != null && !coverUrl.isEmpty()) {
            try {
                if (coverUrl.startsWith("content://")) {
                    try (InputStream is = getContentResolver().openInputStream(Uri.parse(coverUrl))) {
                        if (is != null) loaded = BitmapFactory.decodeStream(is);
                    }
                } else if (coverUrl.startsWith("http://") || coverUrl.startsWith("https://")) {
                    HttpURLConnection conn = (HttpURLConnection) new URL(coverUrl).openConnection();
                    conn.setConnectTimeout(3000);
                    conn.setReadTimeout(3000);
                    conn.setDoInput(true);
                    conn.connect();
                    try (InputStream is = conn.getInputStream()) {
                        loaded = BitmapFactory.decodeStream(is);
                    }
                    conn.disconnect();
                } else if (coverUrl.startsWith("data:image/")) {
                    int commaIdx = coverUrl.indexOf(',');
                    if (commaIdx > 0) {
                        byte[] decoded = Base64.decode(coverUrl.substring(commaIdx + 1), Base64.DEFAULT);
                        loaded = BitmapFactory.decodeByteArray(decoded, 0, decoded.length);
                    }
                }
            } catch (Exception ignored) {}
        }
        if (loaded == null) {
            try {
                loaded = BitmapFactory.decodeResource(getResources(), getApplicationInfo().icon);
            } catch (Exception ignored) {}
        }
        if (loaded != null && (loaded.getWidth() > 512 || loaded.getHeight() > 512)) {
            try {
                loaded = Bitmap.createScaledBitmap(loaded, 512, 512, true);
            } catch (Exception ignored) {}
        }
        if (loaded != null && coverUrl != null) {
            cachedCoverUrl = coverUrl;
            cachedCoverBitmap = loaded;
        }
        return loaded;
    }

    private PendingIntent buildMediaActionIntent(String action, int requestCode) {
        Intent intent = new Intent(action);
        intent.setPackage(getPackageName());
        int flags = Build.VERSION.SDK_INT >= 23
                ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                : PendingIntent.FLAG_UPDATE_CURRENT;
        return PendingIntent.getBroadcast(this, requestCode, intent, flags);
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
        if (!isNotificationGranted()) return;
        new Thread(() -> {
            Bitmap artwork = resolveArtworkBitmap(coverUrl);
            runOnUiThread(() -> {
                try {
                    createNotificationChannel();
                    String safeTitle = (title != null && !title.isEmpty()) ? title : "AuraSub";
                    String safeArtist = (artist != null && !artist.isEmpty()) ? artist : "Hi-Res Audio";
                    String safeSpec = (audioSpec != null && !audioSpec.isEmpty()) ? audioSpec : "24-Bit Lossless";

                    if (mediaSession != null) {
                        MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                                .putString(MediaMetadata.METADATA_KEY_TITLE, safeTitle)
                                .putString(MediaMetadata.METADATA_KEY_ARTIST, safeArtist)
                                .putString(MediaMetadata.METADATA_KEY_ALBUM, safeSpec)
                                .putLong(MediaMetadata.METADATA_KEY_DURATION, Math.max(0L, durationMs));
                        if (artwork != null) {
                            metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artwork);
                        }
                        mediaSession.setMetadata(metaBuilder.build());
                        mediaSession.setActive(true);
                        updateMediaSessionState(positionMs, durationMs, isPlaying);
                    }

                    Intent contentIntent = new Intent(MainActivity.this, MainActivity.class);
                    contentIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    int flags = Build.VERSION.SDK_INT >= 23
                            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                            : PendingIntent.FLAG_UPDATE_CURRENT;
                    PendingIntent pendingIntent = PendingIntent.getActivity(MainActivity.this, 0, contentIntent, flags);

                    PendingIntent prevPi = buildMediaActionIntent(ACTION_MEDIA_PREV, 101);
                    PendingIntent playPausePi = buildMediaActionIntent(ACTION_MEDIA_PLAY_PAUSE, 102);
                    PendingIntent nextPi = buildMediaActionIntent(ACTION_MEDIA_NEXT, 103);

                    Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                            ? new Notification.Builder(MainActivity.this, CHANNEL_ID)
                            : new Notification.Builder(MainActivity.this);

                    builder.setSmallIcon(getApplicationInfo().icon)
                            .setContentTitle(safeTitle)
                            .setContentText(safeArtist + " • " + safeSpec)
                            .setSubText(isPlaying ? "Çalıyor" : "Duraklatıldı")
                            .setCategory(Notification.CATEGORY_TRANSPORT)
                            .setVisibility(Notification.VISIBILITY_PUBLIC)
                            .setOngoing(isPlaying)
                            .setOnlyAlertOnce(true)
                            .setShowWhen(false)
                            .setContentIntent(pendingIntent);

                    if (artwork != null) {
                        builder.setLargeIcon(artwork);
                    }

                    int playPauseIcon = isPlaying
                            ? android.R.drawable.ic_media_pause
                            : android.R.drawable.ic_media_play;
                    String playPauseLabel = isPlaying ? "Duraklat" : "Oynat";

                    if (Build.VERSION.SDK_INT >= 23) {
                        builder.addAction(new Notification.Action.Builder(
                                Icon.createWithResource(MainActivity.this, android.R.drawable.ic_media_previous),
                                "Önceki",
                                prevPi
                        ).build());
                        builder.addAction(new Notification.Action.Builder(
                                Icon.createWithResource(MainActivity.this, playPauseIcon),
                                playPauseLabel,
                                playPausePi
                        ).build());
                        builder.addAction(new Notification.Action.Builder(
                                Icon.createWithResource(MainActivity.this, android.R.drawable.ic_media_next),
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
                    if (mediaSession != null) {
                        mediaStyle.setMediaSession(mediaSession.getSessionToken());
                    }
                    builder.setStyle(mediaStyle);

                    NotificationManagerCompat.from(MainActivity.this).notify(NOTIFICATION_ID, builder.build());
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
                    "AuraSub Müzik Oynatıcı",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Çalan müzik ve ses motoru kontrolleri");
            channel.setShowBadge(false);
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

    private AudioDeviceInfo selectPreferredAudioDevice(AudioManager am, boolean preferUsb, boolean preferBluetooth) {
        if (am == null || Build.VERSION.SDK_INT < 23) return null;
        AudioDeviceInfo[] outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
        AudioDeviceInfo usbDev = null;
        AudioDeviceInfo wiredDev = null;
        AudioDeviceInfo btDev = null;
        AudioDeviceInfo speakerDev = null;

        for (AudioDeviceInfo dev : outputs) {
            int t = dev.getType();
            if ((t == AudioDeviceInfo.TYPE_USB_DEVICE || t == AudioDeviceInfo.TYPE_USB_HEADSET || t == AudioDeviceInfo.TYPE_USB_ACCESSORY) && usbDev == null) {
                usbDev = dev;
            } else if ((t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || t == AudioDeviceInfo.TYPE_WIRED_HEADSET) && wiredDev == null) {
                wiredDev = dev;
            } else if (t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP && btDev == null) {
                btDev = dev;
            } else if (t == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER && speakerDev == null) {
                speakerDev = dev;
            }
        }

        if ("usbdac".equals(preferredRoute) && usbDev != null) return usbDev;
        if ("bluetooth".equals(preferredRoute) && btDev != null) return btDev;
        if ("headphones".equals(preferredRoute) && wiredDev != null) return wiredDev;
        if ("speaker".equals(preferredRoute) && speakerDev != null) return speakerDev;

        if (preferUsb && usbDev != null) return usbDev;
        if (usbDev != null) return usbDev;
        if (wiredDev != null) return wiredDev;
        if (preferBluetooth && btDev != null) return btDev;
        if (btDev != null) return btDev;
        return speakerDev;
    }

    private void stopNativePlayback() {
        stopRequested = true;
        Thread prev;
        synchronized (playerLock) {
            prev = playbackThread;
            playbackThread = null;
        }
        if (prev != null && prev != Thread.currentThread()) {
            try {
                prev.join(600);
            } catch (InterruptedException ignored) {}
        }
        nativeActive = false;
        nativePlaying = false;
        nativePaused = false;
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

    private void collectLrcRecursive(File dir, int depth, Map<String, JSONObject> lrcByPath) {
        if (dir == null || !dir.exists() || !dir.isDirectory() || depth > 4) return;
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (f.isDirectory()) {
                String n = f.getName();
                if (!n.startsWith(".") && !n.equals("Android")) {
                    collectLrcRecursive(f, depth + 1, lrcByPath);
                }
            } else if (f.isFile() && f.getName().toLowerCase().endsWith(".lrc")) {
                try {
                    String filePath = f.getAbsolutePath();
                    if (!lrcByPath.containsKey(filePath)) {
                        JSONObject obj = new JSONObject();
                        obj.put("name", f.getName());
                        obj.put("path", filePath);
                        lrcByPath.put(filePath, obj);
                    }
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
            if (currentAudioTrack != null && Build.VERSION.SDK_INT >= 23) {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                AudioDeviceInfo dev = selectPreferredAudioDevice(
                        am,
                        "usbdac".equals(preferredRoute),
                        "bluetooth".equals(preferredRoute)
                );
                if (dev != null) {
                    try {
                        currentAudioTrack.setPreferredDevice(dev);
                        CharSequence pname = dev.getProductName();
                        nativeActiveDeviceName = pname != null && pname.length() > 0 ? pname.toString() : mapDeviceType(dev.getType());
                        nativeActiveDeviceType = mapDeviceType(dev.getType());
                    } catch (Exception ignored) {}
                }
            }
        }

        private int convertPcmToFloat(byte[] src, int sizeBytes, int srcEncoding, byte[] dstFloat) {
            if (srcEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                System.arraycopy(src, 0, dstFloat, 0, sizeBytes);
                return sizeBytes;
            }
            ByteBuffer dst = ByteBuffer.wrap(dstFloat).order(ByteOrder.LITTLE_ENDIAN);
            if (srcEncoding == 21) { // AudioFormat.ENCODING_PCM_24BIT_PACKED
                int samples = sizeBytes / 3;
                for (int i = 0; i < samples; i++) {
                    int off = i * 3;
                    int val = (src[off] & 0xFF) | ((src[off + 1] & 0xFF) << 8) | (src[off + 2] << 16);
                    dst.putFloat(val / 8388608.0f);
                }
                return samples * 4;
            }
            if (srcEncoding == 22) { // AudioFormat.ENCODING_PCM_32BIT
                ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
                int samples = sizeBytes / 4;
                for (int i = 0; i < samples; i++) {
                    dst.putFloat(sbb.getInt() / 2147483648.0f);
                }
                return samples * 4;
            }
            // Default: AudioFormat.ENCODING_PCM_16BIT
            ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
            int samples = sizeBytes / 2;
            for (int i = 0; i < samples; i++) {
                dst.putFloat(sbb.getShort() / 32768.0f);
            }
            return samples * 4;
        }

        private int convertPcmTo16Bit(byte[] src, int sizeBytes, int srcEncoding, byte[] dst16) {
            if (srcEncoding == AudioFormat.ENCODING_PCM_16BIT) {
                System.arraycopy(src, 0, dst16, 0, sizeBytes);
                return sizeBytes;
            }
            ByteBuffer dst = ByteBuffer.wrap(dst16).order(ByteOrder.LITTLE_ENDIAN);
            if (srcEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
                int samples = sizeBytes / 4;
                for (int i = 0; i < samples; i++) {
                    float f = Math.max(-1.0f, Math.min(1.0f, sbb.getFloat()));
                    dst.putShort((short) Math.round(f * 32767.0f));
                }
                return samples * 2;
            }
            if (srcEncoding == 21) {
                int samples = sizeBytes / 3;
                for (int i = 0; i < samples; i++) {
                    int off = i * 3;
                    int s = (src[off + 1] & 0xFF) | (src[off + 2] << 8);
                    dst.putShort((short) s);
                }
                return samples * 2;
            }
            if (srcEncoding == 22) {
                ByteBuffer sbb = ByteBuffer.wrap(src, 0, sizeBytes).order(ByteOrder.LITTLE_ENDIAN);
                int samples = sizeBytes / 4;
                for (int i = 0; i < samples; i++) {
                    dst.putShort((short) (sbb.getInt() >> 16));
                }
                return samples * 2;
            }
            return 0;
        }

        @JavascriptInterface
        public boolean nativeLoadAndPlay(String filePath, boolean preferUsb, boolean preferBluetooth, boolean bypassMixer) {
            if (filePath == null || filePath.isEmpty() || !isStorageGranted()) return false;
            File file = new File(filePath);
            if (!file.exists() || !file.canRead()) return false;

            stopNativePlayback();
            resetAllDspFilters();

            stopRequested = false;
            nativePaused = false;
            nativeEnded = false;
            pendingSeekSec = -1.0;
            nativeCurrentTimeSec = 0.0;
            nativeDirectBypassActive = bypassMixer;
            nativeActive = true;
            nativePlaying = true;

            Thread worker = new Thread(() -> {
                MediaExtractor extractor = null;
                MediaCodec codec = null;
                AudioTrack track = null;
                try {
                    extractor = new MediaExtractor();
                    extractor.setDataSource(filePath);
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
                        nativeActive = false;
                        nativePlaying = false;
                        return;
                    }

                    extractor.selectTrack(trackIndex);
                    String mime = format.getString(MediaFormat.KEY_MIME);
                    int sr = format.containsKey(MediaFormat.KEY_SAMPLE_RATE)
                            ? format.getInteger(MediaFormat.KEY_SAMPLE_RATE) : 48000;
                    int ch = format.containsKey(MediaFormat.KEY_CHANNEL_COUNT)
                            ? format.getInteger(MediaFormat.KEY_CHANNEL_COUNT) : 2;
                    long durUs = format.containsKey(MediaFormat.KEY_DURATION)
                            ? format.getLong(MediaFormat.KEY_DURATION) : 0L;
                    nativeDurationSec = durUs / 1_000_000.0;

                    codec = MediaCodec.createDecoderByType(mime);
                    boolean configuredFloat = false;
                    if (Build.VERSION.SDK_INT >= 24 && bypassMixer) {
                        try {
                            format.setInteger(MediaFormat.KEY_PCM_ENCODING, AudioFormat.ENCODING_PCM_FLOAT);
                            codec.configure(format, null, null, 0);
                            configuredFloat = true;
                        } catch (Exception ignored) {
                            try { codec.release(); } catch (Exception ignored2) {}
                            codec = MediaCodec.createDecoderByType(mime);
                        }
                    }
                    if (!configuredFloat) {
                        codec.configure(format, null, null, 0);
                    }
                    codec.start();

                    int codecPcmEncoding = configuredFloat ? AudioFormat.ENCODING_PCM_FLOAT : AudioFormat.ENCODING_PCM_16BIT;
                    int trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                    MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
                    boolean inputDone = false;
                    boolean outputDone = false;
                    byte[] tempBuf = new byte[65536];
                    byte[] dspWorkBuf = new byte[131072];

                    while (!stopRequested && !outputDone) {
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
                                nativeSampleRate = sr;
                                nativeChannels = Math.max(1, Math.min(2, ch));
                                int channelMask = nativeChannels == 1
                                        ? AudioFormat.CHANNEL_OUT_MONO
                                        : AudioFormat.CHANNEL_OUT_STEREO;

                                AudioAttributes attrs = new AudioAttributes.Builder()
                                        .setUsage(AudioAttributes.USAGE_MEDIA)
                                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                        .build();

                                // Prefer 32-Bit Float AudioTrack when Bypass is active or source is Hi-Res (24/32-bit)
                                boolean wantFloatTrack = bypassMixer
                                        || codecPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT
                                        || codecPcmEncoding == 21
                                        || codecPcmEncoding == 22;

                                trackPcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
                                if (wantFloatTrack && Build.VERSION.SDK_INT >= 21) {
                                    int floatMinBuf = AudioTrack.getMinBufferSize(sr, channelMask, AudioFormat.ENCODING_PCM_FLOAT);
                                    if (floatMinBuf > 0) {
                                        try {
                                            AudioFormat floatAf = new AudioFormat.Builder()
                                                    .setSampleRate(sr)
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
                                    int minBuf = AudioTrack.getMinBufferSize(sr, channelMask, trackPcmEncoding);
                                    int bufSize = Math.max(minBuf * 2, 16384);
                                    AudioFormat af = new AudioFormat.Builder()
                                            .setSampleRate(sr)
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
                                }

                                nativePcmBits = (trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT || trackPcmEncoding == 22)
                                        ? 32 : (trackPcmEncoding == 21 ? 24 : 16);
                                currentAudioTrack = track;

                                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                                AudioDeviceInfo prefDev = selectPreferredAudioDevice(am, preferUsb, preferBluetooth);
                                if (prefDev != null && Build.VERSION.SDK_INT >= 23) {
                                    track.setPreferredDevice(prefDev);
                                    CharSequence pname = prefDev.getProductName();
                                    nativeActiveDeviceName = pname != null && pname.length() > 0
                                            ? pname.toString() : mapDeviceType(prefDev.getType());
                                    nativeActiveDeviceType = mapDeviceType(prefDev.getType());
                                } else {
                                    nativeActiveDeviceName = "Android Direct PCM (" + (sr / 1000.0) + "kHz)";
                                    nativeActiveDeviceType = "AudioTrack Direct";
                                }

                                track.setVolume(nativeVolume);
                                track.play();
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
                                        ? Math.max(info.size * 2, (info.size / 2) * 4)
                                        : info.size;
                                if (dspWorkBuf.length < neededWorkBytes) {
                                    dspWorkBuf = new byte[neededWorkBytes];
                                }

                                int workSize = trackPcmEncoding == AudioFormat.ENCODING_PCM_FLOAT
                                        ? convertPcmToFloat(tempBuf, info.size, codecPcmEncoding, dspWorkBuf)
                                        : convertPcmTo16Bit(tempBuf, info.size, codecPcmEncoding, dspWorkBuf);

                                if (workSize > 0) {
                                    processPcmWithDsp(dspWorkBuf, workSize, ch, trackPcmEncoding, sr);
                                    updatePcmTelemetry(dspWorkBuf, workSize, ch, trackPcmEncoding);
                                    ByteBuffer writeBuf = ByteBuffer.wrap(dspWorkBuf, 0, workSize);
                                    track.write(writeBuf, workSize, AudioTrack.WRITE_BLOCKING);
                                }
                                nativeCurrentTimeSec = info.presentationTimeUs / 1_000_000.0;
                            }

                            codec.releaseOutputBuffer(outIdx, false);
                            if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                                outputDone = true;
                                nativeEnded = true;
                            }
                        }
                    }
                } catch (Exception ignored) {
                } finally {
                    currentAudioTrack = null;
                    if (track != null) {
                        try { track.stop(); track.release(); } catch (Exception ignored) {}
                    }
                    if (codec != null) {
                        try { codec.stop(); codec.release(); } catch (Exception ignored) {}
                    }
                    if (extractor != null) {
                        try { extractor.release(); } catch (Exception ignored) {}
                    }
                    nativePlaying = false;
                    if (stopRequested) {
                        nativeActive = false;
                    }
                    resetMeters();
                }
            }, "AuraSub-DirectAudioTrack");

            synchronized (playerLock) {
                playbackThread = worker;
            }
            worker.start();
            return true;
        }

        @JavascriptInterface
        public void nativePause() {
            nativePaused = true;
            nativePlaying = false;
        }

        @JavascriptInterface
        public void nativeResume() {
            nativePaused = false;
            nativePlaying = true;
        }

        @JavascriptInterface
        public void nativeSeek(double seconds) {
            pendingSeekSec = Math.max(0.0, seconds);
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
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String nativeGetPlaybackState() {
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
            try {
                String[] projection = {
                        MediaStore.Audio.Media._ID,
                        MediaStore.Audio.Media.TITLE,
                        MediaStore.Audio.Media.ARTIST,
                        MediaStore.Audio.Media.ALBUM,
                        MediaStore.Audio.Media.DURATION,
                        MediaStore.Audio.Media.DATA,
                        MediaStore.Audio.Media.MIME_TYPE,
                        MediaStore.Audio.Media.SIZE,
                        MediaStore.Audio.Media.ALBUM_ID
                };
                String selection = MediaStore.Audio.Media.IS_MUSIC + " != 0 OR " +
                        MediaStore.Audio.Media.DATA + " LIKE '%.flac' OR " +
                        MediaStore.Audio.Media.DATA + " LIKE '%.wav'";
                try (Cursor c = cr.query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, projection, selection, null, MediaStore.Audio.Media.TITLE + " ASC")) {
                    if (c != null) {
                        int idCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                        int titleCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
                        int artistCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
                        int albumCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
                        int durCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
                        int dataCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA);
                        int mimeCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE);
                        int sizeCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE);
                        int albIdCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);

                        while (c.moveToNext()) {
                            String audioPath = c.getString(dataCol);
                            if (audioPath == null || audioPath.isEmpty()) continue;
                            long dur = c.getLong(durCol);
                            if (dur < 5000 && !audioPath.toLowerCase().endsWith(".flac") && !audioPath.toLowerCase().endsWith(".wav")) {
                                continue;
                            }
                            File audioFile = new File(audioPath);
                            if (audioFile.getParent() != null) {
                                parentDirs.add(audioFile.getParent());
                            }
                            JSONObject item = new JSONObject();
                            item.put("id", String.valueOf(c.getLong(idCol)));
                            item.put("title", c.getString(titleCol));
                            item.put("artist", c.getString(artistCol));
                            item.put("album", c.getString(albumCol));
                            item.put("durationMs", dur);
                            item.put("path", audioPath);
                            item.put("mimeType", c.getString(mimeCol));
                            item.put("sizeBytes", c.getLong(sizeCol));
                            item.put("albumId", String.valueOf(c.getLong(albIdCol)));
                            audioArr.put(item);
                        }
                    }
                }
            } catch (Exception ignored) {}

            try {
                Uri filesUri = MediaStore.Files.getContentUri("external");
                String[] lrcProj = {MediaStore.Files.FileColumns.DISPLAY_NAME, MediaStore.Files.FileColumns.DATA};
                String lrcSel = MediaStore.Files.FileColumns.DATA + " LIKE '%.lrc'";
                try (Cursor lc = cr.query(filesUri, lrcProj, lrcSel, null, null)) {
                    if (lc != null) {
                        int nameCol = lc.getColumnIndex(MediaStore.Files.FileColumns.DISPLAY_NAME);
                        int pathCol = lc.getColumnIndex(MediaStore.Files.FileColumns.DATA);
                        while (lc.moveToNext()) {
                            String lPath = pathCol >= 0 ? lc.getString(pathCol) : null;
                            if (lPath != null) {
                                String lName = (nameCol >= 0 && lc.getString(nameCol) != null)
                                        ? lc.getString(nameCol)
                                        : new File(lPath).getName();
                                JSONObject obj = new JSONObject();
                                obj.put("name", lName);
                                obj.put("path", lPath);
                                lrcByPath.put(lPath, obj);
                            }
                        }
                    }
                }
            } catch (Exception ignored) {}

            for (String pDir : parentDirs) {
                collectLrcRecursive(new File(pDir), 3, lrcByPath);
            }
            try {
                File extRoot = Environment.getExternalStorageDirectory();
                collectLrcRecursive(new File(extRoot, "Music"), 1, lrcByPath);
                collectLrcRecursive(new File(extRoot, "Download"), 1, lrcByPath);
            } catch (Exception ignored) {}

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
            try {
                mmr.setDataSource(filePath);
                byte[] art = mmr.getEmbeddedPicture();
                if (art == null || art.length == 0) return "";
                Bitmap bmp = BitmapFactory.decodeByteArray(art, 0, art.length);
                if (bmp == null) return "";
                int maxDim = 512;
                if (bmp.getWidth() > maxDim || bmp.getHeight() > maxDim) {
                    float scale = Math.min((float) maxDim / bmp.getWidth(), (float) maxDim / bmp.getHeight());
                    int w = Math.max(1, Math.round(bmp.getWidth() * scale));
                    int h = Math.max(1, Math.round(bmp.getHeight() * scale));
                    bmp = Bitmap.createScaledBitmap(bmp, w, h, true);
                }
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                bmp.compress(Bitmap.CompressFormat.JPEG, 88, baos);
                return "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            } catch (Exception ignored) {
                return "";
            } finally {
                try { mmr.release(); } catch (Exception ignored) {}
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
    }
}
`;

const javaFilePath = path.join(javaDir, 'MainActivity.java');
fs.writeFileSync(javaFilePath, mainActivityJava, 'utf8');
console.log('Successfully generated native MainActivity.java with Direct AudioTrack & Bluetooth/USB DAC support at:', javaFilePath);
