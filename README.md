# Nesos

A cozy island builder set in ancient Greece, running in the browser. Built with TypeScript, Vite and Canvas 2D, with no image assets: all art is drawn in code.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

## Gameplay

- Click pines, marble rocks and fig trees to gather wood, marble and food.
- Build from the bottom bar (keys 1–9). Woodcutters, quarries and copper mines get faster with adjacent pines, marble rocks or copper veins, up to 3.
- Every building must touch a road linked to the Agora, or it won't work. Drag to paint roads (R). Demolish (X) removes roads and buildings for a few drachmae, and clears trees and rocks for free.
- Buildings need workers. Cottages raise the population cap, and people need food to grow. Hungry people work at half speed.
- Each building holds a fixed number of workers and produces in proportion to how many are present; free citizens fill buildings automatically.
- Carriers haul goods along the roads to the Agora or a Storehouse. Far from a depot, output drops; transport technologies upgrade porters to donkeys, ox carts and horse carts.
- Production chains: olives → olive oil; wood → planks; marble → terracotta; copper ore + wood → bronze; papyrus + oil → scrolls.
- Schools and the Academy read scrolls and produce wisdom, needed for advanced technologies and to become a Polis.
- Harbors, built on the coast, sell every resource you mark for sale for drachmae.
- Click the population counter to see who works where, which buildings have problems, and to highlight one or more building types on the map.
- The top bar shows drachmae, food and wisdom. Every other good is in the Goods panel, grouped, where you can mark it for sale or pin it to the bar.
- Pay the stage cost to grow Camp → Village → Town → Polis. Each stage raises new land from the sea and unlocks new buildings.
- Technologies (T): 48 discoveries in eight branches (crafts, farming, sea & trade, transport, civic life, learning, household, warfare). They cost drachmae, goods and wisdom, and give permanent bonuses.
- Three rival islands share the sea and grow stage by stage on their own. From the Village stage they attack: a raid carries off goods, a destruction burns buildings, a conquest marches on the Agora and, if it holds it, makes you pay tribute for 10 minutes. Barracks hoplites march out to meet each band and fight it off; until they arrive, the attackers pillage and burn. Attackers that come home with loot speed their island's growth; attackers lost set it back.
- The islands grow toward each other: once both reach the City stage their land meets, a wall marks the border, and armies can then cross it on foot.
- Open the War panel (shield button at the top) or click a rival island to send your own hoplites against it: raid it for drachmae and goods, burn it to set it back, or conquer it to annex it, so its land, roads and buildings become part of your island and you can build there. Each Barracks holds 4 hoplites: more Barracks, bigger army. Over the sea you need a Harbor (ships find their way round the coasts); while your hoplites are away, fewer defend your island.
- Difficulty (Settings): Peaceful (rivals never attack), Easy (they never try to conquer), Normal or Hard, which sets how far the strongest rival may grow ahead of you, how big and frequent its attacks are, and how often it comes to conquer.
- Progress autosaves to localStorage. Up to 2 hours of offline progress is simulated when you return.

## Controls

Left click: gather, select or build. Drag to paint roads. Right or middle drag, or WASD/arrow keys: pan. Scroll: zoom. T: technologies. Esc or right click: cancel.

## Code map

- `src/game/defs.ts`: all data (resources, buildings, stages, costs). Balance the game here.
- `src/game/island.ts`: procedural island generation from a seed.
- `src/game/game.ts`: simulation (production chains, workers, food, selling, stages, save).
- `src/render/art.ts`: procedural isometric sprites.
- `src/render/renderer.ts`: camera, water, tiles, depth sorting, picking, particles.
- `src/audio/audio.ts`: generative ancient Greek music (lyre, aulos, frame drum, drone) and synthesized sound effects (Web Audio API, no audio files).
- `src/ui/hud.ts`: DOM overlay (resource bar, categorized build menu with tooltips, stage and info panels, toasts).
- `src/ui/menus.ts`: title screen and settings modal.
- `src/ui/tech.ts`: technology tree modal.
- `src/ui/icons.ts`: hand-made SVG icons (no emoji).
- `src/main.ts`: input, game loop, saving.
