package app.boundcore.link;

import app.boundcore.link.core.Blocks;
import app.boundcore.link.core.LiveFile;
import app.boundcore.link.core.Recorder;
import app.boundcore.link.core.Texts;
import app.boundcore.overlay.Overlay;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientLifecycleEvents;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.event.client.player.ClientPlayerBlockBreakEvents;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Display;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Writes your own mining numbers on MineBounds to config/boundcore, for the BoundCore app.
 * It only reads what the game already knows. What it counts is also shown on the screen, see Overlay.
 * The only thing it ever sends is the command of a button you click in your inventory.
 */
public final class BoundCoreLink implements ClientModInitializer {
    private static final Logger LOG = LoggerFactory.getLogger("BoundCore Link");
    /** Players further away than this can't be mining the same spot. */
    private static final double NEAR = 96;
    private static final double SIGNS = 160;

    private static LiveFile file;
    private static Recorder recorder;
    private static boolean broken, seesBlocks;
    private static Set<String> blockIds;
    /** What was in each slot when it was last looked at, and what it said. Making the text of an item is slow, so it only happens for items that changed. */
    private static final int[] seen = new int[36];
    private static final Found[] found = new Found[36];
    private static List<List<String>> maps = List.of();
    /** Whether a popup holds the name of a player. Asking that means going through everybody online, and the same popups come again and again. */
    private static final Map<String, Boolean> names = new HashMap<>();
    private static long namesAt;
    private static final List<double[]> players = new ArrayList<>();
    private static ClientLevel level;
    private static int ticks;

    /** One slot: the text of the pickaxe with its kind, or a treasure map. */
    private record Found(List<String> pick, String kind, List<String> map) {}

    @Override
    public void onInitializeClient() {
        FabricLoader loader = FabricLoader.getInstance();
        String mod = version(loader, "boundcore-link"), game = version(loader, "minecraft");
        file = new LiveFile(loader.getConfigDir().resolve("boundcore"), LOG::warn);
        recorder = new Recorder(file::add);

        ClientPlayConnectionEvents.JOIN.register((connection, sender, client) -> client.execute(() -> safely(() -> {
            if (!onMineBounds(client)) return;
            seesBlocks = hooked();
            if (!seesBlocks) LOG.warn("Blocks can't be counted in this version of the game.");
            java.util.Arrays.fill(seen, 0);
            java.util.Arrays.fill(found, null);
            maps = List.of();
            names.clear();
            ticks = 0;
            recorder.join(now(), mod, game, seesBlocks);
        })));
        ClientPlayConnectionEvents.DISCONNECT.register((connection, client) -> client.execute(() -> safely(() -> recorder.leave(now()))));
        ClientLifecycleEvents.CLIENT_STOPPING.register(client -> {
            safely(() -> recorder.leave(now()));
            file.close();
        });
        ClientReceiveMessageEvents.GAME.register((text, overlay) -> heard(text, overlay));
        // Another mod may hide a line from the chat. It was still said.
        ClientReceiveMessageEvents.GAME_CANCELED.register((text, overlay) -> heard(text, overlay));
        ClientPlayerBlockBreakEvents.AFTER.register((world, player, pos, state) -> {
            if (recorder.on()) safely(() -> recorder.blocks.broke(spot(pos), id(state), now()));
        });
        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            if (recorder.on()) safely(() -> tick(client));
        });
        Overlay.start(recorder);
    }

    /** Called for every block the server changes, before it changes. */
    public static void blockChanged(ClientLevel world, BlockPos pos, BlockState state) {
        if (recorder == null || !recorder.on()) return;
        safely(() -> {
            Minecraft client = Minecraft.getInstance();
            if (world != client.level) return;
            BlockState was = world.getBlockState(pos);
            boolean aimed = client.options.keyAttack.isDown() && client.hitResult instanceof BlockHitResult hit && hit.getBlockPos().equals(pos);
            recorder.blocks.change(spot(pos), solid(was), solid(state), aimed, players, now());
        });
    }

    private static void heard(Component text, boolean overlay) {
        if (overlay || !recorder.on()) return;
        safely(() -> recorder.line(text.getString(), () -> hover(text), now()));
    }

    private static void tick(Minecraft client) {
        LocalPlayer me = client.player;
        ClientLevel world = client.level;
        if (me == null || world == null) return;
        long now = now();
        if (world != level) {
            level = world;
            recorder.world();
        }
        players.clear();
        for (AbstractClientPlayer p : world.players()) {
            // Characters of the server aren't in the player list.
            if (p != me && !p.isSpectator() && p.distanceTo(me) <= NEAR && client.getConnection().getPlayerInfo(p.getUUID()) != null) players.add(new double[]{p.getX(), p.getEyeY(), p.getZ()});
        }
        MobEffectInstance sight = me.getEffect(MobEffects.NIGHT_VISION);
        recorder.mine(sight == null ? 0 : sight.isInfiniteDuration() ? -1 : sight.getDuration(), now);
        List<String> bars = new ArrayList<>();
        for (var bar : client.gui.hud.getBossOverlay().events.values()) bars.add(bar.getName().getString());
        recorder.tick(bars, s -> isPlayer(client, s), at -> solid(world.getBlockState(new BlockPos(at.x(), at.y(), at.z()))) == null, players.size(), now);
        ticks++;
        if (ticks % 20 == 5) items(me, world, now);
        if (ticks % 60 == 15) signs(me, world, now);
        // Your skin can take a moment to load. After ten tries it isn't coming.
        if (ticks % 200 == 45 && ticks < 2000 && !recorder.hasFace()) face(client);
    }

    /** A problem with the picture is no reason to stop counting. */
    private static void face(Minecraft client) {
        try {
            OwnFace.read(client).whenComplete((colours, problem) -> {
                if (problem != null) LOG.warn("Your skin can't be read: {}", problem.toString());
                else if (colours != null) client.execute(() -> safely(() -> recorder.face(colours, now())));
            });
        } catch (RuntimeException | LinkageError e) {
            LOG.warn("Your skin can't be read: {}", e.toString());
        }
    }

    private static boolean isPlayer(Minecraft client, String text) {
        long now = now();
        if (now - namesAt > 30_000 || names.size() > 300) {
            namesAt = now;
            names.clear();
        }
        Boolean known = names.get(text);
        if (known == null) names.put(text, known = holdsName(client, text));
        return known;
    }

    private static boolean holdsName(Minecraft client, String text) {
        for (var p : client.getConnection().getOnlinePlayers()) {
            String name = p.getProfile().name();
            if (name.length() > 2 && text.contains(name)) return true;
            if (p.getTabListDisplayName() != null && text.length() > 2 && p.getTabListDisplayName().getString().contains(text)) return true;
        }
        return false;
    }

    /** The pickaxe and the treasure maps you carry. Nothing else in your inventory is looked at any further. */
    private static void items(LocalPlayer me, ClientLevel world, long now) {
        boolean changed = false;
        int held = me.getInventory().getSelectedSlot();
        for (int i = 0; i < seen.length; i++) {
            ItemStack stack = me.getInventory().getItem(i);
            int hash = ItemStack.hashItemAndComponents(stack);
            if (hash == seen[i]) continue;
            seen[i] = hash;
            found[i] = stack.isEmpty() ? null : look(stack, me, world);
            changed = true;
        }
        if (changed || held != heldBefore) {
            heldBefore = held;
            Found pick = null;
            List<List<String>> all = new ArrayList<>();
            for (int i = 0; i < found.length; i++) {
                Found f = found[i];
                if (f == null) continue;
                if (f.map != null) all.add(f.map);
                else if (f.pick != null && (pick == null || i == held)) pick = f;
            }
            maps = all;
            if (pick != null) recorder.pickaxe(pick.pick, pick.kind, now);
        }
        recorder.maps(maps, now);
    }

    private static int heldBefore = -1;

    private static Found look(ItemStack stack, LocalPlayer me, ClientLevel world) {
        List<String> tip = new ArrayList<>();
        for (Component line : stack.getTooltipLines(Item.TooltipContext.of(world), me, TooltipFlag.NORMAL)) tip.add(Texts.plain(line.getString()));
        if (Texts.isPickaxe(tip)) {
            var data = stack.get(DataComponents.CUSTOM_DATA);
            return new Found(tip, data == null ? null : data.copyTag().getString("hornet-pickaxe-base").orElse(null), null);
        }
        List<String> map = Texts.map(tip);
        return map == null ? null : new Found(null, null, map);
    }

    /** The price signs of the mines, and pets close to you. */
    private static void signs(LocalPlayer me, ClientLevel world, long now) {
        if (blockIds == null) {
            blockIds = new HashSet<>();
            BuiltInRegistries.BLOCK.keySet().forEach(k -> blockIds.add(k.getPath()));
        }
        record Sign(Entity e, String text, double away) {}
        List<Sign> found = new ArrayList<>();
        for (Entity e : world.entitiesForRendering()) {
            if (!(e instanceof Display.TextDisplay d) || d.textRenderState() == null) continue;
            double away = e.distanceTo(me);
            if (away > SIGNS) continue;
            String text = Texts.sign(Texts.plain(d.textRenderState().text().getString()), blockIds, away);
            if (text != null) found.add(new Sign(e, text, away));
        }
        found.sort(Comparator.comparingDouble(Sign::away));
        List<List<Object>> out = new ArrayList<>();
        for (Sign f : found.subList(0, Math.min(16, found.size()))) out.add(List.of(f.e.getBlockX(), f.e.getBlockY(), f.e.getBlockZ(), f.text));
        recorder.signs(out, List.of(me.getBlockX(), me.getBlockY(), me.getBlockZ()), now);
    }

    /** What shows when you point at a line of the chat. */
    private static String hover(Component text) {
        if (text.getStyle().getHoverEvent() instanceof HoverEvent.ShowText show) return show.value().getString();
        for (Component part : text.getSiblings()) {
            String s = hover(part);
            if (s != null) return s;
        }
        return null;
    }

    private static boolean onMineBounds(Minecraft client) {
        ServerData server = client.getCurrentServer();
        if (server == null) return false;
        String host = server.ip.toLowerCase(Locale.ROOT).replaceFirst(":\\d+$", "");
        // The second one is for tests on a computer of your own.
        return host.equals("minebounds.com") || host.endsWith(".minebounds.com") || Boolean.getBoolean("boundcore.test") && host.equals("localhost");
    }

    /** Whether the part that hears about blocks was put in place. */
    private static boolean hooked() {
        for (var m : ClientLevel.class.getDeclaredMethods()) if (m.getName().contains("boundcore$blockChanged")) return true;
        return false;
    }

    /** A mistake in here must never disturb the game. After the first one the mod goes quiet. */
    private static void safely(Runnable work) {
        if (broken) return;
        try {
            work.run();
        } catch (RuntimeException | LinkageError e) {
            broken = true;
            LOG.error("BoundCore Link stopped", e);
        }
    }

    private static Blocks.Spot spot(BlockPos p) {
        return new Blocks.Spot(p.getX(), p.getY(), p.getZ());
    }

    /** The id of a block, or null when there is nothing to mine. */
    private static String solid(BlockState s) {
        return s.isAir() || Blocks.helper(id(s)) ? null : id(s);
    }

    private static String id(BlockState s) {
        return BuiltInRegistries.BLOCK.getKey(s.getBlock()).getPath();
    }

    private static String version(FabricLoader loader, String id) {
        return loader.getModContainer(id).map(m -> m.getMetadata().getVersion().getFriendlyString()).orElse("");
    }

    private static long now() {
        return System.currentTimeMillis();
    }
}
