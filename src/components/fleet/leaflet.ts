'use client'

import 'leaflet/dist/leaflet.css'
import type { Map as LeafletMap } from 'leaflet'

/**
 * Leaflet touches `window` the moment it loads, so it is only ever imported
 * from inside an effect, in the browser — never during server rendering.
 * OpenStreetMap tiles: free, no API key (spec v2 Phase G).
 */
export async function loadLeaflet() {
  const leaflet = await import('leaflet')
  return leaflet.default ?? leaflet
}

export function addStreetTiles(L: Awaited<ReturnType<typeof loadLeaflet>>, map: LeafletMap) {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map)
}

/**
 * A position out of whatever staff paste in: plain "25.28, 51.52", or a
 * Google Maps link that carries the coordinates (…/@25.28,51.52,15z,
 * ?q=25.28,51.52, or …!3d25.28!4d51.52). Short share links
 * (maps.app.goo.gl/…) hide the position until opened, so they return null.
 */
export function parsePosition(text: string): { latitude: number; longitude: number } | null {
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  ]
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (!match) continue
    const latitude = Number(match[1])
    const longitude = Number(match[2])
    if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) return { latitude, longitude }
  }
  return null
}

/** A simple red map pin, drawn rather than loaded (bundlers lose Leaflet's default icon images). */
export const PIN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="40" viewBox="0 0 28 40"><path d="M14 0C6.3 0 0 6.2 0 13.9 0 24.3 14 40 14 40s14-15.7 14-26.1C28 6.2 21.7 0 14 0z" fill="#dc2626"/><circle cx="14" cy="14" r="5.5" fill="#fff"/></svg>'
