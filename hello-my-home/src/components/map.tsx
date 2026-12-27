'use client'
import 'leaflet/dist/leaflet.css'
import type { Map as LeafletMap, Marker, CircleMarker } from 'leaflet'
import { useEffect, useRef } from 'react'
import { env } from '@/lib/env'

export type Pin = { id: string; lat: number; lng: number; label: string }
type Props = {
  /** Annonces : une étiquette de prix par logement, à sa position FLOUTÉE. */
  pins?: Pin[]; active?: string | null; onSelect?: (id: string) => void; onMove?: (box: string) => void
  /** Zone de confidentialité d'une annonce. */
  zone?: { lat: number; lng: number; radius: number }
  /** Choix du point exact (formulaire de publication). */
  picker?: { value: { lat: number; lng: number } | null; center: [number, number]; onPick: (p: { lat: number; lng: number }) => void }
  className?: string; label: string
}

/** Carte Leaflet. Ne reçoit jamais de coordonnées exactes, sauf celles que l'annonceur place lui-même. */
export function MapView({ pins, active, onSelect, onMove, zone, picker, className, label }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)
  const markers = useRef(new Map<string, Marker>())
  const pick = useRef<CircleMarker | Marker | null>(null)
  const latest = useRef({ onSelect, onMove, picker, pins, active })
  latest.current = { onSelect, onMove, picker, pins, active }

  useEffect(() => {
    let dead = false
    let observer: ResizeObserver | undefined
    void import('leaflet').then(({ default: L }) => {
      if (dead || !box.current) return
      const m = L.map(box.current, { scrollWheelZoom: !zone, attributionControl: true }).setView([12.3714, -1.5197], 4)
      m.attributionControl.setPrefix(false)
      L.tileLayer(env.tileUrl, { maxZoom: 19, attribution: env.tileAttribution, referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(m)
      map.current = m
      const circle = zone && L.circle([zone.lat, zone.lng], { radius: zone.radius, color: '#0b5d43', weight: 2, fillOpacity: 0.15 }).addTo(m)
      if (circle) m.fitBounds(circle.getBounds(), { padding: [24, 24] })
      if (picker) {
        m.setView(picker.value ?? picker.center, picker.value ? 17 : 13)
        m.on('click', (e) => latest.current.picker?.onPick({ lat: e.latlng.lat, lng: e.latlng.lng }))
      }
      m.on('dragend', () => {
        const b = m.getBounds()
        latest.current.onMove?.([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((n) => n.toFixed(4)).join(','))
      })
      let width = box.current.clientWidth
      const frame = () => circle && m.fitBounds(circle.getBounds(), { padding: [24, 24] })
      observer = new ResizeObserver(([entry]) => {
        m.invalidateSize()
        const now = entry?.contentRect.width ?? 0
        if (now && Math.abs(now - width) > 20) { // carte qui vient d'apparaître ou d'être redimensionnée : on recadre
          frame()
          box.current?.dispatchEvent(new Event('hmh-map-ready'))
        }
        width = now
      })
      observer.observe(box.current)
      box.current.dispatchEvent(new Event('hmh-map-ready'))
    })
    return () => {
      dead = true
      observer?.disconnect()
      map.current?.remove()
      map.current = null
      markers.current.clear()
      pick.current = null
    }
    // La carte n'est créée qu'une fois ; les effets suivants la mettent à jour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pinKey = pins?.map((p) => p.id).join()
  useEffect(() => {
    const el = box.current
    const draw = () => void import('leaflet').then(({ default: L }) => {
      const m = map.current, list = latest.current.pins
      if (!m || !list) return
      markers.current.forEach((k) => k.remove())
      markers.current.clear()
      for (const p of list) {
        const text = document.createElement('span')
        text.className = `price-pin${p.id === latest.current.active ? ' is-active' : ''}`
        text.textContent = p.label // textContent : jamais d'HTML venant d'une annonce
        const marker = L.marker([p.lat, p.lng], { icon: L.divIcon({ html: text, className: '', iconSize: [0, 0] }), title: p.label, alt: p.label })
        marker.on('click', () => latest.current.onSelect?.(p.id)).addTo(m)
        markers.current.set(p.id, marker)
      }
      if (list.length) m.fitBounds(list.map((p) => [p.lat, p.lng] as [number, number]), { padding: [40, 40], maxZoom: 14 })
    })
    draw()
    el?.addEventListener('hmh-map-ready', draw)
    return () => el?.removeEventListener('hmh-map-ready', draw)
  }, [pinKey])

  useEffect(() => {
    markers.current.forEach((k, id) => {
      k.getElement()?.firstElementChild?.classList.toggle('is-active', id === active)
      k.setZIndexOffset(id === active ? 1000 : 0)
    })
  }, [active])

  const value = picker?.value
  useEffect(() => {
    const el = box.current
    const draw = () => void import('leaflet').then(({ default: L }) => {
      const m = map.current
      if (!m || !value) return
      if (pick.current) pick.current.setLatLng(value)
      else {
        const marker = L.marker(value, { draggable: true, icon: L.divIcon({ className: 'house-pin', iconSize: [28, 28] }) }).addTo(m)
        marker.on('dragend', () => { const p = marker.getLatLng(); latest.current.picker?.onPick({ lat: p.lat, lng: p.lng }) })
        pick.current = marker
      }
      if (!m.getBounds().contains(value)) m.setView(value, 17)
    })
    draw()
    el?.addEventListener('hmh-map-ready', draw)
    return () => el?.removeEventListener('hmh-map-ready', draw)
  }, [value?.lat, value?.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  const center = picker?.center
  useEffect(() => {
    if (center && !latest.current.picker?.value) map.current?.setView(center, 13)
  }, [center?.[0], center?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={box} role="application" aria-label={label} className={className} />
}
