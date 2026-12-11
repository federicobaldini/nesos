// Hand-made SVG icons (24×24, ink outline + game palette). No emoji are used anywhere in the game.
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
  | 'owl'
  | 'anvil'
  | 'jar';
export type IconId = ResourceId | BuildingId | UiIcon;

const BODIES: Record<IconId, string> = {
  // resources
  wood: '<rect x="2.5" y="8" width="16" height="8" rx="4" fill="#b07a48"/><ellipse cx="18.5" cy="12" rx="3" ry="4" fill="#e0b57c"/><path d="M18.5 10.5v3M7 10.5h5M6 13.5h7"/>',
  stone: '<path d="M4 9l8-4 8 4v7l-8 4-8-4z" fill="#f3efe6"/><path d="M4 9l8 4 8-4M12 13v7"/><path d="M15 15.5l2-1" stroke="#9a9aa5"/>',
  fish: '<path d="M3 12c3-5 10-6 14 0-4 6-11 5-14 0z" fill="#7fa7c4"/><path d="M17 12l4-4v8z" fill="#7fa7c4"/><circle cx="7.5" cy="11" r="1" fill="#3a2c25" stroke="none"/>',
  figs: '<path d="M12 4c1 0 2 1 2 2 3 1 5 4 5 8a7 7 0 0 1-14 0c0-4 2-7 5-8 0-1 1-2 2-2z" fill="#6b3a6b"/><path d="M12 4c0-1 1-2 3-2"/>',
  grain: '<path d="M12 22V9"/><path d="M12 4c-1.6 1-1.6 3 0 4 1.6-1 1.6-3 0-4zM8.6 8c-.4 1.8.8 3.3 2.8 3.4.3-1.9-.9-3.3-2.8-3.4zM15.4 8c.4 1.8-.8 3.3-2.8 3.4-.3-1.9.9-3.3 2.8-3.4zM8.6 12.5c-.4 1.8.8 3.3 2.8 3.4.3-1.9-.9-3.3-2.8-3.4zM15.4 12.5c.4 1.8-.8 3.3-2.8 3.4-.3-1.9.9-3.3 2.8-3.4z" fill="#e3c25a"/>',
  grapes: '<path d="M12 5c0-1.5 1-2.5 3-3"/><path d="M12 5c2-2 5-2 6 0-2 1.5-4 1.5-6 0z" fill="#97ad74"/><circle cx="9" cy="8.5" r="2.4" fill="#7b4a8a"/><circle cx="14" cy="8.5" r="2.4" fill="#6b3a6b"/><circle cx="11.5" cy="12.5" r="2.4" fill="#7b4a8a"/><circle cx="7" cy="12.5" r="2.4" fill="#6b3a6b"/><circle cx="16" cy="12.5" r="2.4" fill="#6b3a6b"/><circle cx="9.5" cy="16.5" r="2.4" fill="#6b3a6b"/><circle cx="14" cy="16.5" r="2.4" fill="#7b4a8a"/><circle cx="11.8" cy="20" r="2.2" fill="#7b4a8a"/>',
  wine: '<path d="M4 6h16c0 5-3.5 8-8 8s-8-3-8-8z" fill="#cf6a43"/><path d="M6 8h12c-.6 2.6-3 4-6 4s-5.4-1.4-6-4z" fill="#7a2335" stroke="none"/><path d="M4 7.5c-2 0-2.5 3 0 3.5M20 7.5c2 0 2.5 3 0 3.5"/><path d="M12 14v4M8 21h8l-1.5-3h-5z" fill="#cf6a43"/>',
  wool: '<circle cx="12" cy="12" r="8" fill="#f4eee0"/><path d="M5 9c4 1 10 1 14 0M4.5 13c5 1.5 10 1.5 15 0M7 17.5c3 1 7 1 10 0"/>',
  cloth: '<path d="M3 8h18v4H3z" fill="#2f6fa8"/><path d="M3 12h18v4H3z" fill="#f1e2c6"/><path d="M3 16h18l-2 4H5z" fill="#cf6a43"/><path d="M3 8l2-4h14l2 4" fill="#f1e2c6"/>',
  bread: '<path d="M3 15c0-5 4-8 9-8s9 3 9 8v1.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5z" fill="#e0a85a"/><path d="M8 10l1.5 3M12 9l1.5 3M16 10l1.5 3"/>',
  olives: '<path d="M12 3c4 .5 6.5 3.5 6.5 7-3.5 0-6.5-3-6.5-7z" fill="#97ad74"/><path d="M12 3C11 7 9.5 9 8 11"/><ellipse cx="8" cy="15.5" rx="3.2" ry="4" fill="#5b5a3a"/><ellipse cx="14.5" cy="17" rx="3.2" ry="4" fill="#717343"/>',
  oil: '<path d="M10 3h4v3c3 1 5 4 5 7s-2 6-4 7H9c-2-1-4-4-4-7s2-6 5-7z" fill="#cf6a43"/><path d="M5.6 12h12.8" stroke="#2b2420" stroke-width="2.6"/><path d="M10 6c-3 0-3.5 4-1.5 4.5M14 6c3 0 3.5 4 1.5 4.5"/>',
  planks: '<rect x="3" y="5" width="18" height="4" rx="1" fill="#d9a56a"/><rect x="3" y="10" width="18" height="4" rx="1" fill="#c48e55"/><rect x="3" y="15" width="18" height="4" rx="1" fill="#d9a56a"/>',
  terracotta: '<path d="M3 18c0-6 4-10 9-10s9 4 9 10z" fill="#cf6a43"/><path d="M7.5 18c0-3.5 2-6 4.5-6s4.5 2.5 4.5 6"/>',
  ore: '<path d="M3 17l3-6 5-2 4 3 5 1 1 4-4 3H6z" fill="#8a6a55"/><circle cx="9" cy="14" r="1.4" fill="#4fa08a" stroke="none"/><circle cx="15.5" cy="15.5" r="1.2" fill="#4fa08a" stroke="none"/><circle cx="12" cy="11.5" r="1" fill="#d08a4a" stroke="none"/>',
  bronze: '<path d="M3 8c2.5 1.2 5.5 1.2 9 0s6.5-1.2 9 0l-1.5 8c-2.5-1.2-5.5-1.2-7.5 0s-5 1.2-7.5 0z" fill="#c98b3c"/><path d="M6 11c2 .8 4 .8 6 0" stroke="#f0c070"/>',
  paper: '<path d="M5 3h11l3 3v15H5z" fill="#f1e2b8"/><path d="M16 3v3h3"/><path d="M8 9h8M8 12.5h8M8 16h5" stroke="#b9a070"/>',
  scrolls: '<rect x="5" y="5" width="14" height="13" fill="#f1e2b8"/><rect x="3" y="3.5" width="18" height="3.5" rx="1.75" fill="#c48e55"/><rect x="3" y="16.5" width="18" height="3.5" rx="1.75" fill="#c48e55"/><path d="M8 10h8M8 13h6" stroke="#9a6a43"/>',
  wisdom: '<path d="M2.5 15.5c0-2.6 3.2-4 7.5-4h4.5l6 2.3-2.4 2.2c-1.2 1.4-3.4 2.3-6.6 2.3H8c-3.4 0-5.5-1.1-5.5-2.8z" fill="#cf6a43"/><ellipse cx="9.5" cy="13" rx="2.2" ry=".9" fill="#3a2c25" stroke="none"/><path d="M3 14.5c-1.8-.8-1.8-3 .2-3.4"/><path d="M19.6 12.3c-1.8-1.2-1.4-3.6.4-6.3 1.4 2.4 2.2 4.8-.4 6.3z" fill="#ffb347"/>',
  gold: '<circle cx="12" cy="12" r="8.5" fill="#e8b84a"/><circle cx="12" cy="12" r="5.8" stroke="#a87a1e"/><circle cx="10" cy="11" r="1.3" fill="#3a2c25" stroke="none"/><circle cx="14" cy="11" r="1.3" fill="#3a2c25" stroke="none"/><path d="M11 14l1 1 1-1"/>',
  // buildings
  hall: '<path d="M3 9l9-5 9 5z" fill="#cf6a43"/><path d="M4 9h16v2H4zM4 19h16v2H4z" fill="#f3efe6"/><path d="M6.5 11v8M10 11v8M14 11v8M17.5 11v8"/>',
  house: '<path d="M5 10v10h14V10" fill="#f7f1e3"/><path d="M3 11l9-6 9 6z" fill="#cf6a43"/><path d="M10 20v-5h4v5"/>',
  woodcutter: '<path d="M5 20L16 9"/><path d="M13 4c4 0 7 3 7 7l-4-1-3-3z" fill="#c8ccd0"/>',
  quarry: '<path d="M5 20l8.5-8.5"/><path d="M4.5 8.5c4-4.5 10.5-4.5 15 0-4.5-2-10.5-2-15 0z" fill="#c8ccd0"/><path d="M10 6.5l6 6"/>',
  garden: '<path d="M12 21V5"/><ellipse cx="9.4" cy="8" rx="1.8" ry="3" fill="#e3c25a" transform="rotate(-25 9.4 8)"/><ellipse cx="14.6" cy="8" rx="1.8" ry="3" fill="#e3c25a" transform="rotate(25 14.6 8)"/><ellipse cx="9.4" cy="13" rx="1.8" ry="3" fill="#e3c25a" transform="rotate(-25 9.4 13)"/><ellipse cx="14.6" cy="13" rx="1.8" ry="3" fill="#e3c25a" transform="rotate(25 14.6 13)"/>',
  fishery: '<path d="M3 12c3-5 10-6 14 0-4 6-11 5-14 0z" fill="#7fa7c4"/><path d="M17 12l4-4v8z" fill="#7fa7c4"/><circle cx="7.5" cy="11" r="1" fill="#3a2c25" stroke="none"/>',
  olivegrove: '<path d="M12 21v-7"/><circle cx="8" cy="11.5" r="4" fill="#97ad74"/><circle cx="16" cy="11.5" r="4" fill="#7a9160"/><circle cx="12" cy="7.5" r="4.5" fill="#a9bd88"/>',
  oilpress: '<circle cx="12" cy="14.5" r="6.5" fill="#d8d0c2"/><circle cx="12" cy="14.5" r="2"/><path d="M12 2c2 3 3 4 3 5.5a3 3 0 0 1-6 0C9 6 10 5 12 2z" fill="#b5a23a"/>',
  sawmill: '<path d="M3 16l13-8 3 2.5-13 8.5z" fill="#c8ccd0"/><path d="M16 8l3-2.5 2.5 3-2.5 2" fill="#9a6a43"/><path d="M5.5 17l1 1.8M8.5 15l1 1.8M11.5 13.2l1 1.8M14.5 11.2l1 1.8"/>',
  kiln: '<path d="M3 20c0-8 4-13 9-13s9 5 9 13z" fill="#dca86a"/><path d="M9 20c0-3 1.2-5 3-5s3 2 3 5" fill="#ff9a3c"/><path d="M15 7.5V4h2.5v5"/>',
  harbor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v13M8 10h8M4 14c0 4 4 6 8 6s8-2 8-6"/>',
  lighthouse: '<path d="M9 21l1-12h4l1 12z" fill="#f3efe6"/><path d="M8 9h8M10.5 14h3"/><path d="M12 2c2 2 2.5 3.5 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1 .5-2.5 2.5-4.5z" fill="#ff9a3c"/>',
  orchard: '<path d="M12 21v-7"/><circle cx="12" cy="9.5" r="6.5" fill="#58994d"/><circle cx="9" cy="8" r="1.4" fill="#6b3a6b" stroke="none"/><circle cx="14.5" cy="7" r="1.4" fill="#6b3a6b" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="#6b3a6b" stroke="none"/><circle cx="15.5" cy="11.5" r="1.4" fill="#6b3a6b" stroke="none"/>',
  mill: '<path d="M7 3h10l-5 8z" fill="#b9b2a5"/><path d="M12 11l-6 9h12z" fill="#9a9184"/><path d="M12 11H3"/><path d="M3 9v4" stroke-width="2.4"/>',
  vineyard: '<path d="M5 21V6M19 21V6M5 9c4 2 10 2 14 0"/><circle cx="9" cy="13" r="1.8" fill="#6b3a6b"/><circle cx="11" cy="15.5" r="1.8" fill="#7b4a8a"/><circle cx="13" cy="13" r="1.8" fill="#6b3a6b"/><circle cx="15" cy="15.5" r="1.8" fill="#7b4a8a"/><path d="M8 10.5c1-2 3-2 4 0" fill="#97ad74"/>',
  fold: '<ellipse cx="11" cy="13" rx="7.5" ry="5" fill="#f4eee0"/><ellipse cx="19" cy="10.5" rx="2.6" ry="2" fill="#3a2c25"/><path d="M7 18v3M10 18v3M13 18v3M16 17v3"/>',
  winery: '<path d="M9 3h6v3c3 1.5 4 5 3 9-1 3-3 6-6 6s-5-3-6-6c-1-4 0-7.5 3-9z" fill="#cf6a43"/><path d="M7 12h10" stroke="#3a2c25"/><path d="M9.5 15.5c1.5 1 3.5 1 5 0" stroke="#7a2335" stroke-width="2.2"/>',
  weaver: '<path d="M4 21L6 3M20 21L18 3M5 5h14" stroke-width="2"/><path d="M8 5v11M10.5 5v11M13 5v11M15.5 5v11" stroke="#2f6fa8"/><path d="M6.5 9h11" stroke="#cf6a43" stroke-width="2.4"/><circle cx="8" cy="18" r="1.3" fill="#cf6a43"/><circle cx="10.5" cy="18" r="1.3" fill="#cf6a43"/><circle cx="13" cy="18" r="1.3" fill="#cf6a43"/><circle cx="15.5" cy="18" r="1.3" fill="#cf6a43"/>',
  cypresses: '<path d="M8 21c-3 0-4-4-4-8s2-9 4-11c2 2 4 7 4 11s-1 8-4 8z" fill="#2f6a3e"/><path d="M16.5 21c-2.5 0-3.5-3-3.5-6s1.5-7 3.5-9c2 2 3.5 6 3.5 9s-1 6-3.5 6z" fill="#3f7d3c"/><path d="M2 21h20"/>',
  shrine: '<path d="M9 9h6v10H9z" fill="#f3efe6"/><circle cx="12" cy="6" r="3" fill="#f3efe6"/><path d="M6 19h12v2H6z" fill="#e2d6bf"/><circle cx="17.5" cy="17" r="1.5" fill="#cf6a43"/><circle cx="6.5" cy="17" r="1.5" fill="#e3c25a"/>',
  fountain: '<path d="M3 15h18l-2 5H5z" fill="#f3efe6"/><path d="M4 15c3 1.5 13 1.5 16 0" fill="#7fb5d8"/><path d="M11 6h2v9h-2z" fill="#f3efe6"/><path d="M12 6c-3 0-5 3-5 7M12 6c3 0 5 3 5 7" stroke="#2f6fa8"/>',
  statue: '<path d="M7 17h10v4H7z" fill="#f3efe6"/><circle cx="12" cy="4.5" r="2" fill="#c98b3c"/><path d="M10 7h4l1 5-1.5 1 .5 4h-4l.5-4-1.5-1z" fill="#c98b3c"/><path d="M14 8l4-3" stroke="#b77a32" stroke-width="2"/>',
  storehouse: '<path d="M3 10l9-5 9 5z" fill="#cf6a43"/><path d="M5 10h14v10H5z" fill="#f1e2c6"/><path d="M9.5 20v-3.5a2.5 2.5 0 0 1 5 0V20" fill="#9a6a43"/><path d="M7.5 13h2M14.5 13h2"/>',
  barracks: '<path d="M3 20V10l9-5 9 5v10z" fill="#e2d6bf"/><path d="M3 10h18"/><circle cx="12" cy="15" r="4.2" fill="#c98b3c"/><path d="M12 12.5v5M9.5 15h5" stroke="#7a2335"/><path d="M19 3v17" stroke="#6e4a2f"/><path d="M19 3l-1.2 2h2.4z" fill="#9aa0a6"/>',
  mine: '<path d="M2 20l6-11 5 4 3-5 6 12z" fill="#c9bca8"/><path d="M8.5 20v-4a3 3 0 0 1 6 0v4" fill="#3a2c25"/><path d="M7.5 15.5h8"/>',
  papermaker: '<path d="M6 21V9M10 21V6M14 21V8M18 21V10" stroke="#5f8f4a"/><path d="M10 6l-2.5-3M10 6l2.5-3M6 9L4 6.5M14 8l2.3-2.6M18 10l2-2.5" stroke="#7aa65a"/><path d="M3 21h18"/>',
  foundry: '<path d="M4 16h12l-2 4H6z" fill="#5a5a60"/><path d="M8 16V9h4v7" fill="#9c7451"/><path d="M13 13c1.5-3 4-3.5 3.5-8 2.5 2 4 5 2.5 8z" fill="#ff9a3c"/>',
  scriptorium: '<rect x="4" y="9" width="12" height="11" fill="#f1e2b8"/><path d="M7 13h6M7 16h4" stroke="#b9a070"/><path d="M20 3L12 14l-1 3 2.5-2L21.5 5z" fill="#f6f1e4"/>',
  school: '<rect x="4" y="5" width="16" height="11" rx="1" fill="#9c7451"/><rect x="6" y="7" width="12" height="7" fill="#e0c48c"/><path d="M8 9.5l2 2 3-3 3 2" stroke="#6e4a2f"/><path d="M9 16l-2 5M15 16l2 5"/>',
  sanctuary: '<path d="M4 20h16v2H4z" fill="#e2d6bf"/><path d="M7 13h10v7H7z" fill="#f3efe6"/><path d="M9 13v7M15 13v7"/><path d="M12 3c3 0 7 2 7 6-2 1-4 1-7 1s-5 0-7-1c0-4 4-6 7-6z" fill="#6f8f4a"/><path d="M12 10v3"/><path d="M11 15.5c0-1 1-2 1-2.5.5.5 1 1.5 1 2.5a1 1 0 0 1-2 0z" fill="#f2a33a" stroke="none"/>',
  academy: '<path d="M3 9l9-5 9 5z" fill="#f3efe6"/><path d="M4 9h16v2H4zM4 19h16v2H4z" fill="#f3efe6"/><path d="M7 11v8M12 11v8M17 11v8"/><circle cx="12" cy="6.8" r="1" fill="#2f6a3e" stroke="none"/>',
  // tools and UI
  food: '<path d="M3 12h18l-2 8H5z" fill="#c48e55"/><path d="M4 15.5h16M5 12l2 8M19 12l-2 8M12 12v8"/><path d="M5 12c0-3 3-5 6-5s5 2 5 5z" fill="#e0a85a"/><circle cx="17" cy="9.5" r="2.5" fill="#6b3a6b"/>',
  eye: '<path d="M2 12c2.5-4.5 6-6.5 10-6.5s7.5 2 10 6.5c-2.5 4.5-6 6.5-10 6.5S4.5 16.5 2 12z" fill="#f6f1e4"/><circle cx="12" cy="12" r="3.2" fill="#2f6fa8"/><circle cx="12" cy="12" r="1.2" fill="#2b2420" stroke="none"/>',
  pin: '<path d="M9 3h6l-1 6 3 3H7l3-3z" fill="#cf6a43"/><path d="M12 12v9"/>',
  caret: '<path d="M6.5 9.5l5.5 5.5 5.5-5.5" stroke-width="2.8"/>',
  pause: '<rect x="6" y="5" width="4.5" height="14" rx="1" fill="#f4e7cf"/><rect x="13.5" y="5" width="4.5" height="14" rx="1" fill="#f4e7cf"/>',
  shield: '<circle cx="12" cy="12" r="8.5" fill="#c98b3c"/><circle cx="12" cy="12" r="5.5" fill="#cf6a43"/><path d="M12 8.5l1 2.5h2.5l-2 1.7.8 2.6L12 13.8l-2.3 1.5.8-2.6-2-1.7H11z" fill="#f1e2c6" stroke="none"/>',
  play: '<path d="M7 4.5l12 7.5-12 7.5z" fill="#97ad74"/>',
  cart: '<path d="M3 9h13v6H3z" fill="#c48e55"/><path d="M16 12h5"/><circle cx="8" cy="17.5" r="3" fill="#e0b57c"/><circle cx="8" cy="17.5" r=".8" fill="#3a2c25" stroke="none"/><path d="M5 6l2 3M11 5l1 4" stroke="#7a9160"/>',
  road: '<path d="M5 21L9 3h6l4 18z" fill="#e8dabb"/>',
  demolish: '<path d="M5 20l9-9"/><path d="M10.5 5.5l5.5-2.5 5 5-2.5 5.5-3-3-2-2z" fill="#9a6a43"/>',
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
  sell: '<circle cx="10" cy="13" r="6.5" fill="#e8b84a"/><path d="M10 10v6M14.5 6h6.5M18 3l3 3-3 3"/>',
  buy: '<circle cx="14" cy="13" r="6.5" fill="#e8b84a"/><path d="M14 10v6M9.5 6H3M6 3L3 6l3 3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2" fill="#dcc79f"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  warning: '<path d="M12 3l10 18H2z" fill="#f2c14e"/><path d="M12 10v5M12 18v.4"/>',
  sleep: '<path d="M5 6h6l-6 7h6M13 12h6l-6 7h6"/>',
  noroad: '<rect x="3" y="8" width="18" height="6" rx="1" fill="#f2c14e"/><path d="M7 8l-3 6M12 8l-3 6M17 8l-3 6M21 9l-2.5 5M6 14v6M18 14v6"/>',
  check: '<path d="M4 12.5l5 5L20 6.5" stroke="#4f8f3f" stroke-width="2.6"/>',
  info: '<circle cx="12" cy="12" r="9" fill="#f4e7cf"/><path d="M12 11v6M12 7.5v.4"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="#e8b84a"/>',
  tent: '<path d="M2 20L12 4l10 16z" fill="#f3ead8"/><path d="M12 4l-3.5 16M12 4l3.5 16" stroke="#cf6a43"/><path d="M10 20l2-6 2 6" fill="#5a4434"/>',
  megaron: '<rect x="5" y="10" width="14" height="10" fill="#f7f1e3"/><path d="M4 10l8-5 8 5z" fill="#cf6a43"/><path d="M9 20V10M15 20V10"/>',
  stoa: '<path d="M3 10h18v10H3z" fill="#f1e2c6"/><path d="M2 10l10-4 10 4z" fill="#cf6a43"/><path d="M6 10v10M10 10v10M14 10v10M18 10v10"/>',
  scroll: '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2z" fill="#f4e7cf"/><path d="M9.5 8.5h6M9.5 12h6M9.5 15.5h3.5"/>',
  trident: '<path d="M12 8v14"/><path d="M6 3v4a6 6 0 0 0 12 0V3M12 2v6" stroke="#4f86a8" stroke-width="2"/><path d="M5 4l1-2 1 2M11 3l1-2 1 2M17 4l1-2 1 2" fill="#4f86a8"/>',
  mask: '<path d="M4 6c5-2 11-2 16 0 0 7-3 13-8 13S4 13 4 6z" fill="#f1e2c6"/><path d="M7 10c1-1 2.5-1 3.5 0M13.5 10c1-1 2.5-1 3.5 0"/><path d="M8.5 14.5c2 2 5 2 7 0"/><path d="M4 6c-1-2 0-4 2-3M20 6c1-2 0-4-2-3" stroke="#6f8f4a" stroke-width="2"/>',
  obol: '<circle cx="12" cy="12" r="8.5" fill="#d9a441"/><circle cx="12" cy="12" r="6" stroke="#a8742a"/><path d="M8.5 12h7M12 8.5v7M9.5 9.5l5 5" stroke="#8a5d1f"/>',
  owl: '<path d="M6 8c0-3 3-5 6-5s6 2 6 5v7c0 3-3 6-6 6s-6-3-6-6z" fill="#b08866"/><circle cx="9.5" cy="9.5" r="2.4" fill="#f4e7cf"/><circle cx="14.5" cy="9.5" r="2.4" fill="#f4e7cf"/><circle cx="9.5" cy="9.5" r=".8" fill="#3a2c25"/><circle cx="14.5" cy="9.5" r=".8" fill="#3a2c25"/><path d="M11.2 12.5L12 14l.8-1.5z" fill="#e3a33a"/><path d="M9 16.5l1 1 1-1 1 1 1-1 1 1 1-1"/>',
  anvil: '<path d="M3 8h14c0 3 2 4 4 4h-6v3h-6v-3c-3 0-6-1-6-4z" fill="#8a8f96"/><path d="M8 15h8l2 5H6z" fill="#5f646b"/><path d="M19 3l-3 3M21 6l-3 2" stroke="#f2a33a"/>',
  jar: '<path d="M9 3h6v2c3 1 5 5 5 8s-2 7-4 8H8c-2-1-4-5-4-8s2-7 5-8z" fill="#cf6a43"/><path d="M5 11h14" stroke="#2b2420" stroke-width="2"/><path d="M9 3h6"/><path d="M11 1.5c1 1 1 2 0 3M14 2c.7.8.7 1.6 0 2.4" stroke="#7b4a8a"/>',
  tools: '<path d="M4 20l9-9M20 20l-9-9"/><path d="M14 3.5l6.5 6.5-2.5 1-5-5z" fill="#9a6a43"/><path d="M3.5 7.5c3-3.5 7.5-3.5 10 0-3-1.5-7-1.5-10 0z" fill="#c8ccd0"/>',
};

export function iconSvg(id: IconId): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#3a2c25" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${BODIES[id]}</svg>`;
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
