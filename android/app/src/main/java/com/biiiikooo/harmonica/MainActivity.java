package com.biiiikooo.harmonica;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int lastCutoutLeftDp = 0;
    private int lastCutoutTopDp = 0;
    private int lastCutoutRightDp = 0;
    private int lastCutoutBottomDp = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Keep screen awake during practice
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#0f0e0d"));

        // True full-bleed edge-to-edge display (NO black cutout pillarbox bar!)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        // Inject exact hardware front-camera cutout into CSS variables so the UI background fills
        // edge-to-edge seamlessly while interactive buttons automatically stay clear of the camera!
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                Insets cutout = windowInsets.getInsets(WindowInsetsCompat.Type.displayCutout());
                float density = getResources().getDisplayMetrics().density;
                // Trim Android's generous status-bar cutout buffer tightly so the sidebar hugs the
                // punch-hole camera cleanly with minimal wasted left gutter!
                int rawLeft = Math.round(cutout.left / density);
                int rawRight = Math.round(cutout.right / density);
                lastCutoutLeftDp = rawLeft > 8 ? Math.min(16, Math.max(8, rawLeft - 22)) : rawLeft;
                lastCutoutTopDp = Math.round(cutout.top / density);
                lastCutoutRightDp = rawRight > 8 ? Math.min(16, Math.max(8, rawRight - 22)) : rawRight;
                lastCutoutBottomDp = Math.round(cutout.bottom / density);
                pushCutoutInsetsToWebView();
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(contentView);
        }

        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
            pushCutoutInsetsToWebView();
        }
    }

    private void pushCutoutInsetsToWebView() {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        final String js =
            "document.documentElement.style.setProperty('--cutout-left','" + lastCutoutLeftDp + "px');" +
            "document.documentElement.style.setProperty('--cutout-top','" + lastCutoutTopDp + "px');" +
            "document.documentElement.style.setProperty('--cutout-right','" + lastCutoutRightDp + "px');" +
            "document.documentElement.style.setProperty('--cutout-bottom','" + lastCutoutBottomDp + "px');";
        webView.post(() -> {
            webView.evaluateJavascript(js, null);
            // Re-apply shortly after initial page boot so early DOM always gets it
            webView.postDelayed(() -> webView.evaluateJavascript(js, null), 600);
        });
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
            controller.hide(WindowInsetsCompat.Type.systemBars());
        }
    }
}
