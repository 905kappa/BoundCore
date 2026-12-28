package app.boundcore.link;

import app.boundcore.link.core.Face;
import com.google.common.hash.Hashing;
import com.mojang.blaze3d.platform.NativeImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.concurrent.CompletableFuture;
import net.minecraft.client.Minecraft;
import net.minecraft.client.resources.SkinManager;
import net.minecraft.core.ClientAsset;
import net.minecraft.util.Util;

/**
 * The head on your own skin, for your picture in the app. It asks the game for the skin of the account you play with
 * and never for anybody else's. The game has that skin on your disk already, so nothing is downloaded here.
 */
final class OwnFace {
    /** Null inside when the game doesn't know your skin yet. */
    static CompletableFuture<String> read(Minecraft client) {
        // The game may still be waiting for your profile, so never do this on its own thread.
        return CompletableFuture.supplyAsync(client::getGameProfile, Util.backgroundExecutor()).thenCompose(me -> {
            // Without this, for example offline, the game doesn't know what you look like.
            var textures = me.properties().get("textures").stream().findFirst();
            if (textures.isEmpty()) return CompletableFuture.completedFuture(null);
            boolean ownSkin = new String(Base64.getDecoder().decode(textures.get().value()), StandardCharsets.UTF_8).contains("\"SKIN\"");
            return client.getSkinManager().get(me).thenApplyAsync(skin -> skin.map(s -> face(client, s.body(), ownSkin)).orElse(null), Util.backgroundExecutor());
        });
    }

    private static String face(Minecraft client, ClientAsset.Texture skin, boolean ownSkin) {
        try (InputStream in = open(client, skin, ownSkin)) {
            if (in == null) return null;
            try (NativeImage image = NativeImage.read(in)) {
                return Face.of(image::getPixel, image.getWidth(), image.getHeight());
            }
        } catch (IOException e) {
            return null;
        }
    }

    private static InputStream open(Minecraft client, ClientAsset.Texture skin, boolean ownSkin) throws IOException {
        if (!(skin instanceof ClientAsset.DownloadedTexture own)) {
            // One of the game's own skins. It is only yours when you never chose another, otherwise yours failed to load.
            return ownSkin ? null : client.getResourceManager().open(skin.texturePath());
        }
        Path file = file(client.getSkinManager(), own.url());
        return Files.isRegularFile(file) ? Files.newInputStream(file) : null;
    }

    /** The game names the file after the last part of the skin's address. */
    @SuppressWarnings("deprecation")
    private static Path file(SkinManager skins, String url) {
        String name = Hashing.sha1().hashUnencodedChars(url.substring(url.lastIndexOf('/') + 1).replaceFirst("\\.[^.]*$", "")).toString();
        return skins.skinTextures.root.resolve(name.substring(0, 2)).resolve(name);
    }
}
