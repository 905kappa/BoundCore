package app.boundcore.link.core;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Counts blocks. Yours by hand, the ones that broke along with yours, and the ones that broke because of somebody else.
 * It only listens: the game tells it which block you broke, and the server tells it what every block became.
 */
public final class Blocks {
    /** Blocks that break this long after your last one can still come from your enchants. */
    static final long LINGER = 4000, ALONE = 15000, SETTLE = 3000, SERVER_SIDE = 10000;

    public record Spot(int x, int y, int z) {
        double to(double ox, double oy, double oz) {
            return Math.sqrt((x + .5 - ox) * (x + .5 - ox) + (y + .5 - oy) * (y + .5 - oy) + (z + .5 - oz) * (z + .5 - oz));
        }
    }

    private record Hit(Spot at, long time) {}
    private record Open(String block, long time) {}

    private final Map<Spot, Open> open = new HashMap<>();
    private final ArrayDeque<Hit> hits = new ArrayDeque<>();
    private long lastOwn = Long.MIN_VALUE / 2, lastPredicted = Long.MIN_VALUE / 2;
    private int tickGroup;

    public Map<String, Integer> hand = new TreeMap<>(), along = new TreeMap<>(), others = new TreeMap<>();
    public List<Integer> groups = new ArrayList<>();
    public int back, placed;
    /**
     * Breaks that came together while others were near, to learn whose they were: how many, how far from your last blocks,
     * how far from the nearest other player (both in blocks), and how long after your last block (ms).
     */
    public List<List<Integer>> blasts = new ArrayList<>();
    private int blast;
    private double blastMe, blastThem;

    /** Invisible blocks that servers use as helpers. To a miner they are air. */
    public static boolean helper(String id) {
        return id.equals("barrier") || id.equals("light") || id.equals("structure_void") || id.equals("moving_piston");
    }

    /** You broke a block. It counts once the server agrees. */
    public void broke(Spot at, String block, long now) {
        open.put(at, new Open(block, now));
        lastPredicted = now;
        hit(at, now);
    }

    private void hit(Spot at, long now) {
        hits.addLast(new Hit(at, now));
        while (hits.size() > 64) hits.removeFirst();
        lastOwn = now;
    }

    /**
     * The server says what a block is now. was and is are ids, or null for air.
     * aimed: you were digging exactly this block. players: where the others are, as x, y, z.
     */
    public void change(Spot at, String was, String is, boolean aimed, List<double[]> players, long now) {
        Open mine = open.get(at);
        if (mine != null) {
            open.remove(at);
            if (is == null) hand.merge(mine.block, 1, Integer::sum);
            else back++;
            return;
        }
        if (is != null) {
            if (was == null) placed++;
            return;
        }
        if (was == null) return;
        // Some servers break the block themselves, so the game never says that you did it.
        if (aimed && now - lastPredicted > SERVER_SIDE) {
            hand.merge(was, 1, Integer::sum);
            hit(at, now);
            return;
        }
        if (!players.isEmpty()) near(at, players, now);
        if (yours(at, players, now)) {
            along.merge(was, 1, Integer::sum);
            tickGroup++;
        } else others.merge(was, 1, Integer::sum);
    }

    private void near(Spot at, List<double[]> players, long now) {
        if (blast++ == 0) blastMe = blastThem = 999;
        blastMe = Math.min(blastMe, mine(at, now));
        for (double[] p : players) blastThem = Math.min(blastThem, at.to(p[0], p[1], p[2]));
    }

    /** How far this is from the blocks you just broke. */
    private double mine(Spot at, long now) {
        double me = 999;
        for (Hit h : hits) if (now - h.time <= LINGER) me = Math.min(me, at.to(h.at.x + .5, h.at.y + .5, h.at.z + .5));
        return me;
    }

    private boolean yours(Spot at, List<double[]> players, long now) {
        if (now - lastOwn > ALONE) return false;
        if (players.isEmpty()) return true;
        double me = mine(at, now), them = 999;
        for (double[] p : players) them = Math.min(them, at.to(p[0], p[1], p[2]));
        return me < them;
    }

    /** Once a tick. air says whether a block is still gone. */
    public void tick(java.util.function.Predicate<Spot> air, long now) {
        if (tickGroup > 1) groups.add(tickGroup);
        tickGroup = 0;
        if (blast > 1 && blasts.size() < 20) blasts.add(List.of(blast, (int) blastMe, (int) blastThem, (int) Math.min(99999, now - lastOwn)));
        blast = 0;
        for (Iterator<Map.Entry<Spot, Open>> it = open.entrySet().iterator(); it.hasNext(); ) {
            Map.Entry<Spot, Open> e = it.next();
            if (now - e.getValue().time < SETTLE) continue;
            if (air.test(e.getKey())) hand.merge(e.getValue().block, 1, Integer::sum);
            else back++;
            it.remove();
        }
    }

    public boolean any() {
        return !hand.isEmpty() || !along.isEmpty() || !others.isEmpty() || back > 0 || placed > 0;
    }

    public void clearCounts() {
        hand = new TreeMap<>();
        along = new TreeMap<>();
        others = new TreeMap<>();
        groups = new ArrayList<>();
        blasts = new ArrayList<>();
        back = placed = 0;
    }

    /** Another world: nothing you broke there will be answered any more. */
    public void forget() {
        open.clear();
        hits.clear();
        tickGroup = blast = 0;
    }

    public long lastOwn() {
        return lastOwn;
    }
}
