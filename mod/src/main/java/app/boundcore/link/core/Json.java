package app.boundcore.link.core;

import java.util.Collection;
import java.util.Map;

/** Writes one line of JSON. Only what the recorder needs, so the mod brings no library along. */
public final class Json {
    private final StringBuilder out = new StringBuilder("{");

    public Json(long time, String kind) {
        out.append("\"t\":").append(time).append(",\"k\":");
        text(out, kind);
    }

    public Json put(String key, Object value) {
        out.append(',');
        text(out, key);
        out.append(':');
        value(out, value);
        return this;
    }

    @Override
    public String toString() {
        return out + "}";
    }

    private static void value(StringBuilder b, Object v) {
        switch (v) {
            case null -> b.append("null");
            case Number n -> b.append(n);
            case Boolean o -> b.append(o);
            case Map<?, ?> m -> {
                b.append('{');
                String gap = "";
                for (Map.Entry<?, ?> e : m.entrySet()) {
                    b.append(gap);
                    text(b, e.getKey().toString());
                    b.append(':');
                    value(b, e.getValue());
                    gap = ",";
                }
                b.append('}');
            }
            case Collection<?> c -> {
                b.append('[');
                String gap = "";
                for (Object o : c) {
                    b.append(gap);
                    value(b, o);
                    gap = ",";
                }
                b.append(']');
            }
            default -> text(b, v.toString());
        }
    }

    private static void text(StringBuilder b, String s) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 32 || c == 0x2028 || c == 0x2029 || Character.isSurrogate(c)) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        b.append('"');
    }
}
