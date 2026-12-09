/**
 * Equipment-type pictograms for the fleet map pins (spec v2 Phase G). Simple
 * line drawings on a 24×24 grid, stroked in `currentColor` so the pin decides
 * the colour. Matched on the machine's free-text type by keyword; anything
 * unrecognised gets the generic machine.
 */

const PATHS = {
  // Wheel loader: body, cab, big front bucket, two wheels.
  loader:
    '<path d="M7 14h9v-4h-4V6H8v4H7z"/><path d="M16 10l4 1v4h-3"/><path d="M2 11h3l1 3H2z"/><circle cx="8" cy="17" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',
  // Telehandler: long boom out front, forks, cab.
  telehandler:
    '<path d="M5 15h12v-3H9V8H6v7"/><path d="M9 10l11-5"/><path d="M20 5v4h2"/><circle cx="7" cy="18" r="2"/><circle cx="16" cy="18" r="2"/>',
  // Excavator: tracks, house, two-part arm, bucket.
  excavator:
    '<rect x="3" y="16" width="12" height="4" rx="2"/><path d="M5 16v-4h7v4"/><path d="M12 12l4-6 5 4"/><path d="M21 10l-1 4h-3"/>',
  // Skid steer: compact boxy body, cab, short arms, bucket.
  skid:
    '<rect x="6" y="9" width="9" height="8" rx="1"/><path d="M15 11l4 2"/><path d="M19 11h2v5h-3"/><circle cx="8" cy="18" r="2"/><circle cx="14" cy="18" r="2"/>',
  // Forklift: mast, forks, cab.
  forklift:
    '<path d="M4 16V9h6l2 4v3"/><path d="M15 4v12"/><path d="M15 16h6"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/>',
  // Mobile crane: carrier, slanted boom, hook.
  crane:
    '<rect x="2" y="14" width="14" height="4" rx="1"/><path d="M6 14l14-11"/><path d="M20 3v8"/><path d="M19 11h2"/><circle cx="5" cy="19" r="1.5"/><circle cx="13" cy="19" r="1.5"/>',
  // Backhoe: loader bucket front, digging arm rear.
  backhoe:
    '<path d="M7 15h8v-4h-3V7H9v4H7z"/><path d="M2 12h3l1 3H2z"/><path d="M15 11l4-4 3 3-1 3"/><circle cx="8" cy="18" r="2"/><circle cx="15" cy="18" r="2"/>',
  // Roller: big front drum, body.
  roller:
    '<circle cx="6" cy="15" r="4"/><path d="M10 15h8v-5h-4V7h-3v5"/><circle cx="17" cy="18" r="2"/>',
  // Truck: cab and tipper body.
  truck:
    '<path d="M2 15V9h11v6"/><path d="M13 11h4l3 3v1h-7"/><circle cx="6" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
  // Generic machine.
  generic:
    '<rect x="4" y="9" width="12" height="7" rx="1"/><path d="M8 9V6h5v3"/><circle cx="7" cy="18" r="2"/><circle cx="14" cy="18" r="2"/><path d="M16 12h4"/>',
  // Yard: a gate / shed.
  yard: '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7"/><path d="M7 16h10"/>',
} as const

type Pictogram = keyof typeof PATHS

export function pictogramFor(type: string): Pictogram {
  const t = type.toLowerCase()
  if (t.includes('skid')) return 'skid'
  if (t.includes('backhoe')) return 'backhoe'
  if (t.includes('telehandler') || t.includes('handler')) return 'telehandler'
  if (t.includes('forklift') || t.includes('fork lift')) return 'forklift'
  if (t.includes('excavator') || t.includes('digger')) return 'excavator'
  if (t.includes('crane')) return 'crane'
  if (t.includes('roller') || t.includes('compactor')) return 'roller'
  if (t.includes('truck') || t.includes('tipper') || t.includes('trailer')) return 'truck'
  if (t.includes('loader') || t.includes('shovel')) return 'loader'
  return 'generic'
}

export function pictogramSvg(name: Pictogram, size: number, color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>`
}
