package app.boundcore.link.core;

import java.util.function.IntBinaryOperator;

/** The front of the head on a skin, with the hat layer on top. */
public final class Face {
    /** 64 colours, row by row, each as six hex digits. Null when this isn't a skin. pixel gives ARGB. */
    public static String of(IntBinaryOperator pixel, int width, int height) {
        if (width < 64 || width % 64 != 0 || height != width && height * 2 != width) return null;
        int s = width / 64;
        boolean hat = height == width || seeThrough(pixel, s);
        StringBuilder out = new StringBuilder(384);
        for (int y = 8; y < 16; y++) {
            for (int x = 8; x < 16; x++) {
                int under = pixel.applyAsInt(x * s, y * s), over = hat ? pixel.applyAsInt((x + 32) * s, y * s) : 0, a = over >>> 24, c = 0;
                for (int shift = 16; shift >= 0; shift -= 8) c = c << 8 | ((over >> shift & 255) * a + (under >> shift & 255) * (255 - a) + 127) / 255;
                out.append(String.format("%06x", c));
            }
        }
        return out.toString();
    }

    /** Old skins without any clear pixel around the hat have no hat, the game leaves it out as well. */
    private static boolean seeThrough(IntBinaryOperator pixel, int s) {
        for (int y = 0; y < 16 * s; y++) for (int x = 32 * s; x < 64 * s; x++) if (pixel.applyAsInt(x, y) >>> 24 < 128) return true;
        return false;
    }
}
