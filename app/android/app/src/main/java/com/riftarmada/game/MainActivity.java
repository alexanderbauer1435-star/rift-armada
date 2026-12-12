package com.riftarmada.game;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.activity.EdgeToEdge;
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
        /* Randlose Anzeige auf allen Android-Versionen gleich (Empfehlung der Play Console). Fassung 45: erst NACH
           super.onCreate – davor gilt noch das Startbild-Thema, und das Fenster würde mit dessen Hintergrund (Startbild
           mit Logo) für jede Fläche angelegt: Balken mit dem Logo am Bildrand (Fehlerbericht zu 1.0.44). */
        EdgeToEdge.enable(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        /* Bildschirme mit Aussparung (Notch): im Vollbild auch den Streifen neben der Aussparung nutzen.
           Ab Android 11 »immer« (SHORT_EDGES gilt seit Android 15 als veraltet), auf Android 9/10 wie bisher. */
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : shortEdges();
            getWindow().setAttributes(lp);
        }
        immersive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @SuppressWarnings("deprecation")
    private static int shortEdges() { return WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; }

    private void immersive() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
