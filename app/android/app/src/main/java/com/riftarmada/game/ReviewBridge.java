package com.riftarmada.game;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Fassung 43: Bewertungsfenster von Google Play direkt im Spiel (In-App Review). Das Spiel fragt erst selbst, ob es
 * gefällt (rate.js); nur bei Ja wird dieses Fenster angefordert. Ob und wie oft es wirklich erscheint, entscheidet
 * Google Play. Schlägt die Anforderung fehl, meldet die Brücke das zurück und das Spiel öffnet die Store-Seite.
 */
@CapacitorPlugin(name = "RaReview")
public class ReviewBridge extends Plugin {
    @PluginMethod
    public void request(final PluginCall call) {
        try {
            final ReviewManager m = ReviewManagerFactory.create(getContext());
            m.requestReviewFlow().addOnCompleteListener(t -> {
                if (!t.isSuccessful() || getActivity() == null) { call.reject("unavailable"); return; }
                m.launchReviewFlow(getActivity(), t.getResult()).addOnCompleteListener(x -> call.resolve());
            });
        } catch (Exception e) {
            call.reject("unavailable");
        }
    }
}
