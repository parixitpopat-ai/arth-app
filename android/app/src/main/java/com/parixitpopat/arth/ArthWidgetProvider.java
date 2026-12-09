package com.parixitpopat.arth;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** The home-screen widget: three buttons (Spent, Received, Pay a bill) that open Arth straight onto that screen. The app asks for the choice with takeLaunchAction. */
public class ArthWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        try {
            for (int id : appWidgetIds) manager.updateAppWidget(id, build(context));
        } catch (Exception ignored) {
        }
    }

    static RemoteViews build(Context context) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.arth_widget);
        rv.setOnClickPendingIntent(R.id.arth_w_spent, launch(context, "expense", 11));
        rv.setOnClickPendingIntent(R.id.arth_w_received, launch(context, "income", 12));
        rv.setOnClickPendingIntent(R.id.arth_w_bill, launch(context, "bill", 13));
        return rv;
    }

    private static PendingIntent launch(Context context, String what, int code) {
        Intent i = new Intent(context, MainActivity.class).setAction(MainActivity.QUICK_ACTION);
        i.putExtra("arth_quick", what);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
