package com.parixitpopat.arth;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static final String QUICK_ACTION = "com.parixitpopat.arth.QUICK_ADD";
    private static volatile String pendingQuick = "";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ArthSmsPlugin.class);
        super.onCreate(savedInstanceState);
    }

    /** A widget button reopened the app: remember what it asked for until the web side collects it (it also arrives here during onCreate). */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        try {
            if (intent != null && QUICK_ACTION.equals(intent.getAction())) {
                String what = intent.getStringExtra("arth_quick");
                pendingQuick = what == null ? "" : what;
            }
        } catch (Exception ignored) {
        }
    }

    /** What the widget asked for ("expense", "income", "bill"), or "" ; reading it clears it. */
    static String takeQuickAction() {
        String v = pendingQuick;
        pendingQuick = "";
        return v;
    }
}
