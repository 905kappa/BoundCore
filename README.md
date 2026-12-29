<p align="center"><img src="images/icon.png" width="96" alt=""></p>
<h1 align="center">BoundCore</h1>
<p align="center">A free companion app for <a href="https://minebounds.com">MineBounds</a> Exiles, for Windows, with its own Minecraft mod.</p>
<p align="center"><b><a href="https://github.com/905kappa/BoundCore/releases/latest/download/BoundCore-Setup.exe">⬇ Download the app</a></b> &nbsp;·&nbsp; <b><a href="https://github.com/905kappa/BoundCore/releases/latest/download/boundcore-link-0.5.0.jar">⬇ Read-only mod</a></b> &nbsp;·&nbsp; <b><a href="https://github.com/905kappa/BoundCore/releases/latest/download/boundcore-link-overlay-0.6.3.jar">⬇ Mod with overlay</a></b><br>Beta 2</p>

<p align="center"><a href="#1-install-the-app">Install the app</a> · <a href="#2-add-the-mod">Add the mod</a> · <a href="#3-measure-a-mining-session">Measure a session</a> · <a href="#updates">Updates</a> · <a href="#what-it-reads-and-what-it-sends">Privacy</a></p>

![The Home page with a player's profile, pet, stats, pickaxe and mining session](images/home.png)

BoundCore connects to your game and answers the questions you have while you mine. Which build earns the most with the levels I have? What should I buy next? What do I really make per hour?

**Accuracy comes first:** it simulates the mine block by block with your own enchant levels, and its predictions are corrected with real recorded mining sessions. It keeps getting better with every update.

<p align="center"><a href="https://youtu.be/8k2kAEfQd-4"><img src="images/video.jpg" width="640" alt="Watch the BoundCore video on YouTube"></a><br><b><a href="https://youtu.be/8k2kAEfQd-4">Watch the one-minute video</a></b></p>

## Find your best build

Pick a goal, such as gems, shards, XP or treasure maps. The **Build Explorer** plays the builds in a simulated mine with your own enchant levels and shows the best ones first.

![The Build Explorer with nine goals and the best builds for gems](images/explorer.png)

Can't decide between two builds? Put them side by side and see where each one wins.

![Two builds compared for gems, shards, XP, Turbo, blocks and procs](images/duel.png)

## Know what to buy next

**Next Move** turns your shards and gems into a plan, with the best buy first. It says how sure it is, and the plan stays the same until you make a new one.

![A Next Move plan that starts with a free build change and then a Turbo upgrade](images/next.png)

## Pick the right mutation

Choose any enchant and compare all 5 of its mutations at levels 1, 25, 50, 80 and 100. BoundCore names the best pick for 1, 2 or 3 slots and tells you why.

![All 5 mutations of Top Up compared, with the best pick for 1, 2 and 3 slots](images/mutations.png)

## See what you really earn

With the mod, **Live** counts your blocks, procs and Turbo while you mine. The **Mining log** keeps every session, works out your gems, shards and XP per hour, and compares them with what BoundCore expected.

| Live | Mining log |
| --- | --- |
| ![Blocks, sales, Turbo and enchant procs of a running session](images/live.png) | ![Three mining sessions with gems, shards and rank XP per hour](images/log.png) |

## See it in your game

The mod with the overlay shows your gems and shards per hour, procs, Turbo and treasure maps right on your screen. It's optional.

![The overlay with shards, enchant procs and Turbo, and the inventory buttons](images/overlay.png)

Drag the boxes where you want them, scroll to resize them and pick one of five themes. Gems count when you sell. The buttons above your inventory are Sell, Warps, Auction House and Spawn. Sell asks for a second click.

![The five overlay themes: BoundCore, Amethyst, Frost, Old map and Plain](images/themes.png)

## And there's more

| Market | Wiki |
| --- | --- |
| ![Blocks that pay more or less than usual right now](images/market.png) | ![The wiki page of Black Hole with the player's own level filled in](images/wiki.png) |
| Which blocks pay more than usual right now, and which ones to keep. | Every enchant, mine, pet and formula, with your own levels filled in. It works offline. |

- **Profile:** your rank, pet, enchant levels and progress over time, with your skin as the picture.
- **Timers:** Elder Mines and pet eggs, with reminders.
- **Export:** save a mining session as a file and share it.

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
| [With overlay: boundcore-link-overlay-0.6.3.jar](https://github.com/905kappa/BoundCore/releases/latest/download/boundcore-link-overlay-0.6.3.jar) | Also shows gems and shards per hour, Turbo, procs and treasure maps while you play, and adds buttons for Sell, Warps, Auction House and Spawn to your inventory. Press **H** to move things and change the settings (**J** if you also use Exiles+). |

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
