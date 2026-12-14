# Nesos

A cozy island builder set in ancient Greece (*nesos* is ancient Greek for "island"). Grow a camp into a marble polis, trade with the ports of the Mediterranean, win the favour of the gods and hold your own against rival islands. It runs in the browser, and everything you see and hear is made in code: there are no image or audio files.

**[Play it in your browser](https://federicobaldini.github.io/nesos/)**

![A polis raising its Great Temple, while 20 hoplites march on the rival island across the border](docs/screenshots/polis.jpg)

## Getting started

Pick a mode on the title screen: **Solo** (the default), or **1 to 3 rivals** for a challenge. Then pick the land:

| Island | What sets it apart |
| --- | --- |
| **Gentle** | A little of everything: a good first island |
| **Wooded** | Deep pine woods and little marble; woodcutters work 25% faster |
| **Marble** | White hills and few trees; quarries work 25% faster |
| **Volcanic** | Copper everywhere and few trees; barley fields and vineyards grow 25% more |
| **Windswept** | Barley fields grow 25% less, but harbors ship 40% more and trade routes cost half |

Every island has a short code: share it (you find it again in Settings), or type a friend's to settle on the same one.

A short tutorial, in the card under the stage panel, walks you through the first steps, points at what to click and ticks each one off as you do it. You can skip it with the X, and restart it from Settings.

![The tutorial on a new island](docs/screenshots/tutorial.jpg)

## How to play

### Building

- **Gather by hand**: click pines, marble rocks and fig trees for wood, marble and figs. Bronze Tools and Iron Tools each double what a click gathers.
- **Build** from the bottom bar (keys 1–9). Woodcutters, quarries and copper mines work faster for each pine, marble rock or copper vein next to them, up to 3.
- **Undo**: for 10 seconds after placing a building you can take it back for everything it cost (Z, or the button above the bar).
- **Speed**: run the island at 2× or 3× (F, or the button at the top). It drops back to normal when enemies are sighted.
- **Roads**: every building must touch a road linked to the Agora, or it won't work. Drag to lay roads (R). Demolish (X) removes roads and buildings for a few drachmae, and clears trees and rocks for free.
- **Work a building by hand**: click a building to select it, then each further click adds about a second of its production, using up its inputs as its workers do. It must be at work: linked to the Agora, staffed and not paused. Clicking faster does not make more, and wisdom cannot be made by hand.

### People and food

- Cottages give room for more people; people need food to grow, and hungry people work at half speed.
- Each building takes a fixed number of workers and produces in proportion to how many are there. Free citizens fill buildings by themselves.
- Click the population counter to see who works where and which buildings have problems, and to highlight building types on the map. P pauses or resumes the selected building.

### Happiness

- Ornaments, temples, the Baths and the Theatre make the cottages around them happier; kilns and foundries annoy them. Happy people draw settlers, so the town grows up to twice as fast. Two of a kind near a cottage count as one. While you place a building, the map shows what it reaches; press H to see how happy each cottage is, and why.
- Hold a **feast** at the Theatre: for bread, wine and oil, everyone is happy for 2 minutes and all buildings make 20% more. The town then needs a rest before the next one.
- Now and then the ports or your citizens **ask for goods** within a set time, for a reward. Ignoring them costs nothing.

![The happiness view: cottages coloured by how happy they are, with what cheers or annoys them outlined](docs/screenshots/happiness.jpg)

### Goods and production chains

- Carriers haul goods along the roads to the Agora or a Storehouse. The further from a depot, the less arrives; transport technologies upgrade porters to donkeys, ox carts and horse carts.
- Chains: barley → bread; olives → olive oil; grapes → wine; wool → cloth; wood → planks; marble → terracotta; copper ore + wood → bronze; papyrus + oil → scrolls.
- Schools and the Academy read scrolls and produce **wisdom**, needed for advanced technologies and the last stages.
- The top bar shows drachmae, food and wisdom; every other good is in the Goods panel, where you can pin it to the bar.

### Trade

Harbors, built on the coast facing the open sea, trade with the ports in the **Trade** window: the nearby coasts at first, then Naukratis, Cyprus, Tyre, Pontus and Corinth once you open a route to them. Each port buys and sells different goods at its own prices. For every good you choose **Hold**, **Sell** (ships what is above the stock you keep) or **Buy** (fills your stock up to a limit).

![The Trade window: ports on the left, an order for each good on the right](docs/screenshots/trade.jpg)

### Stages

Pay the stage cost to grow Camp → Hamlet → Village → Market Town → Town → City → Polis. Each stage raises new land from the sea and unlocks new buildings.

### Winning

Once your island is a Polis, raise the **Great Temple**: five phases, each needing the goods of different trades. Finishing it wins the game; with rivals you can also win by annexing all of them. You can go on playing after either. **Feats** (the star button) are optional goals, kept from one island to the next.

![The Great Temple in its fourth phase, in the middle of a polis](docs/screenshots/temple.jpg)

### Technologies

Press T for the technology tree: 49 discoveries in eight branches (crafts, farming, sea & trade, transport, civic life, learning, household, warfare). They cost drachmae, goods and wisdom, and each gives a permanent bonus. Six of them are a choice between two, such as Democracy or Tyranny: taking one closes the other for good.

![The technology tree, where some discoveries are a choice between two](docs/screenshots/tech.jpg)

### The gods

From the Hamlet on, build a Sanctuary and press G to make offerings to Poseidon, Dionysus, Hermes, Athena and Hephaestus. Each god grants four boons, from timed events to bonuses for how you lay out your town (right angles, twin buildings, road loops); some carry a price. Once a god has granted all four, Pandora's Jar can be opened: 10% more from every building, but every few minutes a misfortune flies out.

### Rivals and war

- With rivals, other islands share the sea. They grow by the same rules as yours, with a real economy run by their own governor.
- From the Village on they attack: a **raid** carries off goods, a **destruction** burns buildings, a **conquest** marches on the Agora and, if it holds it, makes you pay tribute for 10 minutes. Hoplites march out of the Barracks to meet each band; until they arrive, the attackers pillage and burn.
- Islands grow toward each other: once both reach the City stage their land meets, a wall marks the border, and armies can cross it on foot.
- Open the **War** panel (shield button) or click a rival island to send your hoplites against it: raid it for loot, burn it to set it back, or conquer it by holding its agora, which annexes its land, roads and buildings to your island. Each Barracks holds 4 hoplites. Over the sea you need a Harbor. While your army is away, fewer defend home, and hoplites back from an expedition need to rest before they can fight again.

### Settings

- **Difficulty**: Peaceful (rivals never attack), Easy (they never try to conquer), Normal or Hard.
- **Interface size**: Small, Medium or Large, kept within what the window has room for.

### Saving

Progress saves automatically in the browser. In Solo, up to 2 hours of time away are simulated when you come back; with rivals, time stops while you are away. Settings can export your save to a file and import it again, for example to move it to another computer.

## Controls

| Input | Action |
| --- | --- |
| Left click | Gather, select, build, work a selected building |
| Left drag | Lay roads |
| Right or middle drag, WASD, arrow keys | Pan |
| Scroll | Zoom |
| 1–9, R, X | Build menu, road tool, demolish |
| F | Game speed: 1×, 2×, 3× |
| H | Happiness view: each cottage's happiness, and what cheers or annoys it |
| Z | Undo the last building, within 10 seconds |
| T, G | Technologies, gods |
| P | Pause or resume the selected building |
| Esc, right click | Cancel; Esc with nothing to cancel pauses the game |

## Run it locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check and production build in dist/
npm run perf     # performance test in headless Chrome (see perf/README.md)
```

Built with TypeScript, Vite and the Canvas 2D API; music and sound effects are synthesized live with the Web Audio API. Every push to `main` is built and published to GitHub Pages by `.github/workflows/pages.yml`.
