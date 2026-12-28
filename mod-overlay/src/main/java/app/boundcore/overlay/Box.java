package app.boundcore.overlay;

import app.boundcore.link.core.Stats;
import app.boundcore.link.core.Treasure;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;

/**
 * One box on the screen. Its texts are only made when a number changed, a few times a second at most.
 * Drawing it 200 times a second is then nothing but putting finished texts and rectangles in place.
 */
enum Box {
    MONEY("Gems and shards") {
        @Override
        void fill(Stats s, Treasure t, Settings set, Font font, long now) {
            int ago = s.ago(now);
            if (ago < 0) row(font, "This session", "", Tone.SOFT, Tone.SOFT);
            else row(font, "Last session", ago < 60 ? ago + "m ago" : ago / 60 + "h ago", Tone.SOFT, Tone.SOFT);
            if (s.sold()) counted(font, "Gems", (s.about() ? "~" : "") + amount(s.gems()), s.gemsPerHour());
            else row(font, "Gems", s.active() == 0 ? "-" : ago < 0 ? "next sale" : "not sold", Tone.TEXT, Tone.SOFT);
            counted(font, "Shards", amount(s.shards()), s.shardsPerHour());
        }

        @Override
        void example(Font font) {
            row(font, "This session", "", Tone.SOFT, Tone.SOFT);
            counted(font, "Gems", "20.3K", 68_500);
            counted(font, "Shards", "31.7K", 107_000);
        }
    },
    PROCS("Procs and Turbo") {
        @Override
        void fill(Stats s, Treasure t, Settings set, Font font, long now) {
            List<Stats.Proc> all = s.procs();
            for (Stats.Proc p : all.subList(0, Math.min(set.rows, all.size()))) {
                counted(font, p.name, p.count, s.perHour(p.count));
                last().at = p.at;
            }
            if (!set.turbo) return;
            if (!parts.isEmpty()) gap();
            double bar = Math.max(0, s.bar());
            Tone tone = s.turboOn() ? Tone.GOOD : Tone.VALUE;
            int full = s.fullIn(now);
            counted(font, "Turbo", s.turbos(), s.perHour(s.turbos()));
            bar(bar / 100, tone);
            row(font, s.turboOn() ? "ON" : s.bar() < 0 ? "-" : (int) bar + "%", full < 0 ? "" : "full in " + (full < 60 ? full + "s" : (full + 30) / 60 + "m"), tone, Tone.SOFT);
        }

        @Override
        void example(Font font) {
            counted(font, "Top Up", 164, 1400);
            counted(font, "Reforge", 58, 498);
            counted(font, "Stacked Dice", 15, 132);
            counted(font, "Black Hole", 6, 55);
            gap();
            counted(font, "Turbo", 2, 14);
            bar(.89, Tone.VALUE);
            row(font, "89%", "full in 19s", Tone.VALUE, Tone.SOFT);
        }
    },
    MAPS("Treasure maps") {
        @Override
        void fill(Stats s, Treasure t, Settings set, Font font, long now) {
            for (Treasure.Item m : t.items()) {
                if (!parts.isEmpty()) gap();
                if (m.done) {
                    row(font, m.name, "Completed!", Tone.TEXT, Tone.GOOD);
                    bar(1, Tone.GOOD);
                    continue;
                }
                // Rounded down, so it never says 100% too early.
                row(font, m.name, m.need == 0 ? "new" : (int) (m.part() * 100) + "%", Tone.TEXT, Tone.VALUE);
                bar(m.part(), Tone.VALUE);
                if (m.need == 0) continue;
                long left = m.left(s.mining());
                row(font, String.format(Locale.ROOT, "%,d left", m.need - m.have), left < 0 || left > 99 * 3_600_000L ? "" : time(left), Tone.SOFT, Tone.SOFT);
            }
        }

        @Override
        void example(Font font) {
            row(font, "Weathered Map", "Completed!", Tone.TEXT, Tone.GOOD);
            bar(1, Tone.GOOD);
            gap();
            row(font, "Luxury Map", "48%", Tone.TEXT, Tone.VALUE);
            bar(.48, Tone.VALUE);
            row(font, "5,018 left", "~52m", Tone.SOFT, Tone.SOFT);
        }
    };

    enum Tone {
        TEXT, SOFT, VALUE, GOOD;

        int of(Theme t) {
            return switch (this) {
                case TEXT -> t.text;
                case SOFT -> t.soft;
                case VALUE -> t.value;
                case GOOD -> t.good;
            };
        }
    }

    /** A line of text, a bar or a gap. */
    static final class Part {
        FormattedCharSequence left, middle, right;
        int middleWidth, rightWidth, y;
        Tone leftTone, rightTone;
        double bar = -1;
        long at;
    }

    private static final int PAD = 5, LINE = 10, LEAST = 88, SPACE = 8;
    private static final long FLASH = 500;

    final String title;
    final List<Part> parts = new ArrayList<>();
    int width = LEAST, height;
    /** The widest text on the right among the rows with a count, so all counts stand below each other. */
    private int column;
    private int need;
    /** Where the bars are drawn at the moment. They glide to where they should be. */
    private final double[] gliding = new double[8];
    private long drawn;

    Box(String title) {
        this.title = title;
    }

    abstract void fill(Stats s, Treasure t, Settings set, Font font, long now);

    abstract void example(Font font);

    /** Makes the texts new. With example, a box that has nothing to show yet gets made-up numbers, so there is something to move. */
    void make(Stats s, Treasure t, Settings set, Font font, long now, boolean example) {
        parts.clear();
        need = LEAST;
        height = PAD;
        if (example) example(font);
        else fill(s, t, set, font, now);
        // It only gets wider while you play, so nothing jumps around.
        width = Math.max(width, need);
        height += PAD - 2;
    }

    boolean empty() {
        return parts.isEmpty();
    }

    void narrow() {
        width = LEAST;
        column = 0;
    }

    Part last() {
        return parts.getLast();
    }

    void row(Font font, String left, String right, Tone leftTone, Tone rightTone) {
        Part p = new Part();
        p.left = Component.literal(left).getVisualOrderText();
        p.right = right.isEmpty() ? null : Component.literal(right).getVisualOrderText();
        p.rightWidth = right.isEmpty() ? 0 : font.width(p.right);
        p.leftTone = leftTone;
        p.rightTone = rightTone;
        p.y = height;
        height += LINE;
        need = Math.max(need, font.width(p.left) + p.rightWidth + 10 + 2 * PAD);
        parts.add(p);
    }

    /** A name, how often it happened and how often that is per hour. */
    void counted(Font font, String name, int count, double perHour) {
        counted(font, name, count < 100_000 ? Integer.toString(count) : amount(count), perHour);
    }

    void counted(Font font, String name, String count, double perHour) {
        row(font, name, perHour < 0 ? count.equals("0") ? "-" : "..." : few(perHour) + "/h", Tone.TEXT, Tone.SOFT);
        Part p = last();
        p.middle = Component.literal(count).getVisualOrderText();
        p.middleWidth = font.width(p.middle);
        column = Math.max(column, p.rightWidth);
        need = Math.max(need, font.width(p.left) + p.middleWidth + column + 10 + SPACE + 2 * PAD);
    }

    void bar(double part, Tone tone) {
        Part p = new Part();
        p.bar = Math.clamp(part, 0, 1);
        p.leftTone = tone;
        p.y = height;
        height += 5;
        parts.add(p);
    }

    void gap() {
        height += 3;
    }

    int left(Settings.Place p, int screen) {
        int w = Math.round(width * p.scale), x = p.sideX < 0 ? p.x : p.sideX > 0 ? screen - w - p.x : (screen - w) / 2 + p.x;
        return Math.clamp(x, 0, Math.max(0, screen - w));
    }

    int top(Settings.Place p, int screen) {
        int h = Math.round(height * p.scale), y = p.sideY > 0 ? screen - h - p.y : p.y;
        return Math.clamp(y, 0, Math.max(0, screen - h));
    }

    void draw(GuiGraphicsExtractor g, Font font, Settings set, Settings.Place place, int screenWidth, int screenHeight, long now) {
        Theme t = set.theme;
        var pose = g.pose();
        pose.pushMatrix();
        pose.translate(left(place, screenWidth), top(place, screenHeight));
        if (place.scale != 1) pose.scale(place.scale, place.scale);
        t.box(g, width, height);
        long passed = Math.min(200, now - drawn);
        drawn = now;
        int bars = 0;
        for (int i = 0; i < parts.size(); i++) {
            Part p = parts.get(i);
            if (p.bar >= 0) {
                double at = p.bar;
                if (bars < gliding.length) {
                    double was = gliding[bars];
                    if (!set.calm && Math.abs(p.bar - was) > .002) at = was + (p.bar - was) * Math.min(1, passed / 150.0);
                    gliding[bars++] = at;
                }
                int full = width - 2 * PAD, on = (int) Math.round(full * at);
                g.fill(PAD, p.y, PAD + full, p.y + 2, t.track);
                if (on > 0) g.fill(PAD, p.y, PAD + on, p.y + 2, p.leftTone.of(t));
                continue;
            }
            int color = p.leftTone.of(t);
            // An enchant that just went off lights up for a moment.
            if (p.at > 0 && !set.calm && now - p.at < FLASH) color = mix(t.good, color, (now - p.at) / (float) FLASH);
            g.text(font, p.left, PAD, p.y, color, t.shadow);
            if (p.middle != null) g.text(font, p.middle, width - PAD - column - SPACE - p.middleWidth, p.y, Tone.VALUE.of(t), t.shadow);
            if (p.right != null) g.text(font, p.right, width - PAD - p.rightWidth, p.y, p.rightTone.of(t), t.shadow);
        }
        pose.popMatrix();
    }

    static int mix(int a, int b, float part) {
        int out = 0;
        for (int shift = 0; shift < 32; shift += 8) out |= Math.round((a >>> shift & 255) * (1 - part) + (b >>> shift & 255) * part) << shift;
        return out;
    }

    /** 950, 5.4K, 54.3K, 107K, 1.25M */
    static String amount(double n) {
        if (n < 1000) return Long.toString(Math.round(n));
        double k = n / 1000;
        if (k < 999.5) return String.format(Locale.ROOT, k < 99.95 ? "%.1fK" : "%.0fK", k);
        return String.format(Locale.ROOT, k < 99_950 ? "%.2fM" : "%.0fM", k / 1000);
    }

    /** With one decimal as long as it is small. */
    static String few(double n) {
        return n < 9.95 ? String.format(Locale.ROOT, "%.1f", n) : amount(n);
    }

    static String time(long ms) {
        long m = Math.max(1, Math.round(ms / 60_000.0));
        return m < 60 ? "~" + m + "m" : "~" + m / 60 + "h " + m % 60 + "m";
    }
}
