package app.boundcore.overlay;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

/** Opens with H. Drag a box to move it, scroll to resize it, right-click to turn it on or off. */
final class MoveScreen extends Screen {
    private static final int WIDTH = 110, SNAP = 4;
    private Box held;
    private double grabX, grabY;

    MoveScreen() {
        super(Component.literal("BoundCore overlay"));
    }

    @Override
    protected void init() {
        int x = width / 2, y = height / 2 - 10;
        addRenderableWidget(Button.builder(Component.literal("Reset session"), b -> {
            Overlay.resetSession();
            b.setMessage(Component.literal("Counts start again"));
        }).bounds(x - WIDTH - 3, y, WIDTH, 20).build());
        addRenderableWidget(Button.builder(Component.literal("Reset layout"), b -> Overlay.settings.places = Settings.standard()).bounds(x + 3, y, WIDTH, 20).build());
        addRenderableWidget(Button.builder(Component.literal("Settings"), b -> minecraft.gui.setScreen(new SettingsScreen())).bounds(x - WIDTH - 3, y + 24, WIDTH, 20).build());
        addRenderableWidget(Button.builder(Component.literal("Done"), b -> onClose()).bounds(x + 3, y + 24, WIDTH, 20).build());
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor g) {
        g.fill(0, 0, width, height, 0x80000000);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        Overlay.guarded(() -> boxes(g));
        g.nextStratum();
        super.extractRenderState(g);
        if (held == null) {
            String how = "Drag to move, scroll to resize, right-click to turn on or off";
            int half = font.width(how) / 2 + 5;
            g.fill(width / 2 - half, height / 2 - 32, width / 2 + half, height / 2 - 16, 0xC0101010);
            g.centeredText(font, how, width / 2, height / 2 - 28, 0xFFFFFFFF);
        }
        if (!Overlay.settings.show) g.centeredText(font, "The overlay is off. You can turn it on in the settings.", width / 2, height / 2 + 42, 0xFFFFD479);
    }

    private void boxes(GuiGraphicsExtractor g) {
        long now = System.currentTimeMillis();
        for (Box b : Overlay.BOXES) {
            Settings.Place p = Overlay.settings.places.get(b);
            b.make(Overlay.stats(), Overlay.treasure(), Overlay.settings, font, now, false);
            // Nothing counted yet: made-up numbers show how big it will be.
            if (b.empty() || Overlay.stats().active() == 0 && b != Box.MAPS) b.make(Overlay.stats(), Overlay.treasure(), Overlay.settings, font, now, true);
            b.draw(g, font, Overlay.settings, p, width, height, now);
            int x = b.left(p, width), y = b.top(p, height), w = Math.round(b.width * p.scale), h = Math.round(b.height * p.scale);
            if (!p.on) {
                g.fill(x, y, x + w, y + h, 0xC0101010);
                g.centeredText(font, "Off", x + w / 2, y + h / 2 - 4, 0xFFFF8A8A);
            }
            if (b == held || held == null && b == at(g.mouseX(), g.mouseY())) {
                g.outline(x - 1, y - 1, w + 2, h + 2, 0xFFFFFFFF);
                String name = b.title + (p.scale == 1 ? "" : "  " + Math.round(p.scale * 100) + "%");
                int tx = Math.clamp(x, 2, Math.max(2, width - font.width(name) - 2)), ty = y > 12 ? y - 11 : y + h + 3;
                g.text(font, name, tx, ty, 0xFFFFFFFF);
            }
        }
    }

    private Box at(double x, double y) {
        for (int i = Overlay.BOXES.length - 1; i >= 0; i--) {
            Box b = Overlay.BOXES[i];
            Settings.Place p = Overlay.settings.places.get(b);
            int l = b.left(p, width), t = b.top(p, height);
            if (x >= l && y >= t && x < l + b.width * p.scale && y < t + b.height * p.scale) return b;
        }
        return null;
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (super.mouseClicked(event, doubleClick)) return true;
        Box b = at(event.x(), event.y());
        if (b == null) return false;
        Settings.Place p = Overlay.settings.places.get(b);
        if (event.isRightMouse()) p.on = !p.on;
        else if (event.isLeftMouse()) {
            held = b;
            grabX = event.x() - b.left(p, width);
            grabY = event.y() - b.top(p, height);
        }
        return true;
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dx, double dy) {
        if (held == null) return super.mouseDragged(event, dx, dy);
        put(held, (int) Math.round(event.x() - grabX), (int) Math.round(event.y() - grabY));
        return true;
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        if (held == null) return super.mouseReleased(event);
        held = null;
        return true;
    }

    @Override
    public boolean mouseScrolled(double x, double y, double sideways, double by) {
        Box b = held != null ? held : at(x, y);
        if (b == null || by == 0) return super.mouseScrolled(x, y, sideways, by);
        Settings.Place p = Overlay.settings.places.get(b);
        int l = b.left(p, width), t = b.top(p, height);
        p.scale = Math.clamp(Math.round(p.scale * 10 + Math.signum(by)) / 10f, .5f, 3);
        put(b, l, t);
        return true;
    }

    /** Puts a box at this spot and remembers it from the nearest edge. Close to an edge it snaps to it. */
    private void put(Box b, int x, int y) {
        Settings.Place p = Overlay.settings.places.get(b);
        int w = Math.round(b.width * p.scale), h = Math.round(b.height * p.scale);
        x = Math.clamp(x, 0, Math.max(0, width - w));
        y = Math.clamp(y, 0, Math.max(0, height - h));
        if (x < SNAP) x = 0;
        if (width - w - x < SNAP) x = width - w;
        if (y < SNAP) y = 0;
        if (height - h - y < SNAP) y = height - h;
        int middle = x + w / 2;
        p.sideX = middle < width / 3 ? -1 : middle > width * 2 / 3 ? 1 : 0;
        p.x = p.sideX < 0 ? x : p.sideX > 0 ? width - w - x : x - (width - w) / 2;
        p.sideY = y + h / 2 > height / 2 ? 1 : -1;
        p.y = p.sideY > 0 ? height - h - y : y;
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (Overlay.key.matches(event)) {
            onClose();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public void removed() {
        Overlay.again();
        Overlay.save();
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
