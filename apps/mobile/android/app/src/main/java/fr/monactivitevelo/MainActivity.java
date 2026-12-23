package fr.monactivitevelo;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.CookieManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SignInPlugin.class);
        super.onCreate(savedInstanceState);
        // Closed by Android while the browser was in front: the link starts the app again. Reopened
        // from the recent apps, it gets the same link, already used
        boolean fromRecents = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (savedInstanceState == null && !fromRecents) SignInPlugin.finishSignIn(bridge, getIntent());
    }

    /** The web view saves its cookies with a delay: Android closing the app would sign the user out. */
    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }
}
