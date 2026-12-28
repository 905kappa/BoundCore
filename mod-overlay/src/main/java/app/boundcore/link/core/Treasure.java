package app.boundcore.link.core;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Your treasure maps. A map shows "433 / 1,785" until it is full. Then that line goes away, but a map you just found hasn't got it either,
 * so a map only counts as completed when its progress was there before.
 */
public final class Treasure {
    /** After a change of server your inventory is empty for a moment. */
    static final long SETTLE = 15_000;

    public static final class Item {
        public final String name;
        /** need is 0 as long as the map says nothing. */
        public int have, need;
        public boolean done;
        int missing;
        // How fast it fills
        long from = -1;
        int start;

        Item(String name) {
            this.name = name;
        }

        public double part() {
            return done ? 1 : need > 0 ? Math.min(1, (double) have / need) : 0;
        }

        /** Mining time until it is full at your pace so far, in ms, or -1. */
        public long left(long active) {
            long time = active - from;
            return done || need == 0 || from < 0 || time < Stats.LEAST || have <= start ? -1 : (long) ((double) (need - have) * time / (have - start));
        }
    }

    private final Map<String, Item> known = new HashMap<>();
    private List<Item> shown = List.of();
    private long joined = Long.MIN_VALUE / 2;
    public int version;

    public void joined(long now) {
        joined = now;
    }

    /** Once a second. Each map is its name and, if it says so, its progress as "433{}1,785". active is your mining time over all sessions. */
    public void see(List<List<String>> maps, long active, long now) {
        List<Item> next = new ArrayList<>();
        for (List<String> m : maps) {
            String name = name(m.getFirst());
            Item i = known.computeIfAbsent(name, Item::new);
            if (next.contains(i)) continue;
            next.add(i);
            i.missing = 0;
            if (m.size() > 1) {
                String[] n = m.get(1).split("\\{}");
                int have = (int) Stats.number(n[0]), need = (int) Stats.number(n[1]);
                if (have == i.have && need == i.need && !i.done && i.from >= 0) continue;
                // Another map of the same kind, or new counts
                if (i.from < 0 || need != i.need || have < i.have || active < i.from) {
                    i.from = active;
                    i.start = have;
                }
                i.have = have;
                i.need = need;
                i.done = have >= need;
                version++;
            } else if (i.need > 0 && !i.done) {
                i.done = true;
                version++;
            }
        }
        boolean moving = now - joined < SETTLE;
        for (Item i : shown) {
            if (next.contains(i)) continue;
            // While you drag a map around it isn't in any slot, so it gets a moment.
            if (++i.missing < 3 || moving) {
                next.add(Math.min(next.size(), shown.indexOf(i)), i);
                continue;
            }
            known.remove(i.name);
        }
        if (!next.equals(shown)) {
            shown = List.copyOf(next);
            version++;
        }
    }

    /** Completed ones first, then in the order in which they fill. */
    public List<Item> items() {
        if (shown.size() < 2) return shown;
        List<Item> out = new ArrayList<>(shown);
        out.sort((a, b) -> Boolean.compare(b.done, a.done));
        return out;
    }

    /** To remember for the next start of the game: name to {have, need, done}. */
    public Map<String, int[]> save() {
        Map<String, int[]> out = new HashMap<>();
        for (Item i : known.values()) if (i.need > 0) out.put(i.name, new int[]{i.have, i.need, i.done ? 1 : 0});
        return out;
    }

    public void load(Map<String, int[]> saved) {
        saved.forEach((name, n) -> {
            if (n == null || n.length < 3) return;
            Item i = new Item(name);
            i.have = n[0];
            i.need = n[1];
            i.done = n[2] == 1;
            known.put(name, i);
        });
    }

    /** "ꔜ{}Luxury Treasure Map" is a "Luxury Map". */
    static String name(String shown) {
        List<String> p = Texts.parts(shown);
        String s = p.isEmpty() ? shown : p.getLast();
        return s.replace("Treasure Map", "Map").strip();
    }
}
