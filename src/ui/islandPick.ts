// Title screen choices for a new island: how many rivals, what kind of land, and the code to share it or settle on a friend's.
import { DEFAULT_KIND, DEFAULT_MODE, GAME_MODES, ISLAND_KINDS, type GameModeId, type IslandKindId } from '../game/defs';
import { islandCode, parseIslandCode, randomSeed, type IslandPick } from '../game/islandCode';
import { $ } from './dom';
import { setupSegmented } from './segmented';

const MODE_KEY = 'nesos-mode';
const KIND_KEY = 'nesos-kind';

const remembered = <Id extends string>(key: string, options: { id: Id }[], fallback: Id) => options.find((o) => o.id === localStorage.getItem(key))?.id ?? fallback;

/** The mode and the kind of land last picked for a new island. */
export const preferredMode = () => remembered(MODE_KEY, GAME_MODES, DEFAULT_MODE);
export const preferredKind = () => remembered(KIND_KEY, ISLAND_KINDS, DEFAULT_KIND);

export interface IslandPickHandlers {
  onMode(mode: GameModeId): void;
  onIsland(pick: IslandPick): void;
}

/** Only for a new island: a saved one keeps its own. `first` is the one already in view. */
export function setupIslandPick(first: IslandPick, h: IslandPickHandlers) {
  let mode = preferredMode();
  let island = first;
  const code = $('island-code') as HTMLInputElement;

  const hintOf = <Id extends string>(options: { id: Id; hint: string }[], id: Id) => options.find((o) => o.id === id)!.hint;
  const showMode = setupSegmented('mode', {
    options: GAME_MODES,
    current: () => mode,
    hint: () => hintOf(GAME_MODES, mode),
    pick(id) {
      mode = id;
      localStorage.setItem(MODE_KEY, id);
      h.onMode(id);
    },
  });
  const showKind = setupSegmented<IslandKindId>('kind', {
    options: ISLAND_KINDS,
    current: () => island.kind,
    hint: () => hintOf(ISLAND_KINDS, island.kind),
    pick: (kind) => settle({ ...island, kind }),
  });
  const show = () => {
    showKind();
    code.value = islandCode(island);
    code.classList.remove('wrong');
  };
  function settle(pick: IslandPick) {
    island = pick;
    localStorage.setItem(KIND_KEY, pick.kind);
    h.onIsland(pick);
    show();
  }

  code.addEventListener('input', () => {
    const pick = parseIslandCode(code.value);
    code.classList.toggle('wrong', !pick);
  });
  code.addEventListener('change', () => {
    const pick = parseIslandCode(code.value);
    if (pick) settle(pick);
  });
  // a half-typed code goes back to the island in view
  code.addEventListener('blur', show);
  $('island-shuffle').addEventListener('click', () => settle({ ...island, seed: randomSeed() }));
  document.querySelector('.mode-pick')!.classList.remove('hidden');
  showMode();
  show();
}
