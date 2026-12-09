package com.parixitpopat.arth;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/** The tap on a notification's "Save as <category>" button. Records the choice for the app (see QuickSave), removes the notification and says what happened. */
public class QuickSaveReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            if (intent == null || !QuickSave.ACTION.equals(intent.getAction())) return;
            String id = intent.getStringExtra("id");
            String catId = intent.getStringExtra("catId");
            if (id == null || catId == null || catId.length() == 0) return;
            QuickSave.record(context, id, safe(intent.getStringExtra("who")), catId, safe(intent.getStringExtra("subId")));
            int notifId = intent.getIntExtra("notifId", 0);
            NotificationManagerCompat nm = NotificationManagerCompat.from(context);
            nm.cancel(notifId);
            if (nm.areNotificationsEnabled()) {
                NotificationCompat.Builder b = new NotificationCompat.Builder(context, SmsReceiver.CHANNEL)
                    .setSmallIcon(R.drawable.ic_stat_arth)
                    .setContentTitle("Saved to " + safe(intent.getStringExtra("catName")))
                    .setContentText("It shows in Arth the next time you open it")
                    .setTimeoutAfter(10000)
                    .setAutoCancel(true);
                nm.notify(notifId ^ 0x5A5A, b.build());
            }
        } catch (SecurityException se) {
            // no notification permission: the choice is still recorded
        } catch (Exception ignored) {
        }
    }

    private static String safe(String s) { return s == null ? "" : s; }
}
