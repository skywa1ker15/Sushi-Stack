package com.skywa1ker15.sushistack;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/**
 * Hosts the bundled game (assets/www) in a full-screen WebView.
 * The app has no INTERNET permission; every request is answered from the APK.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";

    private WebView web;
    private int safeTop;
    private int safeBottom;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(0xFFFFB37E);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);

        web.setWebViewClient(new Client());
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout cutout = insets.getDisplayCutout();
                safeTop = cutout == null ? 0 : cutout.getSafeInsetTop();
                safeBottom = cutout == null ? 0 : cutout.getSafeInsetBottom();
                pushInsets();
            }
            return insets;
        });

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        web.loadUrl(START);
        hideSystemBars();
    }

    /**
     * Android 12+: hands the wallpaper-based Material You palette to the game as Material 3 colour roles,
     * so players can pick a theme that matches the rest of their phone.
     */
    private void pushTheme() {
        if (Build.VERSION.SDK_INT < 31 || web == null) {
            return;
        }
        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        StringBuilder js = new StringBuilder("window.onAndroidTheme&&window.onAndroidTheme({dark:").append(dark);
        if (dark) {
            role(js, "primary", android.R.color.system_accent1_200);
            role(js, "on-primary", android.R.color.system_accent1_800);
            role(js, "primary-container", android.R.color.system_accent1_700);
            role(js, "on-primary-container", android.R.color.system_accent1_100);
            role(js, "secondary-container", android.R.color.system_accent2_700);
            role(js, "on-secondary-container", android.R.color.system_accent2_100);
            role(js, "tertiary", android.R.color.system_accent3_200);
            role(js, "tertiary-container", android.R.color.system_accent3_700);
            role(js, "on-tertiary-container", android.R.color.system_accent3_100);
            role(js, "surface", android.R.color.system_neutral1_900);
            blend(js, "surface-container", android.R.color.system_neutral1_900, android.R.color.system_neutral1_800);
            role(js, "surface-container-high", android.R.color.system_neutral1_800);
            blend(js, "surface-container-highest", android.R.color.system_neutral1_800, android.R.color.system_neutral1_700);
            role(js, "on-surface", android.R.color.system_neutral1_100);
            role(js, "on-surface-variant", android.R.color.system_neutral2_200);
            role(js, "outline", android.R.color.system_neutral2_400);
            role(js, "outline-variant", android.R.color.system_neutral2_700);
        } else {
            role(js, "primary", android.R.color.system_accent1_600);
            role(js, "on-primary", android.R.color.system_accent1_0);
            role(js, "primary-container", android.R.color.system_accent1_100);
            role(js, "on-primary-container", android.R.color.system_accent1_900);
            role(js, "secondary-container", android.R.color.system_accent2_100);
            role(js, "on-secondary-container", android.R.color.system_accent2_900);
            role(js, "tertiary", android.R.color.system_accent3_600);
            role(js, "tertiary-container", android.R.color.system_accent3_100);
            role(js, "on-tertiary-container", android.R.color.system_accent3_900);
            role(js, "surface", android.R.color.system_neutral1_10);
            role(js, "surface-container", android.R.color.system_neutral1_50);
            blend(js, "surface-container-high", android.R.color.system_neutral1_50, android.R.color.system_neutral1_100);
            role(js, "surface-container-highest", android.R.color.system_neutral1_100);
            role(js, "on-surface", android.R.color.system_neutral1_900);
            role(js, "on-surface-variant", android.R.color.system_neutral2_700);
            role(js, "outline", android.R.color.system_neutral2_500);
            role(js, "outline-variant", android.R.color.system_neutral2_200);
        }
        web.evaluateJavascript(js.append("})").toString(), null);
    }

    private void role(StringBuilder js, String name, int colorRes) {
        append(js, name, getColor(colorRes));
    }

    private void blend(StringBuilder js, String name, int resA, int resB) {
        int a = getColor(resA);
        int b = getColor(resB);
        int r = (((a >> 16) & 0xFF) + ((b >> 16) & 0xFF)) / 2;
        int g = (((a >> 8) & 0xFF) + ((b >> 8) & 0xFF)) / 2;
        int bl = ((a & 0xFF) + (b & 0xFF)) / 2;
        append(js, name, (r << 16) | (g << 8) | bl);
    }

    private static void append(StringBuilder js, String name, int rgb) {
        js.append(",'").append(name).append("':'").append(String.format(Locale.US, "#%06x", rgb & 0xFFFFFF)).append('\'');
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        pushTheme(); // light/dark switched while the game is open
    }

    private void pushInsets() {
        float density = getResources().getDisplayMetrics().density;
        String js = String.format(Locale.US,
                "document.documentElement.style.setProperty('--sat','%.1fpx');"
                        + "document.documentElement.style.setProperty('--sab','%.1fpx');",
                safeTop / density, safeBottom / density);
        web.evaluateJavascript(js, null);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController c = window.getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private void handleBack() {
        web.evaluateJavascript("(window.onAndroidBack&&window.onAndroidBack())===true", handled -> {
            if (!"true".equals(handled)) {
                finish();
            }
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBack();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.onAppPause&&window.onAppPause()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.onAppResume&&window.onAppResume()", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String scheme = uri.getScheme();
            if (!"http".equals(scheme) && !"https".equals(scheme)) {
                return null; // data: and blob: URLs created by the game itself
            }
            if (!HOST.equals(uri.getHost())) {
                return notFound();
            }
            String path = uri.getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) {
                path = "/index.html";
            }
            if (path.contains("..")) {
                return notFound();
            }
            try {
                InputStream in = getAssets().open("www" + path);
                String mime = mimeOf(path);
                boolean text = mime.startsWith("text/") || mime.equals("application/javascript");
                return new WebResourceResponse(mime, text ? "utf-8" : null, in);
            } catch (IOException e) {
                return notFound();
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !HOST.equals(request.getUrl().getHost());
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            pushInsets();
            pushTheme();
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // The renderer was killed (usually low memory): restart cleanly instead of crashing.
            recreate();
            return true;
        }

        private WebResourceResponse notFound() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                    new ByteArrayInputStream(new byte[0]));
        }

        private String mimeOf(String path) {
            if (path.endsWith(".html")) return "text/html";
            if (path.endsWith(".js")) return "application/javascript";
            if (path.endsWith(".css")) return "text/css";
            if (path.endsWith(".woff2")) return "font/woff2";
            if (path.endsWith(".png")) return "image/png";
            if (path.endsWith(".svg")) return "image/svg+xml";
            if (path.endsWith(".txt")) return "text/plain";
            return "application/octet-stream";
        }
    }
}
