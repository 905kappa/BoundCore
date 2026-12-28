package app.boundcore.link.core;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.regex.Pattern;

/**
 * The game's own display, which the server draws with boss bars: "26 / 26, 100 / 100, 87.7%" and "6 - B 1.25M 33.8K 6".
 * What stands behind those numbers are the short popups, such as an enchant that went off.
 */
public final class Hud {
    private static final Pattern FRACTION = Pattern.compile("^\\d[\\d,]* / \\d[\\d,]*$");
    private static final Pattern TURBO = Pattern.compile("^(?:\\d+(?:\\.\\d+)?%|READY)$", Pattern.CASE_INSENSITIVE);
    private static final Pattern RANK = Pattern.compile("^[A-Z]{1,2}$");
    private static final Pattern AMOUNT = Pattern.compile("^\\d[\\d,]*(?:\\.\\d+)?[KMBTkmbt]?$");
    private static final Pattern PRESTIGE = Pattern.compile("^\\d{1,3}$");

    public String turbo;
    /** prestige, rank, gems, shards, just as they are shown. */
    public List<String> money;
    /** A popup stays for 59 ticks, just under three seconds. One that is there for longer was replaced by another that looks the same. */
    private static final long STAYS = 3050;
    /** When each popup on the screen came, oldest first. */
    private Map<String, List<Long>> shown = new HashMap<>();

    /** Reads all boss bars and returns the popups that are new since the last call. */
    public List<String> read(List<String> bars, Predicate<String> isName, long time) {
        Map<String, Integer> now = new LinkedHashMap<>();
        List<String> fresh = new ArrayList<>();
        for (String bar : bars) {
            List<String> p = Texts.parts(bar);
            int end = -1;
            if (!p.isEmpty() && FRACTION.matcher(p.getFirst()).matches()) {
                for (int i = 0; i < p.size() && end < 0; i++) if (TURBO.matcher(p.get(i)).matches()) {
                    turbo = p.get(i);
                    end = i + 1;
                }
            } else for (int i = 1; i + 2 < p.size() && end < 0; i++) {
                if (!RANK.matcher(p.get(i)).matches() || !AMOUNT.matcher(p.get(i + 1)).matches() || !AMOUNT.matcher(p.get(i + 2)).matches()) continue;
                int at = i - 1;
                while (at >= 0 && !PRESTIGE.matcher(p.get(at)).matches()) at--;
                if (at < 0) continue;
                money = List.of(p.get(at), p.get(i), p.get(i + 1), p.get(i + 2));
                end = i + 3;
                if (end < p.size() && AMOUNT.matcher(p.get(end)).matches()) end++;
            }
            // A bar that isn't the game's own display may say anything, so it is left alone.
            if (end < 0) continue;
            for (String s : p.subList(end, p.size())) if (s.length() <= 60 && s.codePoints().anyMatch(Character::isLetter) && !isName.test(s)) now.merge(s, 1, Integer::sum);
        }
        Map<String, List<Long>> next = new HashMap<>();
        now.forEach((s, n) -> {
            List<Long> came = new ArrayList<>(shown.getOrDefault(s, List.of()));
            // Labels such as the name of your map stand there all the time. Only what an enchant or item says comes and goes.
            if (s.contains("|")) came.removeIf(t -> time - t >= STAYS);
            while (came.size() > n) came.removeFirst();
            while (came.size() < n) {
                came.add(time);
                fresh.add(s);
            }
            next.put(s, came);
        });
        shown = next;
        return fresh;
    }
}
