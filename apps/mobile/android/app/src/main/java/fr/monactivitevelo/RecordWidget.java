package fr.monactivitevelo;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;
import android.widget.RemoteViews;
import com.getcapacitor.Bridge;

/** The "Go" button on the home screen: opens the app, where the site starts recording. */
public class RecordWidget extends AppWidgetProvider {

    private static final String ACTION_RECORD = "fr.monactivitevelo.RECORD";
    private static final String RECORD_PATH = "/dashboard/record";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] widgetIds) {
        Intent intent = new Intent(context, MainActivity.class).setAction(ACTION_RECORD).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.record_widget);
        views.setOnClickPendingIntent(
            android.R.id.background,
            PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE)
        );
        manager.updateAppWidget(widgetIds, views);
    }

    /** Read by apps/web/app/dashboard/record/page.tsx, which ignores it when a ride is already started. */
    static void startRecording(Bridge bridge, Intent intent) {
        if (!ACTION_RECORD.equals(intent.getAction())) return;

        WebView webView = bridge.getWebView();
        String current = webView.getUrl();
        // Not loaded again: without network, that would replace the ride by an error
        if (current != null && RECORD_PATH.equals(Uri.parse(current).getPath())) {
            bridge.triggerWindowJSEvent("startrecording");
            return;
        }

        Uri url = Uri.parse(bridge.getServerUrl()).buildUpon().path(RECORD_PATH).appendQueryParameter("start", "1").build();
        webView.loadUrl(url.toString());
    }
}
