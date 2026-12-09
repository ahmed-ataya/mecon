'use client'

import { useEffect, useRef, useState } from 'react'
import type { Map as LeafletMap, Marker } from 'leaflet'
import { FLEET_MAP_CENTER } from '@/lib/fleet-config'
import { addStreetTiles, loadLeaflet, parsePosition, PIN_SVG } from './leaflet'

type Position = { latitude: number; longitude: number }

type SearchResult = { label: string; latitude: number; longitude: number }

function parseDefault(lat?: string, lng?: string): Position | null {
  if (!lat || !lng) return null
  const latitude = Number(lat)
  const longitude = Number(lng)
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null
}

/**
 * Where the contract site is, for the fleet map (spec v2 Phase G). Three ways
 * to set it: search a place name (OpenStreetMap's free place search, limited
 * to Qatar), paste a Google Maps link or coordinates, or click the map. The
 * pin can be dragged to adjust. Submitted as two hidden fields.
 */
export function SitePinPicker({
  defaultLatitude,
  defaultLongitude,
  error,
}: {
  defaultLatitude?: string
  defaultLongitude?: string
  error?: string
}) {
  const [position, setPosition] = useState<Position | null>(() =>
    parseDefault(defaultLatitude, defaultLongitude),
  )
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const leafletRef = useRef<Awaited<ReturnType<typeof loadLeaflet>> | null>(null)
  const initialRef = useRef(position)

  // Build the map once, in the browser.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const L = await loadLeaflet()
      if (cancelled || !containerRef.current || mapRef.current) return
      leafletRef.current = L
      const start = initialRef.current
      const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(
        start ? [start.latitude, start.longitude] : [FLEET_MAP_CENTER.latitude, FLEET_MAP_CENTER.longitude],
        start ? 14 : FLEET_MAP_CENTER.zoom,
      )
      addStreetTiles(L, map)
      map.on('click', (event) => {
        setPosition({ latitude: event.latlng.lat, longitude: event.latlng.lng })
      })
      mapRef.current = map
      // Draw the starting pin, if any (the position effect ran before the map existed).
      if (start) placeMarker(start, false)
    })()
    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  function placeMarker(next: Position, pan: boolean) {
    const L = leafletRef.current
    const map = mapRef.current
    if (!L || !map) return
    const latLng: [number, number] = [next.latitude, next.longitude]
    if (!markerRef.current) {
      markerRef.current = L.marker(latLng, {
        draggable: true,
        icon: L.divIcon({ html: PIN_SVG, className: '', iconSize: [28, 40], iconAnchor: [14, 40] }),
      }).addTo(map)
      markerRef.current.on('dragend', () => {
        const at = markerRef.current!.getLatLng()
        setPosition({ latitude: at.lat, longitude: at.lng })
      })
    } else {
      markerRef.current.setLatLng(latLng)
    }
    if (pan) map.setView(latLng, Math.max(map.getZoom(), 14))
  }

  // Keep the pin on the map in step with the chosen position.
  useEffect(() => {
    if (position) {
      placeMarker(position, false)
    } else if (markerRef.current) {
      markerRef.current.remove()
      markerRef.current = null
    }
  }, [position])

  function choose(next: Position) {
    setPosition(next)
    placeMarker(next, true)
    setResults(null)
    setMessage(null)
  }

  async function handleFind() {
    const text = query.trim()
    if (!text) return

    const pasted = parsePosition(text)
    if (pasted) {
      choose(pasted)
      return
    }
    if (/goo\.gl|maps\.app/.test(text)) {
      setMessage(
        'Short Google Maps links hide the position. In Google Maps, long-press the spot and copy the numbers shown (e.g. 25.2854, 51.5310), then paste those here.',
      )
      return
    }

    setSearching(true)
    setMessage(null)
    try {
      const url =
        'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=qa&q=' +
        encodeURIComponent(text)
      const response = await fetch(url, { headers: { Accept: 'application/json' } })
      const rows = (await response.json()) as { display_name: string; lat: string; lon: string }[]
      const found = rows.map((row) => ({
        label: row.display_name,
        latitude: Number(row.lat),
        longitude: Number(row.lon),
      }))
      setResults(found)
      if (found.length === 0) setMessage('No place found. Try a nearby landmark, or click the map.')
    } catch {
      setMessage('Search is unavailable right now. Click the map to drop the pin instead.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name="siteLatitude" value={position ? position.latitude.toFixed(6) : ''} />
      <input type="hidden" name="siteLongitude" value={position ? position.longitude.toFixed(6) : ''} />

      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              handleFind()
            }
          }}
          placeholder="Search a place, or paste a Google Maps link / coordinates"
          aria-label="Find the site on the map"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-xs outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900"
        />
        <button
          type="button"
          onClick={handleFind}
          disabled={searching}
          className="shrink-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {searching ? 'Searching…' : 'Find'}
        </button>
      </div>

      {results && results.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-white text-sm">
          {results.map((result) => (
            <li key={`${result.latitude},${result.longitude}`}>
              <button
                type="button"
                onClick={() => choose(result)}
                className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
              >
                {result.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {message && <p className="text-xs text-amber-700">{message}</p>}

      <div ref={containerRef} className="h-64 w-full overflow-hidden rounded-md border border-slate-200" />

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          {position
            ? `Pin at ${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)} — drag it or click the map to move it.`
            : 'No pin yet — click the map to drop one. Optional, but machines here will not show on the fleet map without it.'}
        </span>
        {position && (
          <button type="button" onClick={() => setPosition(null)} className="text-red-600 hover:underline">
            Remove pin
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
