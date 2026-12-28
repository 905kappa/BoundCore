package app.boundcore.link.core;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Predicate;

/** Everything the mod knows, written as one line per event. A line is only written when something changed. */
public final class Recorder {
    public static final int FORMAT = 1;

    public final Blocks blocks = new Blocks();
    /** What the overlay shows. It hears everything that is written down, at the same moment. */
    public final Stats stats = new Stats();
    public final Treasure treasure = new Treasure();
    private final Hud hud = new Hud();
    private final Consumer<String> out;
    private boolean on, face;
    private long lastSecond;
    private int players;
    private String turbo, seenTurbo;
    private List<String> money, pick, bars = List.of();
    private Object maps, signs;
    private Boolean inMine;

    public Recorder(Consumer<String> out) {
        this.out = out;
    }

    public boolean on() {
        return on;
    }

    /** seesBlocks: whether the part that hears about blocks is working. */
    public void join(long now, String mod, String game, boolean seesBlocks) {
        if (on) flush(now);
        on = true;
        face = false;
        blocks.forget();
        blocks.clearCounts();
        hud.turbo = seenTurbo = null;
        hud.money = null;
        stats.joined();
        treasure.joined(now);
        turbo = null;
        money = pick = null;
        maps = signs = null;
        inMine = null;
        bars = List.of();
        lastSecond = now;
        write(new Json(now, "join").put("v", FORMAT).put("mod", mod).put("mc", game).put("blocks", seesBlocks));
    }

    public void leave(long now) {
        if (!on) return;
        flush(now);
        write(new Json(now, "leave"));
        on = false;
    }

    /** Another world on the same server, such as a mine on another machine. */
    public void world() {
        blocks.forget();
        signs = null;
    }

    public void line(String text, java.util.function.Supplier<String> hover, long now) {
        if (!on) return;
        Texts.Line l = Texts.own(text);
        if (l == null) return;
        Json j = new Json(now, "line").put("s", l.text());
        String h = l.hover() ? hover.get() : null;
        if (h != null && !h.isEmpty()) j.put("h", Texts.plain(h));
        write(j);
        // Blocks of this second belong to the sale that is just coming in.
        if (l.hover()) flush(now);
        stats.line(l.text());
    }

    /** Once a tick, 20 times a second. */
    public void tick(List<String> bossBars, Predicate<String> isName, Predicate<Blocks.Spot> air, int near, long now) {
        if (!on) return;
        blocks.tick(air, now);
        players = Math.max(players, near);
        if (!bossBars.equals(bars)) {
            bars = List.copyOf(bossBars);
            for (String p : hud.read(bars.stream().map(Texts::plain).toList(), isName, now)) {
                write(new Json(now, "pop").put("s", p));
                stats.pop(p, now);
            }
            if (hud.turbo != null && !hud.turbo.equals(seenTurbo)) stats.turbo(seenTurbo = hud.turbo, now);
        }
        if (now - lastSecond >= 1000) flush(now);
    }

    private void flush(long now) {
        lastSecond = now;
        if (blocks.any()) {
            Json j = new Json(now, "b").put("h", blocks.hand).put("a", blocks.along);
            if (!blocks.others.isEmpty()) j.put("o", blocks.others);
            if (!blocks.groups.isEmpty()) j.put("g", blocks.groups);
            if (!blocks.blasts.isEmpty()) j.put("e", blocks.blasts);
            if (blocks.back > 0) j.put("x", blocks.back);
            if (blocks.placed > 0) j.put("r", blocks.placed);
            if (players > 0) j.put("p", players);
            write(j);
            int own = 0;
            for (int n : blocks.hand.values()) own += n;
            stats.mined(own, now);
            blocks.clearCounts();
        }
        players = 0;
        if (hud.money != null && (!hud.money.equals(money) || !Objects.equals(hud.turbo, turbo))) {
            Json j = new Json(now, "hud").put("turbo", hud.turbo);
            if (!hud.money.equals(money)) j.put("m", hud.money);
            money = hud.money;
            turbo = hud.turbo;
            write(j);
        }
    }

    /** MineBounds gives night vision without an end for as long as you are in a mine. */
    public void mine(int left, long now) {
        boolean in = left != 0;
        if (!on || Objects.equals(inMine, in)) return;
        inMine = in;
        flush(now);
        write(new Json(now, "mine").put("in", in).put("left", left));
    }

    public void pickaxe(List<String> tip, String kind, long now) {
        if (!on) return;
        List<String> all = new ArrayList<>(tip);
        if (kind != null) all.add("hornet-pickaxe-base:\"" + kind + "\"");
        if (all.equals(pick)) return;
        pick = all;
        write(new Json(now, "pick").put("l", all));
    }

    public void maps(List<List<String>> list, long now) {
        if (on) treasure.see(list, stats.mining(), now);
        if (!on || list.equals(maps)) return;
        maps = list;
        write(new Json(now, "maps").put("l", list));
    }

    /** Each one is x, y, z and the text, the nearest first. at is where you stand. */
    public void signs(List<List<Object>> list, List<Integer> at, long now) {
        if (!on || list.isEmpty() || list.equals(signs)) return;
        signs = list;
        write(new Json(now, "signs").put("at", at).put("l", list));
    }

    /** The head on your own skin, see Face. Once for each time you join. */
    public void face(String colours, long now) {
        if (!on || face) return;
        face = true;
        write(new Json(now, "face").put("p", colours));
    }

    /** Whether you are in Exiles: only there the game shows your rank, gems and shards. */
    public boolean playing() {
        return on && hud.money != null;
    }

    public boolean hasFace() {
        return face;
    }

    private void write(Json j) {
        out.accept(j.toString());
    }
}
