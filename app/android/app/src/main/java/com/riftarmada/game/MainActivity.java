package com.riftarmada.game;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

/**
 * Rift Armada. Das Spiel läuft als Webseite (eine HTML-Datei) in der Capacitor-Hülle, übernommen aus RTS.
 * Vollbild (Status- und Navigationsleiste ausgeblendet, durch Wischen vom Rand kurz sichtbar)
 * und Bildschirm bleibt während des Spiels an.
 */
public class MainActivity extends BridgeActivity {
    @Override
    @SuppressWarnings("unchecked")
    public void onCreate(Bundle savedInstanceState) {
        /* Fassung 41: Brücke zu Google Play Spiele, nur vorhanden, wenn mit Projekt-ID gebaut (siehe build.gradle) */
        try {
            registerPlugin((Class<? extends com.getcapacitor.Plugin>) Class.forName("com.riftarmada.game.PlayGamesBridge"));
        } catch (ClassNotFoundException e) {
            /* ohne Google Play Spiele gebaut */
        }
        /* Fassung 43: Bewertungsfenster von Google Play (In-App Review) */
        registerPlugin(ReviewBridge.class);
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        /* Bildschirme mit Aussparung (Notch): im Vollbild auch den Streifen neben der Aussparung nutzen */
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        immersive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    private void immersive() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
