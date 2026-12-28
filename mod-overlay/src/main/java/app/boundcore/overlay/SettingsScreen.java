package app.boundcore.overlay;

import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.Supplier;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

/** Two columns: what is on the screen, and everything else. */
final class SettingsScreen extends Screen {
    private static final int WIDTH = 165, STEP = 22;

    SettingsScreen() {
        super(Component.literal("BoundCore overlay settings"));
    }

    @Override
    protected void init() {
        Settings s = Overlay.settings;
        int l = width / 2 - WIDTH - 4, r = width / 2 + 4, y = top();
        int row = 0;
        add(l, y + STEP * row++, () -> "Theme: " + s.theme.title, () -> s.theme = Theme.values()[(s.theme.ordinal() + 1) % Theme.values().length], null);
        toggle(l, y + STEP * row++, "Show overlay", () -> s.show, v -> s.show = v, null);
        for (Box b : Overlay.BOXES) toggle(l, y + STEP * row++, b.title, () -> s.places.get(b).on, v -> s.places.get(b).on = v, null);
        toggle(l, y + STEP * row++, "Turbo below procs", () -> s.turbo, v -> s.turbo = v, null);
        add(l, y + STEP * row++, () -> "Procs shown: up to " + s.rows, () -> s.rows = nextRows(s.rows), "The ones that go off most come first.");
        toggle(l, y + STEP * row, "Reduce animations", () -> s.calm, v -> s.calm = v, "Bars jump instead of glide, and procs don't light up.");
        row = 0;
        toggle(r, y + STEP * row++, "Sell button", () -> s.sell, v -> s.sell = v, null);
        toggle(r, y + STEP * row++, "Warps button", () -> s.warps, v -> s.warps = v, null);
        toggle(r, y + STEP * row++, "Auction House button", () -> s.auction, v -> s.auction = v, null);
        toggle(r, y + STEP * row++, "Spawn button", () -> s.spawn, v -> s.spawn = v, null);
        toggle(r, y + STEP * row++, "Sell confirmation", () -> s.confirmSell, v -> s.confirmSell = v, "Sell only sells after a second click.");
        add(r, y + STEP * row++, () -> "Move widgets", () -> minecraft.gui.setScreen(new MoveScreen()), null);
        addRenderableWidget(Button.builder(Component.literal("Reset session"), b -> {
            Overlay.resetSession();
            b.setMessage(Component.literal("Counts start again"));
        }).bounds(r, y + STEP * row++, WIDTH, 20).tooltip(Tooltip.create(Component.literal("Starts the overlay's counts again. Your sessions in the BoundCore app stay as they are."))).build());
        addRenderableWidget(Button.builder(Component.literal("Done"), b -> onClose()).bounds(r, y + STEP * row, WIDTH, 20).build());
    }

    private int top() {
        return Math.max(24, (height - 8 * STEP) / 2 + 6);
    }

    private static int nextRows(int now) {
        for (int n : Settings.ROWS) if (n > now) return n;
        return Settings.ROWS[0];
    }

    private void toggle(int x, int y, String name, BooleanSupplier is, Consumer<Boolean> set, String tip) {
        add(x, y, () -> name + ": " + (is.getAsBoolean() ? "ON" : "OFF"), () -> set.accept(!is.getAsBoolean()), tip);
    }

    private void add(int x, int y, Supplier<String> text, Runnable press, String tip) {
        addRenderableWidget(Button.builder(Component.literal(text.get()), b -> {
            press.run();
            b.setMessage(Component.literal(text.get()));
            Overlay.again();
        }).bounds(x, y, WIDTH, 20).tooltip(tip == null ? null : Tooltip.create(Component.literal(tip))).build());
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor g) {
        g.fill(0, 0, width, height, 0xA0000000);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        super.extractRenderState(g);
        g.centeredText(font, getTitle(), width / 2, top() - 15, 0xFFFFFFFF);
    }

    @Override
    public void removed() {
        Overlay.save();
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
