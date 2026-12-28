package app.boundcore.overlay;

import net.minecraft.client.gui.GuiGraphicsExtractor;

/** The looks to choose from. Each has its own colours and its own edge, all drawn with a handful of plain rectangles. */
enum Theme {
    CORE("BoundCore", 0xF00B1519, 0xFF2DD4BF, 0xFFE6F4F1, 0xFF8FA9A6, 0xFF5EEAD4, 0xFF6EE7A0, 0xFF1D3036, true) {
        @Override
        void edge(GuiGraphicsExtractor g, int w, int h) {
            g.fill(0, 0, 2, h, accent);
        }
    },
    AMETHYST("Amethyst", 0xF0171226, 0xFFA78BFA, 0xFFEFEAFB, 0xFF9E94B8, 0xFFC4B5FD, 0xFF86EFAC, 0xFF2D2546, true) {
        @Override
        void edge(GuiGraphicsExtractor g, int w, int h) {
            corner(g, 0, 0, 1, 1);
            corner(g, w, 0, -1, 1);
            corner(g, 0, h, 1, -1);
            corner(g, w, h, -1, -1);
        }

        private void corner(GuiGraphicsExtractor g, int x, int y, int dx, int dy) {
            g.fill(x, y, x + 6 * dx, y + dy, accent);
            g.fill(x, y + dy, x + dx, y + 5 * dy, accent);
        }
    },
    FROST("Frost", 0xF0142033, 0xFF93C5FD, 0xFFF1F7FF, 0xFF93A7C2, 0xFFBFDBFE, 0xFF7DE3B0, 0xFF26374F, true) {
        @Override
        void edge(GuiGraphicsExtractor g, int w, int h) {
            g.fill(0, 0, w, 1, accent);
            g.fill(0, h - 1, w, h, 0xFF26374F);
        }
    },
    MAP("Old map", 0xF5E9D9B0, 0xFF8A5A2B, 0xFF3B2A17, 0xFF7A6240, 0xFF7A3E12, 0xFF2F6B2F, 0xFFCDB887, false) {
        @Override
        void edge(GuiGraphicsExtractor g, int w, int h) {
            g.outline(0, 0, w, h, accent);
        }
    },
    PLAIN("Plain", 0x73000000, 0xFFFFFFFF, 0xFFFFFFFF, 0xFFC4C4C4, 0xFFFFFFFF, 0xFF7CFC9A, 0x59FFFFFF, true) {
        @Override
        void edge(GuiGraphicsExtractor g, int w, int h) {}
    };

    final String title;
    final int back, accent, text, soft, value, good, track;
    final boolean shadow;

    Theme(String title, int back, int accent, int text, int soft, int value, int good, int track, boolean shadow) {
        this.title = title;
        this.back = back;
        this.accent = accent;
        this.text = text;
        this.soft = soft;
        this.value = value;
        this.good = good;
        this.track = track;
        this.shadow = shadow;
    }

    abstract void edge(GuiGraphicsExtractor g, int w, int h);

    void box(GuiGraphicsExtractor g, int w, int h) {
        g.fill(0, 0, w, h, back);
        edge(g, w, h);
    }
}
