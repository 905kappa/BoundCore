package app.boundcore.overlay;

import app.boundcore.link.core.Recorder;
import app.boundcore.link.core.Stats;
import app.boundcore.link.core.Treasure;
import com.mojang.blaze3d.platform.InputConstants;
import java.io.IOException;
import java.nio.file.Path;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Shows your numbers on the screen. It gets them from the recorder, which counts them anyway. */
public final class Overlay {
    private static final Logger LOG = LoggerFactory.getLogger("BoundCore Overlay");
    /** Texts are made new this often at most, however much happens. */
    private static final long EVERY = 250;

    static Settings settings;
    static Recorder recorder;
    static KeyMapping key;
    private static Path file;
    private static boolean broken;
    private static long madeAt;
    private static int madeStats = -1, madeMaps = -1;
    private static int madeAgo = -1;

    private Overlay() {}

    public static void start(Recorder from) {
        recorder = from;
        FabricLoader loader = FabricLoader.getInstance();
        file = loader.getConfigDir().resolve("boundcore").resolve("overlay.json");
        settings = Settings.load(file);
        recorder.stats.carried(settings.carried);
        recorder.treasure.load(settings.maps);

        key = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.boundcore-link.menu", InputConstants.KEY_H, KeyMapping.Category.register(Identifier.fromNamespaceAndPath("boundcore-link", "overlay"))));
        ClientLifecycleEvents.CLIENT_STARTED.register(client -> guarded(() -> ownKey(client.options)));
        HudElementRegistry.attachElementBefore(VanillaHudElements.CHAT, Identifier.fromNamespaceAndPath("boundcore-link", "overlay"), g -> {
            if (!broken) hud(g);
        });
        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            if (broken) return;
            while (key.consumeClick()) if (client.gui.screen() == null && recorder.on()) client.gui.setScreen(new MoveScreen());
        });
        InventoryButtons.start();
        ClientPlayConnectionEvents.DISCONNECT.register((connection, client) -> client.execute(Overlay::save));
        ClientLifecycleEvents.CLIENT_STOPPING.register(client -> save());
    }

    /** Exiles+ opens its own menu with H. With both on the same key, one would close the other. */
    private static void ownKey(Options options) {
        KeyMapping theirs = KeyMapping.get("key.mbqol.hud_editor");
        boolean clash = theirs != null && key.same(theirs) && !key.isUnbound();
        if (clash) set(options, InputConstants.KEY_J, true);
        else if (settings.otherKey && theirs == null) {
            if (key.matches(InputConstants.Type.KEYBOARD.getOrCreate(InputConstants.KEY_J))) set(options, InputConstants.KEY_H, false);
            else settings.otherKey = false;
        }
    }

    private static void set(Options options, int to, boolean other) {
        key.setKey(InputConstants.Type.KEYBOARD.getOrCreate(to));
        KeyMapping.resetMapping();
        options.save();
        settings.otherKey = other;
        save();
    }

    static Stats stats() {
        return recorder.stats;
    }

    static Treasure treasure() {
        return recorder.treasure;
    }

    /** Runs once for every frame, so nothing in here may take time. */
    private static void hud(GuiGraphicsExtractor g) {
        Minecraft client = Minecraft.getInstance();
        if (!settings.show || !recorder.playing() || client.gui.screen() instanceof MoveScreen || client.gui.hud.getDebugOverlay().showDebugScreen()) return;
        guarded(() -> {
            long now = System.currentTimeMillis();
            refresh(client, now);
            for (Box b : BOXES) {
                Settings.Place p = settings.places.get(b);
                if (p.on && !b.empty()) b.draw(g, client.font, settings, p, g.guiWidth(), g.guiHeight(), now);
            }
        });
    }

    static final Box[] BOXES = Box.values();

    private static void refresh(Minecraft client, long now) {
        if (now - madeAt < EVERY && now >= madeAt) return;
        Stats s = stats();
        Treasure t = treasure();
        int ago = s.ago(now);
        if (s.version == madeStats && t.version == madeMaps && ago == madeAgo) return;
        madeAgo = ago;
        madeAt = now;
        madeStats = s.version;
        madeMaps = t.version;
        for (Box b : BOXES) if (settings.places.get(b).on) b.make(s, t, settings, client.font, now, false);
    }

    /** After a change in the settings or the counts everything is made new with the next frame. */
    static void again() {
        madeStats = -1;
        madeAt = 0;
        for (Box b : BOXES) b.narrow();
    }

    static void resetSession() {
        stats().reset();
        again();
    }

    static void save() {
        if (settings == null) return;
        settings.carried = stats().carried();
        settings.maps = treasure().save();
        try {
            settings.save(file);
        } catch (IOException e) {
            LOG.warn("The settings of the overlay can't be saved: {}", e.toString());
        }
    }

    /** A mistake in the overlay must never disturb the game or the recording. After the first one it stays away. */
    static void guarded(Runnable work) {
        if (broken) return;
        try {
            work.run();
        } catch (RuntimeException | LinkageError e) {
            broken = true;
            LOG.error("The overlay stopped", e);
        }
    }

    static boolean working() {
        return !broken;
    }
}
