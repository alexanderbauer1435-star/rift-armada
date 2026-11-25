package com.riftarmada.game;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Fassung 41: Google Play Spiele (Play Games Services v2), freiwillig. Das SDK wird erst gestartet, wenn das Spiel
 * enable() ruft – also erst, nachdem der Spieler sich im Profil angemeldet hat (danach bei jedem Start). Ohne
 * eingetragene Projekt-ID (app/pgs.json) wird diese Klasse gar nicht gebaut. Erfolge, Ranglisten, Cloud-Speicherstand.
 */
@CapacitorPlugin(name = "RaGames")
public class PlayGamesBridge extends Plugin {
    private static final String TAG = "RaGames";
    private boolean inited = false;
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    private String appId() {
        try {
            ApplicationInfo ai = getContext().getPackageManager().getApplicationInfo(getContext().getPackageName(), PackageManager.GET_META_DATA);
            Bundle md = ai.metaData;
            Object v = md != null ? md.get("com.google.android.gms.games.APP_ID") : null;
            String s = v == null ? "" : String.valueOf(v).trim();
            return s.matches("\\d{6,}") ? s : "";
        } catch (Exception e) {
            return "";
        }
    }

    private boolean servicesOk() {
        try {
            return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getContext()) == ConnectionResult.SUCCESS;
        } catch (Exception e) {
            return false;
        }
    }

    private boolean ensureInit() {
        if (inited) return true;
        if (appId().isEmpty() || !servicesOk()) return false;
        try {
            PlayGamesSdk.initialize(getContext());
            inited = true;
        } catch (Exception e) {
            Log.e(TAG, "PlayGamesSdk.initialize", e);
        }
        return inited;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", !appId().isEmpty() && servicesOk());
        r.put("inited", inited);
        call.resolve(r);
    }

    /** Einschalten (nach Zustimmung): SDK starten und still prüfen, ob der Spieler angemeldet ist. */
    @PluginMethod
    public void enable(PluginCall call) {
        if (!ensureInit()) {
            JSObject r = new JSObject();
            r.put("available", false);
            r.put("signedIn", false);
            call.resolve(r);
            return;
        }
        PlayGames.getGamesSignInClient(getActivity()).isAuthenticated().addOnCompleteListener(t -> {
            JSObject r = new JSObject();
            r.put("available", true);
            r.put("signedIn", t.isSuccessful() && t.getResult() != null && t.getResult().isAuthenticated());
            call.resolve(r);
        });
    }

    /** Anmeldung mit Oberfläche (nur auf Knopfdruck). */
    @PluginMethod
    public void signIn(PluginCall call) {
        if (!ensureInit()) {
            call.reject("unavailable");
            return;
        }
        PlayGames.getGamesSignInClient(getActivity()).signIn().addOnCompleteListener(t -> {
            JSObject r = new JSObject();
            r.put("signedIn", t.isSuccessful() && t.getResult() != null && t.getResult().isAuthenticated());
            call.resolve(r);
        });
    }

    @PluginMethod
    public void player(PluginCall call) {
        if (!inited) {
            call.reject("off");
            return;
        }
        PlayGames.getPlayersClient(getActivity()).getCurrentPlayer().addOnCompleteListener(t -> {
            JSObject r = new JSObject();
            if (t.isSuccessful() && t.getResult() != null) r.put("name", t.getResult().getDisplayName());
            call.resolve(r);
        });
    }

    @PluginMethod
    public void unlock(PluginCall call) {
        String id = call.getString("id", "");
        if (inited && id != null && !id.isEmpty()) PlayGames.getAchievementsClient(getActivity()).unlock(id);
        call.resolve();
    }

    @PluginMethod
    public void increment(PluginCall call) {
        String id = call.getString("id", "");
        Integer steps = call.getInt("steps", 1);
        if (inited && id != null && !id.isEmpty() && steps != null && steps > 0) PlayGames.getAchievementsClient(getActivity()).increment(id, steps);
        call.resolve();
    }

    @PluginMethod
    public void submitScore(PluginCall call) {
        String id = call.getString("id", "");
        Double score = call.getDouble("score", -1.0);
        if (inited && id != null && !id.isEmpty() && score != null && score >= 0) PlayGames.getLeaderboardsClient(getActivity()).submitScore(id, Math.round(score));
        call.resolve();
    }

    @SuppressWarnings("deprecation")
    @PluginMethod
    public void showAchievements(PluginCall call) {
        if (!inited) {
            call.reject("off");
            return;
        }
        PlayGames.getAchievementsClient(getActivity()).getAchievementsIntent()
            .addOnSuccessListener(i -> { getActivity().startActivityForResult(i, 9003); call.resolve(); })
            .addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage())));
    }

    @SuppressWarnings("deprecation")
    @PluginMethod
    public void showLeaderboard(PluginCall call) {
        if (!inited) {
            call.reject("off");
            return;
        }
        String id = call.getString("id", "");
        (id == null || id.isEmpty()
            ? PlayGames.getLeaderboardsClient(getActivity()).getAllLeaderboardsIntent()
            : PlayGames.getLeaderboardsClient(getActivity()).getLeaderboardIntent(id))
            .addOnSuccessListener(i -> { getActivity().startActivityForResult(i, 9004); call.resolve(); })
            .addOnFailureListener(e -> call.reject(String.valueOf(e.getMessage())));
    }

    /** Cloud-Speicherstand schreiben (Text, meist JSON). */
    @PluginMethod
    public void saveGame(PluginCall call) {
        final String name = call.getString("name", "progress");
        final String data = call.getString("data", "");
        final String desc = call.getString("desc", "Rift Armada");
        if (!inited) {
            call.reject("off");
            return;
        }
        final SnapshotsClient sc = PlayGames.getSnapshotsClient(getActivity());
        sc.open(name, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(io, t -> {
            try {
                if (!t.isSuccessful() || t.getResult() == null || t.getResult().isConflict()) {
                    call.reject("open");
                    return;
                }
                Snapshot s = t.getResult().getData();
                if (s == null) {
                    call.reject("open");
                    return;
                }
                s.getSnapshotContents().writeBytes(data.getBytes(StandardCharsets.UTF_8));
                SnapshotMetadataChange ch = new SnapshotMetadataChange.Builder().setDescription(desc).build();
                sc.commitAndClose(s, ch).addOnCompleteListener(io, t2 -> {
                    if (t2.isSuccessful()) call.resolve();
                    else call.reject("commit");
                });
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** Cloud-Speicherstand lesen; data = null, wenn es keinen gibt. */
    @PluginMethod
    public void loadGame(PluginCall call) {
        final String name = call.getString("name", "progress");
        if (!inited) {
            call.reject("off");
            return;
        }
        final SnapshotsClient sc = PlayGames.getSnapshotsClient(getActivity());
        sc.open(name, false, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED).addOnCompleteListener(io, t -> {
            JSObject r = new JSObject();
            try {
                if (!t.isSuccessful() || t.getResult() == null || t.getResult().isConflict() || t.getResult().getData() == null) {
                    r.put("data", (String) null);
                    call.resolve(r);
                    return;
                }
                Snapshot s = t.getResult().getData();
                byte[] b = s.getSnapshotContents().readFully();
                sc.discardAndClose(s);
                r.put("data", new String(b, StandardCharsets.UTF_8));
                call.resolve(r);
            } catch (Exception e) {
                r.put("data", (String) null);
                call.resolve(r);
            }
        });
    }
}
