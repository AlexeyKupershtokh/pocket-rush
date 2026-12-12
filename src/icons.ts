// SVG symbols in a common 24 × 24 view box.
const bolt = '<path fill="currentColor" stroke="none" d="M10 1h11l-7 9h6L5 24l4-11H3Z"/>'
const paths = {
  bolt,
  boost: bolt,
  bolts: '<g transform="scale(.85) translate(-5 2)">' + bolt + '<g transform="translate(12 0)">' + bolt + '</g></g>',
  arrows: '<path stroke-width="4" stroke-linecap="square" stroke-linejoin="miter" d="m3 5 7 7-7 7M14 5l7 7-7 7"/>',
  check: '<path stroke-width="3.8" d="m5 12 4.5 4.5L19 7"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  flag: '<path d="M4 22V4M4 4c6-5 10 3 17-1v12c-7 4-11-4-17 1"/><path fill="currentColor" stroke="none" d="M4 4q4-2 8.5 0v6Q8 8 4 10zm8.5 6q5 1.8 8.5-1v6q-4 2-8.5 1z"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m1-17a4 4 0 0 1 0 8m5 9v-2a5 5 0 0 0-3-4.5"/>',
  help: '<path d="M6.7 7.5a5.4 5.4 0 1 1 8 4.5Q12 13.4 12 15" stroke-width="3.3"/><circle cx="12" cy="20" r=".75" stroke-width="2.6"/>',
  expand: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
  collapse: '<path d="M3 9h6V3m12 6h-6V3M9 21v-6H3m12 6v-6h6"/>',
  volume: '<path fill="currentColor" d="M11 4 5.5 9H2v6h3.5l5.5 5Z"/><path d="M15.5 8a6 6 0 0 1 0 8M18.5 4.5a10 10 0 0 1 0 15"/>',
  mute: '<path fill="currentColor" d="M11 4 5.5 9H2v6h3.5l5.5 5Z"/><path d="m16 9 6 6m-6 0 6-6"/>',
  pause: '<path stroke-width="5" stroke-linecap="square" d="M7.5 5v14m9-14v14"/>',
  left: '<path stroke-width="4" d="m15 5-7 7 7 7"/>',
  right: '<path stroke-width="4" d="m9 5 7 7-7 7"/>',
  brake: '<path stroke-width="3" d="m6 5 6 6 6-6M6 13l6 6 6-6"/>',
  gas: '<path stroke-width="3" d="m6 11 6-6 6 6M6 19l6-6 6 6"/>',
  shield: '<path d="M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5Z"/><path d="m8 12 3 3 5-6"/>',
  pulse: '<path d="M2 12h5l3-9 4 18 3-9h5M4 6a10 10 0 0 1 2-2m12 0 2 2M4 18l2 2m12 0 2-2"/>',
  slime: '<path d="M20 14a8 8 0 0 1-16 0c0-4 6-8 8-12 2 4 8 8 8 12Z"/><path d="M8 14q0 3 3 4"/>',
  trophy: '<path d="M6 3h12v5a6 7 0 0 1-12 0ZM6 5H2q0 8 6 7m10-7h4q0 8-6 7m-2 3 1 6H9l1-6m-3 6h10"/>',
}
export type Icon = keyof typeof paths
export const icon = (id: Icon) =>
  `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">${paths[id]}</svg>`
