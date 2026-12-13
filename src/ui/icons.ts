// Hand-made SVG icons: goods in their own colours, buildings on a marble plaque, interface icons as ink outlines. No emoji anywhere.
import type { BuildingId, ResourceId } from '../game/defs';

type UiIcon =
  | 'road'
  | 'demolish'
  | 'people'
  | 'worker'
  | 'music'
  | 'musicOff'
  | 'sound'
  | 'daytime'
  | 'screen'
  | 'settings'
  | 'close'
  | 'undo'
  | 'download'
  | 'upload'
  | 'sell'
  | 'buy'
  | 'lock'
  | 'warning'
  | 'sleep'
  | 'noroad'
  | 'check'
  | 'info'
  | 'star'
  | 'tent'
  | 'megaron'
  | 'stoa'
  | 'scroll'
  | 'tools'
  | 'food'
  | 'cart'
  | 'pin'
  | 'eye'
  | 'caret'
  | 'pause'
  | 'play'
  | 'shield'
  | 'trident'
  | 'mask'
  | 'obol'
  | 'anvil'
  | 'jar'
  | 'heart';
export type IconId = ResourceId | BuildingId | UiIcon;
type StageLook = 'tent' | 'megaron' | 'stoa';

/** A picture on a 48-unit grid: its shapes (filled with `color` unless they set their own fill, outlined in ink), and the finer lines drawn over them. */
type Glyph = [shape: string, lines: string, color: string];

const INK = '#3a2c25';
const CLAY = '#cf6a43';
const FLAME = '#f2a33a';
const MARBLE = '#f3efe6';
const DARK_WOOD = '#6e4a2f';

/** Goods, and the looks of the Agora shown for each stage. */
const GOODS: Record<ResourceId | StageLook, Glyph> = {
  wood: ['<rect x="9" y="15" width="27" height="8.5" rx="4.25"/><rect x="12" y="25.5" width="27" height="8.5" rx="4.25"/><circle cx="31.7" cy="19.2" r="4.25" fill="#e0b57c"/><circle cx="34.7" cy="29.7" r="4.25" fill="#e0b57c"/>', '<circle cx="31.7" cy="19.2" r="1.5"/><circle cx="34.7" cy="29.7" r="1.5"/><path d="M14 19.2h9M17 29.7h9"/>', '#b07a48'],
  stone: ['<path d="M13 19l11-5.5 11 5.5v11.5L24 36l-11-5.5z"/><path d="M24 24.5L35 19v11.5L24 36z" fill="#d6cfc0"/>', '<path d="M13 19l11 5.5L35 19M28 30l3-1.5"/>', MARBLE],
  fish: ['<path d="M30 24l8-6.5v13z"/><path d="M9 24c5-7.5 15-8.5 22 0-7 8.5-17 7.5-22 0z"/>', '<circle cx="15" cy="22.5" r=".9"/><path d="M19.5 19.5c1.6 3 1.6 6.5 0 9.5"/>', '#7fa7c4'],
  figs: ['<path d="M24 12c1.5 0 2.5 1.3 2.5 2.8 4.5 1.7 8 6.4 8 11.7a10.5 10.5 0 0 1-21 0c0-5.3 3.5-10 8-11.7 0-1.5 1-2.8 2.5-2.8z"/><path d="M25 12.5c1.5-2.5 4.5-3.5 7-3-1 2.5-4 3.8-7 3z" fill="#97ad74"/>', '<path d="M19.5 23.5c-1.2 3.2-.6 6.5 1.6 8.6"/>', '#7b4a8a'],
  grain: ['<path d="M24 38V20" fill="none"/><ellipse cx="24" cy="12" rx="2.6" ry="4"/><ellipse cx="20" cy="17.5" rx="2.4" ry="3.8" transform="rotate(-30 20 17.5)"/><ellipse cx="28" cy="17.5" rx="2.4" ry="3.8" transform="rotate(30 28 17.5)"/><ellipse cx="20" cy="24" rx="2.4" ry="3.8" transform="rotate(-30 20 24)"/><ellipse cx="28" cy="24" rx="2.4" ry="3.8" transform="rotate(30 28 24)"/><ellipse cx="20" cy="30.5" rx="2.4" ry="3.8" transform="rotate(-30 20 30.5)"/><ellipse cx="28" cy="30.5" rx="2.4" ry="3.8" transform="rotate(30 28 30.5)"/>', '', '#e3c25a'],
  bread: ['<path d="M10 31c0-8.5 6.3-14 14-14s14 5.5 14 14v1.5c0 1-.8 1.5-1.5 1.5h-25c-.8 0-1.5-.5-1.5-1.5z"/>', '<path d="M16.5 22.5l2 5M23 20l2 5.5M29.5 22.5l2 5"/>', '#e0a85a'],
  olives: ['<path d="M24 11c0 5-1.5 9-4.5 12M24 11c1 6 3.5 10 5.5 13" fill="none"/><path d="M24 10c6 .5 10.5 4 11 9.5-6-.3-10.5-4-11-9.5z" fill="#97ad74"/><path d="M23 11c-5 1.5-8.5 5-9 10 5-.8 8.5-4.8 9-10z" fill="#97ad74"/><ellipse cx="19" cy="28" rx="5" ry="6.5" transform="rotate(-20 19 28)"/><ellipse cx="29.5" cy="30" rx="5" ry="6.5" transform="rotate(15 29.5 30)"/>', '<path d="M17 25.5c.5-1 1.3-1.6 2-1.8M27.6 27.3c.6-.9 1.4-1.4 2.2-1.5" stroke="#c9d3a0"/>', '#5b5a3a'],
  oil: ['<path d="M20.5 14c-3.6.3-5 3-4 6.5l1.8-.6c-.6-2.4.2-3.8 2.4-4zM27.5 14c3.6.3 5 3 4 6.5l-1.8-.6c.6-2.4-.2-3.8-2.4-4z"/><path d="M21 9h6v4.5c5 2 8.5 6.5 8.5 12S31.5 36 27 38h-6c-4.5-2-8.5-7-8.5-12.5s3.5-10 8.5-12z"/><path d="M13.3 22.5h21.4v3.5H13.3z" fill="#2b2420"/>', '<path d="M21 13.5h6M15 30h18"/>', CLAY],
  grapes: ['<path d="M24 11.5c0-2 1-3.5 3-4.5" fill="none"/><path d="M26 9c3-3 8-3 10 0-2.5 2.5-7 2.5-10 0z" fill="#97ad74"/><circle cx="17" cy="15" r="3.6"/><circle cx="24" cy="15" r="3.6"/><circle cx="31" cy="15" r="3.6"/><circle cx="20.5" cy="21.5" r="3.6"/><circle cx="27.5" cy="21.5" r="3.6"/><circle cx="17" cy="28" r="3.6"/><circle cx="24" cy="28" r="3.6"/><circle cx="31" cy="28" r="3.6"/><circle cx="20.5" cy="34" r="3.4"/><circle cx="27.5" cy="34" r="3.4"/>', '', '#7b4a8a'],
  wine: ['<path d="M22.3 27h3.4v5.5h-3.4zM16 36.5h16l-3.5-4.5h-9zM11 18h-3a3 3 0 0 0 0 6h4v-2h-4a1 1 0 0 1 0-2h3zM37 18h3a3 3 0 0 1 0 6h-4v-2h4a1 1 0 0 0 0-2h-3z"/><path d="M11 17h26c0 6.5-5.8 10.5-13 10.5S11 23.5 11 17z"/><path d="M13.5 19h21c-.8 3.5-5 6-10.5 6s-9.7-2.5-10.5-6z" fill="#7a2335" stroke="none"/>', '', CLAY],
  wool: ['<path d="M33 32c3 2 4 5 3 7" fill="none"/><circle cx="24" cy="25" r="11"/>', '<path d="M15 21c5 2 13 2 18 0M13.5 26c6 2 15 2 21 0M16 31c4 1.5 12 1.5 16 0"/>', '#f4eee0'],
  cloth: ['<path d="M11 15h26v6H11z"/><path d="M11 23h26v6H11z" fill="#f1e2c6"/><path d="M11 31h26l-2 5H13z" fill="' + CLAY + '"/>', '<path d="M14 26h4v-1.5h4V26h4v-1.5h4V26h4"/>', '#2f6fa8'],
  planks: ['<rect x="9" y="13" width="30" height="6" rx="1"/><rect x="9" y="21" width="30" height="6" rx="1" fill="#c48e55"/><rect x="9" y="29" width="30" height="6" rx="1"/>', '<path d="M13 16h8M25 24h10M15 32h7"/>', '#d9a56a'],
  terracotta: ['<path d="M8 20h32v12.5a5.3 5.5 0 0 1-10.6 0 5.4 5.5 0 0 1-10.8 0 5.3 5.5 0 0 1-10.6 0z" fill="#b9573a"/><path d="M8 10h32v15.5a5.3 5.5 0 0 1-5.3-5 5.35 5.5 0 0 1-10.7 0 5.35 5.5 0 0 1-10.7 0 5.3 5.5 0 0 1-5.3 5z" fill="#e08a5f"/>', '<path d="M18.6 27v5.5M29.4 27v5.5M13.3 10v10.5M24 10v10.5M34.7 10v10.5"/>', CLAY],
  ore: ['<path d="M10 33l4-10 8-5 7 3 7 2 3 8-4 5H14z"/>', '<path d="M18 27l2 1M26 30l2-1M30 25l1.5 1M22 22.5l1 .8" stroke="#4fa08a" stroke-width="2.4"/>', '#8a6a55'],
  bronze: ['<path d="M7.5 37l3.5-11h9l3.5 11zM24.5 37l3.5-11h9l3.5 11z"/><path d="M16 25l3.5-11h9L32 25z" fill="#dca24f"/>', '<path d="M21.6 17.5h4.8M13 29.5h5M30 29.5h5" stroke="#ffe0a0" stroke-width="2.4"/>', '#b8742e'],
  paper: ['<path d="M12 15h22v20l-3 3-3.5-2.5L24 38l-3.5-2.5L17 38l-5-3z"/><rect x="8" y="9" width="32" height="8" rx="4" fill="#d9bf7c"/><circle cx="36" cy="13" r="4" fill="#f6ecc9"/>', '<path d="M36 13.6a1 1 0 1 1 1-1"/><path d="M17.5 18v16M23 18v16M28.5 18v16" stroke="#b79a55"/><path d="M13.5 22h19M13.5 27h19M13.5 32h19" stroke="#b79a55"/>', '#ecd9a0'],
  scrolls: ['<rect x="10" y="17" width="28" height="14" rx="2"/><rect x="8" y="15" width="5" height="18" rx="2.5" fill="#d8c49a"/><rect x="35" y="15" width="5" height="18" rx="2.5" fill="#d8c49a"/>', '<path d="M16 21h16M16 25h16M16 29h10"/>', '#f4e7cf'],
  wisdom: ['<path d="M20 36v4M28 36v4" stroke="#d98a24" stroke-width="3.5"/><path d="M12 8l7 3.5c3.2-1 6.8-1 10 0L36 8c1 3.5.8 6.5 0 9 2.5 9.5 0 20-12 21-12-1-14.5-11.5-12-21-.8-2.5-1-5.5 0-9z"/><path d="M24 24c5 0 7 3 7 6.5S28 37 24 37s-7-3-7-6.5 2-6.5 7-6.5z" fill="#f1dfbd" stroke="none"/><circle cx="18.3" cy="19" r="5" fill="#fff6dc"/><circle cx="29.7" cy="19" r="5" fill="#fff6dc"/><path d="M22 22.5h4l-2 4.5z" fill="#f2a33a"/>', '<circle cx="18.8" cy="19" r="1.7" stroke-width="2.4"/><circle cx="29.2" cy="19" r="1.7" stroke-width="2.4"/><path d="M20.5 31l1.5 1.5 1.5-1.5M24.5 31l1.5 1.5 1.5-1.5" stroke="#9a6a43"/>', '#a8764a'],
  gold: ['<circle cx="24" cy="24" r="15"/><path d="M20 35.5c1-2.5.5-4-.5-5.5-3-2-4.5-5-4-9 .6-5 4.5-8 9-8 4.8 0 7.5 2.8 7.8 6.5l2.7 5-2.5 1 .3 4c-.8 1.5-2.8 1.5-4.8 1.3l-.5 4.7z" fill="#a86f1e" stroke="none"/>', '<path d="M17 20c3.5-1 9-1 14.5-1.5" stroke="#f6d77a" stroke-width="2.2"/>', '#f0c04e'],
  tent: ['<path d="M9 36L24 10l15 26z"/><path d="M21 36l3-8 3 8z" fill="#5a4434"/>', '<path d="M24 10l-4 26M24 10l4 26" stroke="' + CLAY + '"/>', '#f3ead8'],
  megaron: ['<path d="M12 21h24v15H12z"/><path d="M10 21l14-9 14 9z" fill="' + CLAY + '"/>', '<path d="M16 24v12M32 24v12M21 36v-8h6v8"/>', '#f7f1e3'],
  stoa: ['<path d="M8 18h32v3H8zM10 21h3v13h-3zM16.5 21h3v13h-3zM22.5 21h3v13h-3zM28.5 21h3v13h-3zM35 21h3v13h-3zM7 34h34v4H7z"/><path d="M8 18l16-6 16 6z" fill="' + CLAY + '"/>', '', '#f1e2c6'],
};

/** Buildings, on a marble plaque: their own picture, or the good they make. */
const BUILT: Record<BuildingId, Glyph | ResourceId> = {
  hall: ['<path d="M11 21.5h26V25H11zM13 25h3v9h-3zM19 25h3v9h-3zM26 25h3v9h-3zM32 25h3v9h-3zM10 34h28v4H10z"/><path d="M10 20.5L24 12l14 8.5z" fill="' + CLAY + '"/>', '', MARBLE],
  house: ['<path d="M14 22h20v14H14z"/><path d="M10.5 23.5L24 14l13.5 9.5z" fill="' + CLAY + '"/><path d="M21.5 36v-7.5h5V36z" fill="#5a4434"/>', '', '#f7f1e3'],
  woodcutter: 'wood',
  quarry: 'stone',
  garden: 'grain',
  fishery: 'fish',
  orchard: 'figs',
  mill: 'bread',
  olivegrove: 'olives',
  vineyard: 'grapes',
  fold: 'wool',
  oilpress: 'oil',
  winery: 'wine',
  weaver: 'cloth',
  sawmill: 'planks',
  kiln: 'terracotta',
  mine: 'ore',
  papermaker: 'paper',
  foundry: 'bronze',
  scriptorium: 'scrolls',
  school: 'wisdom',
  harbor: ['<path d="M23 11h2v18h-2z" fill="' + DARK_WOOD + '"/><path d="M15.5 13h17v11h-17z" fill="#f3e6c8"/><path d="M7 28.5h31c2 0 3.5-1 4-3l-1.5 4.5c-1 2.5-3 5-6 5H13c-2.5 0-4.5-2-6-6.5z"/>', '<path d="M20 13v11M28 13v11" stroke="' + CLAY + '"/><circle cx="36" cy="30.5" r=".9" stroke="#fff"/>', DARK_WOOD],
  storehouse: ['<path d="M12 19h24v17H12z"/><path d="M11 19l13-7 13 7z" fill="' + CLAY + '"/><path d="M19 36v-9h10v9z" fill="#5a4434"/>', '', '#e2d6bf'],
  barracks: ['<path d="M31.6 11.2l2.2.8-9.6 26.5-2.2-.8z" fill="' + DARK_WOOD + '"/><path d="M34.6 5l.4 7-3.6-1.3z" fill="#9aa0a6"/><circle cx="21" cy="26" r="10.5"/>', '<circle cx="21" cy="26" r="7.8" stroke="#8a5d1f"/><path d="M17 30l4-8.5 4 8.5" stroke="#7a2335" stroke-width="2"/>', '#c98b3c'],
  academy: ['<path d="M22 37c-6.5-1.5-11-7-11-14 0-4 1.3-7.5 3.5-10.5M26 37c6.5-1.5 11-7 11-14 0-4-1.3-7.5-3.5-10.5" fill="none"/><ellipse cx="13.5" cy="30" rx="2" ry="4" transform="rotate(-40 13.5 30)"/><ellipse cx="11.5" cy="23" rx="2" ry="4" transform="rotate(-10 11.5 23)"/><ellipse cx="13" cy="16.5" rx="2" ry="4" transform="rotate(20 13 16.5)"/><ellipse cx="34.5" cy="30" rx="2" ry="4" transform="rotate(40 34.5 30)"/><ellipse cx="36.5" cy="23" rx="2" ry="4" transform="rotate(10 36.5 23)"/><ellipse cx="35" cy="16.5" rx="2" ry="4" transform="rotate(-20 35 16.5)"/>', '', '#6f8a3e'],
  theater: ['<path d="M8 31a16 13 0 0 1 32 0h-6a10 8 0 0 0-20 0z"/><path d="M14 31a10 8 0 0 1 20 0h-5a5 4 0 0 0-10 0z" fill="#ddd5c6"/><path d="M19 31a5 4 0 0 1 10 0v2H19z" fill="#dca86a"/><path d="M8 33h32v4H8z" fill="' + CLAY + '"/>', '<path d="M24 18v5M14.5 21.5l3.5 4M33.5 21.5l-3.5 4"/>', MARBLE],
  baths: ['<path d="M10 27a14 12 0 0 1 28 0z" fill="' + CLAY + '"/><path d="M8 27h32v10H8z"/><path d="M13 31h22v6H13z" fill="#6fb9cf"/>', '<path d="M16 34h4M25 34h6"/><path d="M18 12c-1.5-1.5 1.5-3 0-4.5M24 11c-1.5-1.5 1.5-3 0-4.5M30 12c-1.5-1.5 1.5-3 0-4.5" stroke="#8fa9b5"/>', MARBLE],
  greatTemple: ['<path d="M8 19L24 9l16 10z" fill="' + CLAY + '"/><path d="M8 19h32v4H8z" fill="#2f6fa8"/><path d="M10 23h3.5v11H10zM16.8 23h3.5v11h-3.5zM27.7 23h3.5v11h-3.5zM34.5 23H38v11h-3.5zM6 37h36v3.5H6zM8 34h32v3H8z"/><path d="M21.8 25h4.4v9h-4.4z" fill="#ffdf86" stroke="none"/>', '<circle cx="24" cy="15" r="1.8" fill="#e8b84a" stroke="none"/>', MARBLE],
  lighthouse: ['<path d="M18 38l2-18h8l2 18zM17 17h14v3H17z"/><path d="M24 6c3 3.5 4.5 6 4 8.5-.4 2-2 3.5-4 3.5s-3.6-1.5-4-3.5c-.4-2.4 1-5 4-8.5z" fill="' + FLAME + '"/>', '<path d="M20.5 27h7M19.8 33h8.4"/>', '#e2d6bf'],
  sanctuary: ['<path d="M24 9c4 4 6.5 7.5 6 11-.4 3-3 5-6 5s-5.6-2-6-5c-.5-3.5 2-7 6-11z" fill="' + FLAME + '"/><path d="M14 26h20v4H14zM16 30h16v6H16zM12 36h24v3H12z"/>', '<path d="M19 33h10" stroke="' + CLAY + '"/>', MARBLE],
  cypresses: ['<path d="M18 34v4M30 34v4" fill="none"/><path d="M18 9c3.5 4 5 10 5 15s-2 10-5 10-5-5-5-10 1.5-11 5-15zM30 13c3 3.5 4.5 8.5 4.5 13s-2 8-4.5 8-4.5-3.5-4.5-8 1.5-9.5 4.5-13z"/>', '', '#2f6a3e'],
  shrine: ['<path d="M20 18h8v16h-8zM15 34h18v4H15z"/><circle cx="24" cy="13" r="4.5"/>', '<path d="M20.5 22c2 1.5 5 1.5 7 0" stroke="#5a984a"/>', MARBLE],
  fountain: ['<path d="M31.5 19c2 2 2.5 5 2 10" fill="none" stroke="#6fa8cf" stroke-width="2.5"/><path d="M21 12h6v14h-6zM27 16h4v3h-4z"/><path d="M10 30h28v3c0 3-3 5-6 5H16c-3 0-6-2-6-5z"/><path d="M12 30h24v2.5H12z" fill="#6fa8cf" stroke="none"/>', '', MARBLE],
  statue: ['<path d="M28 17l6-6" fill="none"/><path d="M15 32h18v6H15z" fill="' + MARBLE + '"/><path d="M20.5 15h7l1.5 9-2 1 .5 7h-7l.5-7-2-1z"/><circle cx="24" cy="11" r="3"/>', '', '#c98b3c'],
  flowers: ['<path d="M24 38V22M16 38V28M32 38V28" fill="none" stroke="#4f7a38" stroke-width="2.5"/><circle cx="24" cy="16" r="5.5"/><circle cx="15" cy="25" r="4.5" fill="#f0c84e"/><circle cx="33" cy="25" r="4.5" fill="#a45fb0"/>', '<circle cx="24" cy="16" r="1.5"/><circle cx="15" cy="25" r="1.2"/><circle cx="33" cy="25" r="1.2"/>', '#d9586a'],
  pergola: ['<path d="M11 20h3v18h-3zM34 20h3v18h-3z" fill="' + DARK_WOOD + '"/><path d="M8 14h32v6H8z"/><path d="M20 20c0 5 2 9 4 9s4-4 4-9z" fill="#7a4a86"/>', '<path d="M14 14v6M20 14v6M28 14v6M34 14v6"/>', '#6aa04c'],
  exedra: ['<path d="M8 22c2-9 30-9 32 0v12h-6v-6c-3-5-17-5-20 0v6H8z"/>', '<path d="M14 28c1-6 19-6 20 0"/>', MARBLE],
  sundial: ['<path d="M20 26h8v10h-8zM14 36h20v3H14z"/><path d="M11 12h26c0 8-5 14-13 14s-13-6-13-14z"/>', '<path d="M24 12v11M24 12l-8 8M24 12l8 8"/>', MARBLE],
  mosaic: ['<path d="M8 10h32v28H8z"/><path d="M12 14h24v20H12z" fill="#6fa8cf"/><path d="M14 28c4-11 14-12 20-5-5-1-8 0-10 3-3 3-7 3-10 2z" fill="' + MARBLE + '"/>', '', CLAY],
  tholos: ['<path d="M9 20L24 8l15 12z" fill="' + CLAY + '"/><path d="M11 20h26v3H11zM13 23h3v11h-3zM19 23h3v11h-3zM26 23h3v11h-3zM32 23h3v11h-3zM9 34h30v4H9z"/>', '', MARBLE],
};

/** Interface icons: ink outlines in the game's palette. */
const LINE: Record<Exclude<UiIcon, StageLook>, string> = {
  // tools and UI
  food: '<path d="M3 12h18l-2 8H5z" fill="#c48e55"/><path d="M4 15.5h16M5 12l2 8M19 12l-2 8M12 12v8"/><path d="M5 12c0-3 3-5 6-5s5 2 5 5z" fill="#e0a85a"/><circle cx="17" cy="9.5" r="2.5" fill="#6b3a6b"/>',
  eye: '<path d="M2 12c2.5-4.5 6-6.5 10-6.5s7.5 2 10 6.5c-2.5 4.5-6 6.5-10 6.5S4.5 16.5 2 12z" fill="#f6f1e4"/><circle cx="12" cy="12" r="3.2" fill="#2f6fa8"/><circle cx="12" cy="12" r="1.2" fill="#2b2420" stroke="none"/>',
  pin: '<path d="M9 3h6l-1 6 3 3H7l3-3z" fill="#cf6a43"/><path d="M12 12v9"/>',
  caret: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5" stroke-width="2.8"/>',
  pause: '<rect x="6" y="5" width="4.5" height="14" rx="1" fill="#f4e7cf"/><rect x="13.5" y="5" width="4.5" height="14" rx="1" fill="#f4e7cf"/>',
  shield: '<circle cx="12" cy="12" r="8.5" fill="#c98b3c"/><circle cx="12" cy="12" r="5.5" fill="#cf6a43"/><path d="M12 8.5l1 2.5h2.5l-2 1.7.8 2.6L12 13.8l-2.3 1.5.8-2.6-2-1.7H11z" fill="#f1e2c6" stroke="none"/>',
  play: '<path d="M7 4.5l12 7.5-12 7.5z" fill="#97ad74"/>',
  cart: '<path d="M3 9h13v6H3z" fill="#c48e55"/><path d="M16 12h5"/><circle cx="8" cy="17.5" r="3" fill="#e0b57c"/><circle cx="8" cy="17.5" r=".8" fill="#3a2c25" stroke="none"/><path d="M5 6l2 3M11 5l1 4" stroke="#7a9160"/>',
  road: '<path d="M2 22L8 2h8l6 20z" fill="#cbb488"/><path d="M8.3 4.5h3.2l-.2 4H7.2zM13.3 4.5h2.6l1 4h-3.4zM6.6 10.5h7.8l.2 4.5H5.2zM16.2 10.5h1.4l1.4 4.5h-2.5zM4.5 17h4.7l-.4 4H3.4zM11 17h8.6l1.1 4H10.8z" fill="#f7efda" stroke-width="1"/>',
  demolish: '<g transform="rotate(40 12 12)"><rect x="10.6" y="8" width="2.8" height="14.2" rx="1.3" fill="#c48e55"/><rect x="5" y="3" width="14" height="6.6" rx="1.2" fill="#c98b3c"/><path d="M8 3v6.6M16 3v6.6"/><path d="M9.6 4.9h4.8" stroke="#f0d9a8" stroke-width="1.2"/></g><path d="M14.5 21.5l1.2-3.4 3.2-.6 2.6 4z" fill="#f3efe6" stroke-width="1.3"/>',
  people: '<circle cx="9" cy="7.5" r="3" fill="#f1e2c6"/><path d="M3 20c0-4 2.5-6.5 6-6.5s6 2.5 6 6.5z" fill="#cf6a43"/><circle cx="16.5" cy="8.5" r="2.5" fill="#f1e2c6"/><path d="M15.5 13.5c3 0 5.5 2 5.5 6.5h-4" fill="#2f6fa8"/>',
  worker: '<circle cx="10" cy="7" r="3" fill="#f1e2c6"/><path d="M4 21c0-5 2.5-8 6-8s6 3 6 8z" fill="#9a6a43"/><path d="M15.5 3.5l4 4-5 5"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.5" fill="#3a2c25"/><circle cx="17" cy="16" r="2.5" fill="#3a2c25"/>',
  musicOff: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.5" fill="#3a2c25"/><circle cx="17" cy="16" r="2.5" fill="#3a2c25"/><path d="M3 3l18 18" stroke="#c2493c" stroke-width="2.2"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z" fill="#f4e7cf"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>',
  daytime: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="#e8b84a"/><path d="M17 3v3M15.5 4.5h3" stroke="#e8b84a"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="1.5" fill="#bfe0ef"/><path d="M9 20h6M12 16v4"/><path d="M6 12l3-3 2 2 3-4 4 5" stroke="#2f6fa8"/>',
  settings: '<circle cx="12" cy="12" r="6.5" fill="#f4e7cf"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  download: '<path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" fill="#f4e7cf"/><path d="M12 3v11M7.5 9.5L12 14l4.5-4.5"/>',
  upload: '<path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" fill="#f4e7cf"/><path d="M12 14V3M7.5 7.5L12 3l4.5 4.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  undo: '<path d="M9 4L4 9l5 5M4.5 9H14a5.5 5.5 0 0 1 0 11H9" stroke-width="2.2"/>',
  sell: '<circle cx="10" cy="13" r="6.5" fill="#e8b84a"/><path d="M10 10v6M14.5 6h6.5M18 3l3 3-3 3"/>',
  buy: '<circle cx="14" cy="13" r="6.5" fill="#e8b84a"/><path d="M14 10v6M9.5 6H3M6 3L3 6l3 3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2" fill="#dcc79f"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  warning: '<path d="M12 3l10 18H2z" fill="#f2c14e"/><path d="M12 10v5M12 18v.4"/>',
  sleep: '<path d="M5 6h6l-6 7h6M13 12h6l-6 7h6"/>',
  noroad: '<rect x="3" y="8" width="18" height="6" rx="1" fill="#f2c14e"/><path d="M7 8l-3 6M12 8l-3 6M17 8l-3 6M21 9l-2.5 5M6 14v6M18 14v6"/>',
  check: '<path d="M4 12.5l5 5L20 6.5" stroke="#4f8f3f" stroke-width="2.6"/>',
  info: '<circle cx="12" cy="12" r="9" fill="#f4e7cf"/><path d="M12 11v6M12 7.5v.4"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="#e8b84a"/>',
  scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2z" fill="#f4e7cf"/><path d="M9.5 8.5h6M9.5 12h6M9.5 15.5h3.5"/>',
  trident: '<path d="M12 8v14"/><path d="M6 3v4a6 6 0 0 0 12 0V3M12 2v6" stroke="#4f86a8" stroke-width="2"/><path d="M5 4l1-2 1 2M11 3l1-2 1 2M17 4l1-2 1 2" fill="#4f86a8"/>',
  mask: '<path d="M4 6c5-2 11-2 16 0 0 7-3 13-8 13S4 13 4 6z" fill="#f1e2c6"/><path d="M7 10c1-1 2.5-1 3.5 0M13.5 10c1-1 2.5-1 3.5 0"/><path d="M8.5 14.5c2 2 5 2 7 0"/><path d="M4 6c-1-2 0-4 2-3M20 6c1-2 0-4-2-3" stroke="#6f8f4a" stroke-width="2"/>',
  obol: '<circle cx="12" cy="12" r="8.5" fill="#d9a441"/><circle cx="12" cy="12" r="6" stroke="#a8742a"/><path d="M8.5 12h7M12 8.5v7M9.5 9.5l5 5" stroke="#8a5d1f"/>',
  anvil: '<path d="M3 8h14c0 3 2 4 4 4h-6v3h-6v-3c-3 0-6-1-6-4z" fill="#8a8f96"/><path d="M8 15h8l2 5H6z" fill="#5f646b"/><path d="M19 3l-3 3M21 6l-3 2" stroke="#f2a33a"/>',
  jar: '<path d="M9 3h6v2c3 1 5 5 5 8s-2 7-4 8H8c-2-1-4-5-4-8s2-7 5-8z" fill="#cf6a43"/><path d="M5 11h14" stroke="#2b2420" stroke-width="2"/><path d="M9 3h6"/><path d="M11 1.5c1 1 1 2 0 3M14 2c.7.8.7 1.6 0 2.4" stroke="#7b4a8a"/>',
  heart: '<path d="M12 20.5C5 15.5 2.8 12 2.8 8.6 2.8 5.6 5 3.8 7.4 3.8c2 0 3.6 1.1 4.6 3 1-1.9 2.6-3 4.6-3 2.4 0 4.6 1.8 4.6 4.8 0 3.4-2.2 6.9-9.2 11.9z" fill="#d9604a"/><path d="M6.2 8.4c.1-1 .7-1.6 1.5-1.8" stroke="#f9d5c8"/>',
  tools: '<path d="M4 20l9-9M20 20l-9-9"/><path d="M14 3.5l6.5 6.5-2.5 1-5-5z" fill="#9a6a43"/><path d="M3.5 7.5c3-3.5 7.5-3.5 10 0-3-1.5-7-1.5-10 0z" fill="#c8ccd0"/>',
};

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
/** A marble plaque with a clay rim, behind each building. */
const PLAQUE = `<rect x="2" y="2" width="44" height="44" rx="8" fill="#fbf6ec" stroke="${CLAY}" stroke-width="2"/>`;

/** Goods fill their whole icon (the picture's margin is cropped); buildings sit on their plaque. */
function glyphSvg([shape, lines, color]: Glyph, plaque: boolean) {
  const view = plaque ? '0 0 48 48' : '6 6 36.5 36.5';
  return `<svg ${SVG} viewBox="${view}" stroke-linecap="round" stroke-linejoin="round">${plaque ? PLAQUE : ''}<g fill="${color}" stroke="${INK}" stroke-width="2">${shape}</g><g fill="none" stroke="${INK}" stroke-width="1.5">${lines}</g></svg>`;
}

export function iconSvg(id: IconId): string {
  if (id in GOODS) return glyphSvg(GOODS[id as keyof typeof GOODS], false);
  if (id in BUILT) {
    const g = BUILT[id as BuildingId];
    return glyphSvg(typeof g === 'string' ? GOODS[g] : g, true);
  }
  return `<svg ${SVG} viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${LINE[id as keyof typeof LINE]}</svg>`;
}

/** A building's picture without its plaque, for buttons that already have a shape of their own. */
export function bareIcon(id: BuildingId): string {
  const g = BUILT[id];
  return `<i class="icon">${glyphSvg(typeof g === 'string' ? GOODS[g] : g, false)}</i>`;
}

/** Inline icon for HTML strings. */
export function icon(id: IconId, cls = ''): string {
  return `<i class="icon ${cls}">${iconSvg(id)}</i>`;
}

const images = new Map<IconId, HTMLImageElement>();
/** Icon as an image, for drawing on the canvas. */
export function iconImage(id: IconId): HTMLImageElement {
  let img = images.get(id);
  if (!img) {
    img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg(id));
    images.set(id, img);
  }
  return img;
}
