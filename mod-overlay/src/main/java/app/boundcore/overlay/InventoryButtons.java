package app.boundcore.overlay;

import java.util.List;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.gui.screens.inventory.InventoryScreen;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

/** Sell, Warps, Auction House and Spawn above your inventory. One click sends one command, the same one you would type. */
final class InventoryButtons {
    private static final int SIZE = 22, GAP = 3;
    /** The second click on Sell has to come within this time. */
    private static final long SURE = 3000, AGAIN = 500;
    /** Faster than this it was an accidental double-click, not a yes. */
    private static final long TOO_FAST = 300;
    private static long sent;

    private InventoryButtons() {}

    static void start() {
        // Exiles+ has its buttons above the inventory, so with both mods ours go below it.
        boolean below = FabricLoader.getInstance().isModLoaded("mbqol");
        ScreenEvents.AFTER_INIT.register((client, screen, width, height) -> {
            if (screen instanceof InventoryScreen inventory && Overlay.working() && Overlay.recorder.playing()) Overlay.guarded(() -> add(inventory, below));
        });
    }

    private static void add(InventoryScreen screen, boolean below) {
        Settings s = Overlay.settings;
        List<Tab> tabs = new java.util.ArrayList<>();
        if (s.sell) tabs.add(new Tab("Sell", "sell", Items.EMERALD, s.confirmSell, false));
        if (s.warps) tabs.add(new Tab("Warps", "warp", Items.COMPASS, false, false));
        if (s.auction) tabs.add(new Tab("Auction House", "ah", Items.GOLD_INGOT, false, false));
        // You have to stand still to be taken to spawn, so the inventory closes.
        if (s.spawn) tabs.add(new Tab("Spawn", "spawn", Items.ENDER_PEARL, false, true));
        if (tabs.isEmpty()) return;
        place(screen, tabs, below);
        Screens.getWidgets(screen).addAll(tabs);
        // The recipe book pushes the inventory to the side.
        ScreenEvents.beforeExtract(screen).register((any, g) -> place(screen, tabs, below));
    }

    private static void place(InventoryScreen screen, List<Tab> tabs, boolean below) {
        int y = below ? screen.topPos + screen.imageHeight + 4 : screen.topPos - SIZE - 4;
        for (int i = 0; i < tabs.size(); i++) {
            tabs.get(i).setX(screen.leftPos + i * (SIZE + GAP));
            tabs.get(i).setY(y);
        }
    }

    private static final class Tab extends AbstractButton {
        private final String name, command;
        private final ItemStack icon;
        private final boolean ask, close;
        private long asked;

        Tab(String name, String command, Item icon, boolean ask, boolean close) {
            super(0, 0, SIZE, SIZE, Component.literal(name));
            this.name = name;
            this.command = command;
            this.icon = new ItemStack(icon);
            this.ask = ask;
            this.close = close;
            setTooltip(Tooltip.create(Component.literal(name)));
        }

        @Override
        public void onPress(InputWithModifiers input) {
            long now = System.currentTimeMillis();
            if (ask && now - asked > SURE) {
                asked = now;
                setTooltip(Tooltip.create(Component.literal("Click again to sell")));
                return;
            }
            if (ask && now - asked < TOO_FAST) return;
            Minecraft client = Minecraft.getInstance();
            if (client.player == null || now - sent < AGAIN) return;
            sent = now;
            asked = 0;
            setTooltip(Tooltip.create(Component.literal(name)));
            client.player.connection.sendCommand(command);
            if (close) client.player.closeContainer();
        }

        @Override
        protected void extractContents(GuiGraphicsExtractor g) {
            Theme t = Overlay.settings.theme;
            boolean sure = asked > 0 && System.currentTimeMillis() - asked <= SURE;
            if (asked > 0 && !sure) {
                asked = 0;
                setTooltip(Tooltip.create(Component.literal(name)));
            }
            int x = getX(), y = getY();
            g.fill(x, y, x + width, y + height, t.back);
            g.outline(x, y, width, height, sure ? 0xFFFF6B6B : isHighlighted() ? t.accent : t.track);
            g.fakeItem(icon, x + 3, y + 3);
        }

        @Override
        protected void updateWidgetNarration(NarrationElementOutput output) {
            defaultButtonNarrationText(output);
        }
    }
}
