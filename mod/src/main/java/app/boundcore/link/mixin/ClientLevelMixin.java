package app.boundcore.link.mixin;

import app.boundcore.link.BoundCoreLink;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Every block the server changes passes through here. The mod only looks and never changes what happens. */
@Mixin(ClientLevel.class)
abstract class ClientLevelMixin {
    @Inject(method = "setServerVerifiedBlockState", at = @At("HEAD"))
    private void boundcore$blockChanged(BlockPos pos, BlockState state, int flags, CallbackInfo info) {
        BoundCoreLink.blockChanged((ClientLevel) (Object) this, pos, state);
    }
}
