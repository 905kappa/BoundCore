package app.boundcore.link.core;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What the overlay shows about your session. A session starts with the first block you break and ends after three minutes without one.
 * Its numbers stay until the next block. The clock only runs while you mine, so a break never lowers a number per hour.
 * Gems come from your sales, never from a guess about the blocks you carry.
 */
public final class Stats {
    /** A longer gap between two blocks is a break and doesn't count. After OVER without a block, the session has ended. */
    static final long PAUSE = 60_000, OVER = 3 * 60_000, EARLY = 2000, HOUR = 3_600_000;
    /** With less mining than this, a number per hour says nothing yet. */
    static final long LEAST = 60_000;

    private static final List<String> NAMES = List.of("Affinity", "Alchemy", "Analyzer", "Arc", "Archaeologist", "Black Hole", "Blast", "Bore", "Byte", "Cascade", "Cavern Maker",
        "Chain Bomb", "Collector", "Combo Breaker", "Depth Charge", "Dig Site", "Double Up", "Expansion", "Fortune", "Geode", "High Roller", "Hot Streak", "Link", "Lucky Break",
        "Magnetic", "Materialist", "Melter", "Metamorphosis", "Minecart", "Mineralize", "Mother Lode", "Mystic Projection", "Numeration", "Opulence", "Overclock", "Pressure Point",
        "Prospector", "Pulse", "Rabbit's Foot", "Recycle", "Refine", "Reflex", "Reforge", "Revitalize", "Rewind", "Salvage", "Scatter Mine", "Scholar", "Spectrum", "Speculator",
        "Stacked Dice", "Strip Mine", "Sublimation", "Surge", "Synthesize", "Top Up", "Treasure Hunter", "Treasure Trail", "Tuner", "Twin Chisel", "Vein Mine", "X Mine");
    private static final Pattern SHARDS = Pattern.compile("^\\+([\\d,]+) Shards$");
    /** With some enchants the find carries their name: "ᴀʀᴄʜᴀᴇᴏʟᴏɢɪꜱᴛ | +624 Shards". Then no plain "+624 Shards" comes. */
    private static final Pattern FIND = Pattern.compile("^[^|]+ \\| \\+([\\d,]+) shards$");
    private static final Pattern EXTRACTOR = Pattern.compile("^crystal extractor \\| \\+([\\d,]+) shards$");
    private static final Pattern SALE = Pattern.compile("^\\S Sold ([\\d,]+) items? for [^\\d\\s]?([\\d,]+)\\. \\(Hover for details\\)");
    private static final String SMALL = "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ";

    /** One enchant and how often it went off. */
    public static final class Proc {
        public final String name;
        public int count;
        public long at;

        Proc(String name) {
            this.name = name;
        }
    }

    private record Early(String text, long time) {}

    private final Map<String, Proc> procs = new LinkedHashMap<>();
    private final List<Early> early = new ArrayList<>();
    private long active, last;
    /** All mining since the game started, over all sessions. */
    private long mining;
    private long shards;
    private int extractor;
    private int turbos;
    // Turbo's bar
    private double bar = -1;
    private boolean turboOn;
    private double rate;
    private long barAt;
    // Sales
    private long gems, soldAt;
    /** Blocks of this session since your last sale, and the older ones you still carry. -1 when nobody knows. */
    private int unsold, before = -1;
    /** How much of the last sale came from this session. What you sell right after it, without mining, is the rest of the same blocks. */
    private double share = 1;
    private boolean about;
    /** Goes up with every change, so the overlay only makes its texts new when there is something new. */
    public int version;

    public void reset() {
        procs.clear();
        early.clear();
        active = last = shards = gems = soldAt = 0;
        turbos = extractor = 0;
        if (before >= 0) before += unsold;
        unsold = 0;
        share = 1;
        about = false;
        version++;
    }

    /** Your own blocks, at least once a second while you mine. */
    public void mined(int blocks, long now) {
        if (blocks <= 0) return;
        if (ended(now)) reset();
        boolean first = last == 0;
        long gap = now - last;
        long more = !first && gap >= 0 && gap <= PAUSE ? gap : 1000;
        active += more;
        mining += more;
        last = now;
        unsold += blocks;
        if (first) {
            // A proc can show a moment before its block does.
            for (Early e : early) if (now - e.time <= EARLY) pop(e.text, e.time);
            early.clear();
        }
        version++;
    }

    public void pop(String shown, long now) {
        if (last == 0 || ended(now)) {
            early.removeIf(e -> now - e.time > EARLY);
            early.add(new Early(shown, now));
            return;
        }
        Matcher m = SHARDS.matcher(shown);
        if (m.matches()) {
            shards += number(m.group(1));
            version++;
            return;
        }
        if (shown.startsWith("+")) return;
        String text = letters(shown);
        // It pays out one shard with every hit and shows the sum so far.
        m = EXTRACTOR.matcher(text);
        if (m.matches()) {
            int sum = (int) number(m.group(1));
            shards += sum > extractor ? sum - extractor : sum;
            extractor = sum;
            version++;
            return;
        }
        String name = enchant(shown, text);
        if (name == null) return;
        // It says "2x for 12 blocks" once, and then with every block how many are left.
        if (name.equals("Affinity") && text.endsWith(" left")) return;
        m = FIND.matcher(text);
        if (m.matches()) shards += number(m.group(1));
        Proc p = procs.computeIfAbsent(name, Proc::new);
        p.count++;
        p.at = now;
        version++;
    }

    /** The enchant a popup is about. Unknown ones count as well, as long as they look like one: "ɴᴇᴡ ᴇɴᴄʜᴀɴᴛ | ...". */
    static String enchant(String shown, String text) {
        String best = null;
        for (String n : NAMES) {
            String k = n.toLowerCase(Locale.ROOT);
            if (text.startsWith(k) && (text.length() == k.length() || text.charAt(k.length()) == ' ') && (best == null || n.length() > best.length())) best = n;
        }
        if (best != null) return best;
        int end = shown.indexOf(" | ");
        if (end < 3 || end > 24 || !shown.substring(0, end).codePoints().allMatch(c -> c == ' ' || c == '\'' || SMALL.indexOf(c) >= 0)) return null;
        StringBuilder b = new StringBuilder();
        for (String w : text.substring(0, end).split(" ")) if (!w.isEmpty()) b.append(b.isEmpty() ? "" : " ").append(Character.toUpperCase(w.charAt(0))).append(w.substring(1));
        return b.isEmpty() ? null : b.toString();
    }

    /** Small capitals become normal letters, everything in lower case. */
    static String letters(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            int at = SMALL.indexOf(s.charAt(i));
            b.append(at >= 0 ? (char) ('a' + at) : Character.toLowerCase(s.charAt(i)));
        }
        return b.toString();
    }

    /** The bar fills to 100% and runs empty while Turbo is on. */
    public void turbo(String shown, long now) {
        double v;
        try {
            v = shown.equalsIgnoreCase("ready") ? 100 : Double.parseDouble(shown.replace("%", ""));
        } catch (NumberFormatException e) {
            return;
        }
        if (v == bar) return;
        if (bar >= 0 && v < bar) {
            if (!turboOn && bar >= 90) {
                turboOn = true;
                if (last > 0 && !ended(now)) turbos++;
            }
            rate = 0;
        } else if (v > bar) {
            turboOn = false;
        }
        if (v == 0) turboOn = false;
        bar = v;
        version++;
        if (turboOn || barAt == 0 || now - barAt > 10_000) {
            barAt = now;
            barFrom = v;
        } else if (now - barAt >= 3000) {
            // How fast it fills, evened out over the last stretch.
            double r = (v - barFrom) / (now - barAt);
            if (r > 0) rate = rate == 0 ? r : rate * .75 + r * .25;
            barAt = now;
            barFrom = v;
        }
    }

    private double barFrom;

    /** Another server: the bar starts from whatever it says next. */
    public void joined() {
        bar = -1;
        turboOn = false;
        rate = 0;
        barAt = 0;
        version++;
    }

    public void line(String text) {
        Matcher m = SALE.matcher(text);
        if (m.find()) sold((int) number(m.group(1)), number(m.group(2)));
    }

    private void sold(int items, long total) {
        if (active > 0) {
            // A sale after the session still belongs to it. Older blocks in it don't, so it only gets its share.
            // Without knowing what you carried, the number of items tells: it is close to the number of blocks you broke.
            if (unsold > 0) share = before > 0 ? (double) unsold / (before + unsold) : before < 0 && unsold < items * .75 ? (double) unsold / items : 1;
            if (share > .97) share = 1;
            else about = true;
            gems += Math.round(total * share);
            soldAt = active;
        }
        unsold = before = 0;
        version++;
    }

    /** Blocks you still carry, to remember for the next start of the game. -1 when nobody knows. */
    public int carried() {
        return before < 0 ? -1 : before + unsold;
    }

    public void carried(int blocks) {
        if (active == 0) before = blocks;
    }

    // ── What to show. -1 means: nothing to say yet ──
    public double shardsPerHour() {
        return active < LEAST ? -1 : (double) shards * HOUR / active;
    }

    /** Until your last sale, so blocks you haven't sold don't lower it. */
    public double gemsPerHour() {
        return soldAt < LEAST ? -1 : (double) gems * HOUR / soldAt;
    }

    /** Whether you sold anything from this session. */
    public boolean sold() {
        return soldAt > 0;
    }

    /** Whether a sale held older blocks too, so the gems are this session's share of it. */
    public boolean about() {
        return about;
    }

    public boolean ended(long now) {
        return last > 0 && now - last > OVER;
    }

    /** Whole minutes since the last block of a session that has ended, or -1 while there is none. */
    public int ago(long now) {
        return ended(now) ? (int) ((now - last) / 60_000) : -1;
    }

    /** Your mining time over all sessions. It never goes back. */
    public long mining() {
        return mining;
    }

    public double perHour(int count) {
        return active < LEAST ? -1 : (double) count * HOUR / active;
    }

    /** The ones that went off most come first. */
    public List<Proc> procs() {
        List<Proc> out = new ArrayList<>(procs.values());
        out.sort((a, b) -> b.count - a.count);
        return out;
    }

    public double bar() {
        return bar;
    }

    public boolean turboOn() {
        return turboOn;
    }

    /** Seconds until Turbo is ready at the pace of the last moments, or -1. */
    public int fullIn(long now) {
        if (turboOn || rate <= 0 || bar < 0 || bar >= 100 || now - last > 5000) return -1;
        return (int) Math.ceil((100 - bar) / rate / 1000);
    }

    public int turbos() {
        return turbos;
    }

    public long active() {
        return active;
    }

    public long shards() {
        return shards;
    }

    public long gems() {
        return gems;
    }

    public long last() {
        return last;
    }

    static long number(String s) {
        return Long.parseLong(s.replace(",", ""));
    }
}
