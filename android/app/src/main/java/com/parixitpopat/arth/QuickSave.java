package com.parixitpopat.arth;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * "Save as <category>" on a bank-message notification. The app keeps a short list of payees it is sure how to file (UPI id, category) in this phone's
 * private storage ("rules"). When a money-OUT message names one of those UPI ids, the notification gets one button. A tap does NOT write the expense: it
 * only records the choice ("decisions"); the app turns it into the expense the next time it is open, from the same waiting message. Nothing leaves the phone.
 * Every method is defensive: a problem here must never stop the message notification itself, so failures are swallowed and the plain notification stays.
 */
final class QuickSave {
    static final String ACTION = "com.parixitpopat.arth.QUICK_SAVE";
    static final String KEY_RULES = "rules";
    static final String KEY_DECISIONS = "decisions";

    private static final Pattern VPA = Pattern.compile("([A-Za-z0-9._\\-]{2,})@([A-Za-z][A-Za-z0-9.\\-]{1,})");
    private static final Pattern OUT = Pattern.compile("(?i)\\b(debited|spent|paid|sent|withdrawn|purchase)\\b");
    private static final Pattern IN = Pattern.compile("(?i)\\b(credited|received|deposited|refund(?:ed)?|reversal|cashback)\\b");

    private QuickSave() {}

    /** The rule that fits this message, or null. Money-in wording anywhere in the message means no button. */
    static JSONObject match(Context context, String body) {
        try {
            if (body == null || IN.matcher(body).find() || !OUT.matcher(body).find()) return null;
            SharedPreferences sp = context.getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE);
            JSONArray rules = new JSONArray(sp.getString(KEY_RULES, "[]"));
            if (rules.length() == 0) return null;
            Matcher m = VPA.matcher(body);
            while (m.find()) {
                String upi = (m.group(1) + "@" + m.group(2)).toLowerCase(Locale.ROOT);
                for (int i = 0; i < rules.length(); i++) {
                    JSONObject r = rules.getJSONObject(i);
                    if (upi.equals(r.optString("upi").toLowerCase(Locale.ROOT)) && r.optString("catId").length() > 0 && r.optString("catName").length() > 0) return r;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    /** Adds the "Save as ..." button to the notification being built. */
    static void addAction(Context context, NotificationCompat.Builder b, String smsId, JSONObject rule, int notifId) {
        try {
            Intent i = new Intent(context, QuickSaveReceiver.class).setAction(ACTION);
            i.putExtra("id", smsId);
            i.putExtra("who", rule.optString("who"));
            i.putExtra("catId", rule.optString("catId"));
            i.putExtra("subId", rule.optString("subId"));
            i.putExtra("catName", rule.optString("catName"));
            i.putExtra("notifId", notifId);
            PendingIntent pi = PendingIntent.getBroadcast(context, notifId, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.addAction(R.drawable.ic_stat_arth, "Save as " + rule.optString("catName"), pi);
        } catch (Exception ignored) {
        }
    }

    /** Records one tap; the same message is recorded once. */
    static void record(Context context, String id, String who, String catId, String subId) {
        try {
            SharedPreferences sp = context.getSharedPreferences(SmsReceiver.PREFS, Context.MODE_PRIVATE);
            JSONArray list = new JSONArray(sp.getString(KEY_DECISIONS, "[]"));
            for (int i = 0; i < list.length(); i++) if (id.equals(list.getJSONObject(i).optString("id"))) return;
            JSONObject o = new JSONObject();
            o.put("id", id); o.put("who", who); o.put("catId", catId); o.put("subId", subId); o.put("at", System.currentTimeMillis());
            list.put(o);
            JSONArray keep = new JSONArray();
            for (int i = Math.max(0, list.length() - 100); i < list.length(); i++) keep.put(list.get(i));
            sp.edit().putString(KEY_DECISIONS, keep.toString()).apply();
        } catch (Exception ignored) {
        }
    }
}
