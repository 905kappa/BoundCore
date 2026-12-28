package app.boundcore.link.core;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns what the server shows into plain text, and decides which chat lines may be written down.
 * Everything is left out unless a rule below lets it through, so chat and other players never reach the file.
 */
public final class Texts {
    private Texts() {}

    /** Icons and spacing of the resource pack, and line breaks, become {}. BoundCore reads the same notation from other files. */
    public static String plain(String s) {
        StringBuilder b = new StringBuilder();
        boolean gap = false;
        for (int i = 0; i < s.length(); ) {
            int c = s.codePointAt(i);
            i += Character.charCount(c);
            if (c == 0xA7) { // an old colour code and its letter
                if (i < s.length()) i++;
                continue;
            }
            int type = Character.getType(c);
            if (c == '\n' || type == Character.PRIVATE_USE || type == Character.UNASSIGNED) {
                if (!gap) b.append("{}");
                gap = true;
                continue;
            }
            if (Character.isISOControl(c)) continue;
            gap = false;
            b.appendCodePoint(c);
        }
        return b.toString();
    }

    public static List<String> parts(String plain) {
        List<String> out = new ArrayList<>();
        for (String p : plain.split("\\{}")) if (!p.isBlank()) out.add(p.strip());
        return out;
    }

    // ── Your own lines in the chat ──
    private static final Pattern SALE = Pattern.compile("^\\S Sold [\\d,]+ items? for \\S{1,20} \\(Hover for details\\)\\s*$");
    private static final Pattern BAG = Pattern.compile("^\\S You opened an? .{0,140}\\bBag of Shards and received \\S{1,20}\\s*$");
    private static final Pattern XP = Pattern.compile("^(?:XP Info|• (?:Total XP|XP to next rank): [\\d,.]+|(?:Melee|Ranged|Magic|Hunting) Lvl \\d+ · [\\d,]+/[\\d,]+ XP.{0,40})\\s*$");
    private static final Pattern RANK = Pattern.compile("^ +You (?:ranked up to \\S{1,2}|reached \\S{1,3} Prestige \\d+)\\.\\s*$");
    private static final Pattern PAST = Pattern.compile("^ +Hover to see stats about your previous mine\\.\\s*$");
    private static final Pattern TRIP = Pattern.compile("^(\\S (?:Teleporting to|Flying to|Teleported to the top of) )([^\\[\\]:]{1,40}?)\\.{1,3}\\s*$");
    private static final Pattern PLACE = Pattern.compile("^[A-Z]$|^[^\\x00-\\x7f]{1,2}$|.* (?:Mine|Grotto|Cavern|of Anubis|Chamber|Sanctum|of Despair|Level \\d)(?: \\(Cobalt\\))?$");

    /** A line to keep: its text, and whether what shows on hover belongs with it. Null for everything else. */
    public record Line(String text, boolean hover) {}

    public static Line own(String s) {
        // A line somebody wrote always holds their head.
        if (s.contains(" head]")) return null;
        if (SALE.matcher(s).matches()) return new Line(s.strip(), true);
        if (PAST.matcher(s).matches()) return new Line(s.strip(), true);
        if (BAG.matcher(s).matches() || XP.matcher(s).matches() || RANK.matcher(s).matches()) return new Line(s.strip(), false);
        Matcher m = TRIP.matcher(s);
        // A trip can go to a player. Then only the trip itself is kept, not where it went.
        if (m.matches()) return new Line(m.group(1) + (PLACE.matcher(m.group(2)).matches() ? m.group(2) : "?") + "...", false);
        return null;
    }

    // ── Floating text ──
    private static final Pattern PRICE = Pattern.compile("^\\D?\\d[\\d,]* \\([↑↓-] \\d+\\)$");
    private static final Pattern PET = Pattern.compile("^([^\\d\\[\\]:{}]{3,24} Lv \\d{1,3})(?:\\{}.*)?$");

    /** A price sign, the block names next to it, or a pet with its level. Null for any other text. */
    public static String sign(String plain, Set<String> blocks, double away) {
        List<String> parts = parts(plain);
        if (parts.size() > 1 && (parts.stream().allMatch(p -> PRICE.matcher(p).matches()) || parts.stream().allMatch(p -> isBlock(p, blocks)))) return String.join("{}", parts);
        Matcher m = PET.matcher(plain.strip());
        // Pet names are written in small capitals, player names never are.
        return away <= 12 && m.matches() && m.group(1).codePoints().anyMatch(c -> c > 0x250 && c < 0xF000) ? m.group(1) + "{}" : null;
    }

    private static boolean isBlock(String name, Set<String> blocks) {
        String id = name.toLowerCase(java.util.Locale.ROOT).replaceFirst("^block of (.+)$", "$1_block").replace(' ', '_');
        return blocks.contains(id) || id.equals("carnelian") || id.equals("cobalt") || id.equals("lapis_lazuli_ore") || id.equals("lapis_lazuli_block");
    }

    // ── Items ──
    private static final Pattern COUNT = Pattern.compile("^[\\d,]+\\{}[\\d,]+$");

    public static boolean isPickaxe(List<String> tip) {
        return tip.stream().anyMatch(l -> l.contains("ᴡᴇɪɢʜᴛ ʟɪᴍɪᴛ") || l.toLowerCase(java.util.Locale.ROOT).contains("weight limit"));
    }

    /** The name and the progress of a treasure map, without its owner. Null when it isn't one. */
    public static List<String> map(List<String> tip) {
        String name = tip.stream().limit(3).filter(l -> l.contains("Treasure Map")).findFirst().orElse(null);
        if (name == null) return null;
        List<String> out = new ArrayList<>(List.of(name));
        tip.stream().map(String::strip).filter(l -> COUNT.matcher(l).matches()).findFirst().ifPresent(out::add);
        return out;
    }
}
