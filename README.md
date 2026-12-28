<p align="center"><img src="images/icon.png" width="96" alt=""></p>
<h1 align="center">BoundCore</h1>
<p align="center">A free companion app for <a href="https://minebounds.com">MineBounds</a> Exiles, for Windows, with its own Minecraft mod.</p>
<p align="center"><b><a href="https://github.com/905kappa/BoundCore/releases/latest/download/BoundCore-Setup.exe">⬇ Download the app</a></b> &nbsp;·&nbsp; <b><a href="https://github.com/905kappa/BoundCore/releases/latest/download/boundcore-link-0.5.0.jar">⬇ Read-only mod</a></b> &nbsp;·&nbsp; <b><a href="https://github.com/905kappa/BoundCore/releases/latest/download/boundcore-link-overlay-0.6.1.jar">⬇ Mod with overlay</a></b><br>Beta 2</p>

![The Home page with a player's profile, stats, pickaxe and mining session](images/home.png)

## What it does

- **Overlay:** shows gems and shards per hour, procs, Turbo and treasure maps right in your game. It is optional and comes with one of the two mods.
- **Live:** counts your blocks, procs and Turbo while you mine.
- **Mining log:** shows what you really earn per hour with each build.
- **Build Explorer:** finds the best pickaxe builds for your enchant levels. Pick a goal, such as gems, shards or XP.
- **Mutations:** compares all 5 mutations of any enchant and says which one is better for you, and why.
- **Next Move:** makes a plan for your shards and gems, says how sure it is, and ticks off what you buy.
- **Market:** shows which blocks pay more than usual right now, and which ones to keep.
- **Pets:** shows the pet you have out next to your name.
- **Timers:** Elder Mines and pet eggs, with reminders.
- **Wiki:** every enchant, mine, pet and formula, with your own levels filled in. It works offline.

| Live | Build Explorer |
| --- | --- |
| ![Live](images/live.png) | ![Build Explorer](images/explorer.png) |
| **Next Move** | **Market** |
| ![Next Move](images/next.png) | ![Market](images/market.png) |

### The overlay in your game

![The overlay with shards, enchant procs and Turbo, and the inventory buttons](images/overlay.png)

Drag the boxes where you want them, scroll to resize them and pick one of five themes, one of them plain black. Gems count when you sell. The buttons above your inventory are Sell, Warps, Auction House and Spawn. Sell asks for a second click.

## 1. Install the app

You need 64-bit Windows 10 or 11.

1. [Download BoundCore-Setup.exe](https://github.com/905kappa/BoundCore/releases/latest/download/BoundCore-Setup.exe) and double-click it. It installs, opens and puts a shortcut on your desktop.
2. Follow the short setup. It also helps you with the mod.

**Windows may say "Windows protected your PC".** It does that for new apps without a paid certificate. If you downloaded the file from this page, click **More info**, then **Run anyway**.

## 2. Add the mod

The mod is called BoundCore Link. It fills in your pickaxe, enchant levels, gems, shards, rank and prices while you play, and makes the head of your skin your profile picture. It needs Minecraft Java **26.4.1** with **Fabric** and **Fabric API**.

1. Choose one of the two. Both connect to the app in the same way.

| Mod | What you get |
| --- | --- |
| [Read-only: boundcore-link-0.5.0.jar](https://github.com/905kappa/BoundCore/releases/latest/download/boundcore-link-0.5.0.jar) | Only connects your game to the app. Nothing on your screen. |
| [With overlay: boundcore-link-overlay-0.6.1.jar](https://github.com/905kappa/BoundCore/releases/latest/download/boundcore-link-overlay-0.6.1.jar) | Also shows gems and shards per hour, Turbo, procs and treasure maps while you play, and adds buttons for Sell, Warps, Auction House and Spawn to your inventory. Press **H** to move things and change the settings (**J** if you also use Exiles+). |

2. Put the file in your launcher:

| Launcher | What to do |
| --- | --- |
| **Lunar Client** | Make a profile with Fabric and 26.4.1, open its **Mods** and drag the file in. Lunar brings Fabric API along. [Lunar's guide](https://lunarclient.com/news/how-to-add-your-own-mods-to-lunar-client) |
| **Minecraft Launcher** | Run the [Fabric installer](https://fabricmc.net/use/installer/) for 26.4.1. Put [Fabric API](https://modrinth.com/mod/fabric-api) and the file into `%appdata%\.minecraft\mods`. |
| **Modrinth App, CurseForge, Prism and others** | Make a Fabric profile for 26.4.1, add Fabric API, open the profile's folder and put the file into `mods`. |

3. Start the game from that profile, join MineBounds and go to Exiles. The **Live** symbol in BoundCore turns green.
4. Type `/xpinfo` in the chat now and then. That is the only way to get your exact XP.

The read-only mod works on Lunar Client and CurseForge. The one with the overlay has only been tested on Lunar Client so far. The other launchers haven't been tested yet, so please [tell me](https://github.com/905kappa/BoundCore/issues/new/choose) how it goes.

**BoundCore doesn't see the mod?** It looks through all your drives, which can take a minute, and says what is missing. You can also press **Choose the folder yourself** and pick your `mods` folder.

You can also use BoundCore without the mod and type your numbers in.

## 3. Measure a mining session

1. Sell your blocks and type `/xpinfo`.
2. Press **Look for a mining session** in BoundCore. The session starts with the next block you break.
3. Mine. You can sell in between.
4. Sell again, type `/xpinfo` and press **End session**.

A session also ends when you leave the mine, stop mining for a minute or switch builds. If you upgrade one enchant by more than 5 levels during a session, that session is deleted, so end it first.

### Send me your sessions

Your sessions help make the predictions better, most of all with builds I don't use. In the **Mining log**, press **Export** on a session, or **Export all**. The file lands in your Downloads folder. Send it to me on Discord. It holds the numbers of your sessions, but no names, skin or chat.

### Prices

For the whole market, walk up to the price board in Wardenfall.

## Updates

- **The app:** the button at the bottom right says when there is a new version. Press it, then **Update now**. Your data stays.
- **The mod:** it can't update itself. BoundCore tells you when there is a new one and shows how to swap the file. Keep only one `boundcore-link` file in `mods`, also when you switch between the two.

To remove the app, open **Settings > Apps** in Windows. Your saved data stays in `%APPDATA%\BoundCore`. To remove the mod, delete its file from `mods`.

## What it reads and what it sends

- The mod only reads what your game already knows, and only on MineBounds. It never clicks, moves or mines. The read-only mod shows nothing on your screen. The one with the overlay sends a command only when you click its button.
- It writes your own numbers and the head of your own skin to a file on your PC, in `config/boundcore` of your game folder. It keeps no chat and no names of other players.
- To find your Minecraft, the app looks at the names of folders and files on your drives. It also reads your game's log to see how the game started and to pick up your own sales and rank-ups.
- Everything stays on your PC, unless you export a session and send the file to someone yourself. There is no account and no tracking.
- The app only goes online to check this page for a new version.

## Source code

This repository holds the source code of BoundCore: [app](app) is the Windows app, [mod](mod) is the read-only mod and [mod-overlay](mod-overlay) is the mod with the overlay.

## Something wrong?

[Report a problem](https://github.com/905kappa/BoundCore/issues/new/choose). Say what you did, what you saw and what you expected. A screenshot helps a lot. If the mod isn't found or doesn't connect, press **Copy info for help** in the app and paste that too. Your Windows name and your chat are left out.

BoundCore is in beta. Some values in the game aren't published, so a few numbers are estimates. The app marks them.

## Credits

<p><img src="images/kappa.png" width="40" align="middle" alt="Kappa's Minecraft head">&nbsp; <b>Made by Kappa</b></p>

BoundCore is an independent fan project. It is not made by or part of MineBounds. The game, its data and its pictures belong to MineBounds and come from the [Exiles Wiki](https://minebounds.com/wiki/enchants).
