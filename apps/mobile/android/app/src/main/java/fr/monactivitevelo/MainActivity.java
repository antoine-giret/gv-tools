package fr.monactivitevelo;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SignInPlugin.class);
        registerPlugin(BatteryPlugin.class);
        super.onCreate(savedInstanceState);
        // Closed by Android while the browser was in front: the link starts the app again. Reopened
        // from the recent apps, it gets the same link, already used
        boolean fromRecents = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (savedInstanceState == null && !fromRecents) {
            SignInPlugin.finishSignIn(bridge, getIntent());
            RecordWidget.startRecording(bridge, getIntent());
        }

        // Never closes the app: that would stop a recording
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = bridge.getWebView();
                // Not while a dialog is saving: see form-dialog.tsx
                webView.evaluateJavascript(
                    "!!document.querySelector('dialog[open] form[aria-busy=true]')",
                    (saving) -> {
                        if ("true".equals(saving)) return;
                        if (webView.canGoBack()) webView.goBack();
                        else moveTaskToBack(true);
                    }
                );
            }
        });
    }

    /** The widget, while the app is open. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Capacitor also calls this from onCreate, with the first intent: already handled there
        if (intent != getIntent()) RecordWidget.startRecording(bridge, intent);
    }

    /** The web view saves its cookies with a delay: Android closing the app would sign the user out. */
    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
