package fr.monactivitevelo;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Unless its battery use is unrestricted, some phones stop the app while it records. */
@CapacitorPlugin(name = "Battery")
public class BatteryPlugin extends Plugin {

    @PluginMethod
    public void check(PluginCall call) {
        PowerManager power = getContext().getSystemService(PowerManager.class);
        boolean unrestricted = power.isIgnoringBatteryOptimizations(getContext().getPackageName());
        call.resolve(new JSObject().put("unrestricted", unrestricted));
    }

    /** Asks the user, then resolves like check. The Play Store limits this request: the app is not on it. */
    @SuppressLint("BatteryLife")
    @PluginMethod
    public void request(PluginCall call) {
        Uri app = Uri.fromParts("package", getContext().getPackageName(), null);
        startActivityForResult(call, new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, app), "onAnswer");
    }

    @ActivityCallback
    private void onAnswer(PluginCall call, ActivityResult result) {
        if (call != null) check(call);
    }
}
