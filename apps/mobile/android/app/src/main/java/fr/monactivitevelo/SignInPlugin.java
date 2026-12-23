package fr.monactivitevelo;

import android.content.Intent;
import android.net.Uri;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.Bridge;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The providers refuse web views: signs in from the browser, then finishes in the app. */
@CapacitorPlugin
public class SignInPlugin extends Plugin {

    /** Every page outside the site opens in the browser. */
    @Override
    public Boolean shouldOverrideLoad(Uri url) {
        Uri site = Uri.parse(bridge.getServerUrl());
        boolean isWeb = "https".equals(url.getScheme()) || "http".equals(url.getScheme());
        if (!isWeb || site.getHost().equals(url.getHost())) return null;

        // Named explicitly, or the Geovelo app would open its own links
        String browser = CustomTabsClient.getPackageName(getContext(), null);
        if (browser == null) return null;

        CustomTabsIntent tab = new CustomTabsIntent.Builder().build();
        tab.intent.setPackage(browser);
        tab.launchUrl(getActivity(), url);
        return true;
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        finishSignIn(bridge, intent);
    }

    /** Any app can send this link: only its code is read, and the site checks it. */
    static void finishSignIn(Bridge bridge, Intent intent) {
        Uri link = intent.getData();
        if (link == null || !"login".equals(link.getHost())) return;

        String code = link.getQueryParameter("code");
        Uri url = Uri.parse(bridge.getServerUrl())
            .buildUpon()
            .path("/api/login/app")
            .appendQueryParameter("code", code == null ? "" : code)
            .build();
        bridge.getWebView().loadUrl(url.toString());
    }
}
