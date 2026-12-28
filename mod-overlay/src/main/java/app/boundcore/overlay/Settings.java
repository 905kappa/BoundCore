package app.boundcore.overlay;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;

/** Everything you can set, kept in config/boundcore/overlay.json. */
final class Settings {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    static final int[] ROWS = {3, 5, 8, 12};

    /** Where a box is: how far from the nearest edge of the screen, so it stays there when the window changes. */
    static final class Place {
        boolean on = true;
        /** -1 left or top, 0 the middle, 1 right or bottom */
        int sideX, sideY;
        int x, y;
        float scale = 1;

        Place() {}

        Place(int sideX, int sideY, int x, int y) {
            this.sideX = sideX;
            this.sideY = sideY;
            this.x = x;
            this.y = y;
        }
    }

    Theme theme = Theme.CORE;
    boolean show = true, calm = false, confirmSell = true;
    boolean sell = true, warps = true, auction = true, spawn = true;
    int rows = 8;
    /** Turbo below the procs, in the same box. */
    boolean turbo = true;
    /** The key was picked by us because Exiles+ already uses H. */
    boolean otherKey;
    Map<Box, Place> places = standard();
    // Remembered from the last time you played
    int carried = -1;
    Map<String, int[]> maps = new HashMap<>();

    static Map<Box, Place> standard() {
        Map<Box, Place> m = new EnumMap<>(Box.class);
        m.put(Box.MONEY, new Place(-1, -1, 4, 4));
        m.put(Box.PROCS, new Place(-1, -1, 4, 45));
        // Below the name of the region that MineBounds shows in this corner
        m.put(Box.MAPS, new Place(1, -1, 4, 44));
        return m;
    }

    static Settings load(Path file) {
        Settings s = null;
        try {
            if (Files.exists(file)) {
                JsonObject saved = JsonParser.parseString(Files.readString(file)).getAsJsonObject();
                turboMoved(saved);
                s = GSON.fromJson(saved, Settings.class);
            }
        } catch (IOException | JsonParseException | IllegalStateException | ClassCastException | UnsupportedOperationException e) {
            // A file that can't be read is replaced the next time something is saved.
        }
        if (s == null) s = new Settings();
        if (s.theme == null) s.theme = Theme.CORE;
        if (s.maps == null) s.maps = new HashMap<>();
        Map<Box, Place> all = standard();
        if (s.places != null) s.places.forEach((b, p) -> {
            if (b != null && p != null) all.put(b, p);
        });
        for (Place p : all.values()) p.scale = Float.isFinite(p.scale) ? Math.clamp(p.scale, .5f, 3) : 1;
        s.places = all;
        s.rows = Math.clamp(s.rows, 1, 20);
        return s;
    }

    /** In 0.6.0 Turbo had a box of its own. When it stood right above the procs, they move up into its place. */
    private static void turboMoved(JsonObject saved) {
        if (!saved.has("places") || !saved.getAsJsonObject("places").has("TURBO")) return;
        JsonObject all = saved.getAsJsonObject("places");
        JsonObject turbo = all.remove("TURBO").getAsJsonObject(), procs = all.getAsJsonObject("PROCS"), money = all.getAsJsonObject("MONEY");
        if (procs == null || money == null || !turbo.get("on").getAsBoolean() || !beside(turbo, procs) || at(turbo) > at(procs)) return;
        int y = at(turbo);
        // The box above it has one line more now.
        if (beside(money, turbo) && at(money) < y && money.get("on").getAsBoolean()) y = Math.max(y, at(money) + Math.round(41 * money.get("scale").getAsFloat()));
        procs.addProperty("y", y);
    }

    private static boolean beside(JsonObject a, JsonObject b) {
        return a.get("sideX").getAsInt() == b.get("sideX").getAsInt() && a.get("sideY").getAsInt() == -1 && b.get("sideY").getAsInt() == -1 && Math.abs(a.get("x").getAsInt() - b.get("x").getAsInt()) < 20;
    }

    private static int at(JsonObject place) {
        return place.get("y").getAsInt();
    }

    void save(Path file) throws IOException {
        Files.createDirectories(file.getParent());
        Path next = file.resolveSibling(file.getFileName() + ".new");
        Files.writeString(next, GSON.toJson(this));
        Files.move(next, file, StandardCopyOption.REPLACE_EXISTING);
    }
}
