package com.kranthi.workouts;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AudioDuckPlugin.class);
        registerPlugin(StepsPlugin.class);
        registerPlugin(OcrPlugin.class);
        registerPlugin(AppLockPlugin.class);
        registerPlugin(WidgetPlugin.class);
        registerPlugin(AlarmPlugin.class);
        registerPlugin(SpeechPlugin.class);
        registerPlugin(VaultPlugin.class);
        registerPlugin(PlacePlugin.class);
        registerPlugin(SmsPlugin.class);
        super.onCreate(savedInstanceState);
        applyFontScale();
    }

    @Override
    public void onResume() {
        super.onResume();
        applyFontScale();
    }

    /** Follow the phone's font size setting (Settings → Display → Font size) all the way up to 200%.
     *  The page gets the same scale as --tz, so only the giant timer digits (already huge) are held at their size
     *  and stay inside their circles; all reading text grows. */
    private void applyFontScale() {
        try {
            float scale = getResources().getConfiguration().fontScale;
            final int zoom = Math.max(85, Math.min(200, Math.round(scale * 100)));
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().getSettings().setTextZoom(zoom);
                final String js = "document.documentElement.style.setProperty('--tz','" + (zoom / 100f) + "')";
                getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript(js, null));
                getBridge().getWebView().postDelayed(() -> getBridge().getWebView().evaluateJavascript(js, null), 1500);
            }
        } catch (Exception ignored) {
            // keep the default size
        }
    }
}
