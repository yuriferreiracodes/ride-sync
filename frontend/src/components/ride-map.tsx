import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'

import type { Coordinates } from '@/types'

setWorkerUrl(workerUrl)

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'
const ROUTE_ID = 'route'
const OVERVIEW_PADDING = { top: 120, bottom: 64, left: 56, right: 56 }
const FOLLOW_CAMERA = { zoom: 16, pitch: 50 }
const SMOOTHING_MS = 120
const JUMP_THRESHOLD_DEGREES = 0.005

interface Car {
  location: Coordinates
  heading: number
}

interface RideMapProps {
  /** Points that the overview camera keeps on screen. */
  focus: Coordinates[]
  route?: Coordinates[]
  /** The part of the route already driven, from 0 to 1. */
  progress?: number
  car?: Car
  passenger?: Coordinates
  pickup?: Coordinates
  dropoff?: Coordinates
  /** Follow the car like a navigation app. */
  follow?: boolean
}

export function RideMap(props: RideMapProps) {
  const { focus, route, progress = 0, car, passenger, pickup, dropoff, follow = false } = props
  const containerRef = useRef<HTMLDivElement>(null)
  const map = useMap(containerRef, focus[0])

  useRoute(map, route, progress)
  useMarker(map, 'marker-passenger', passenger)
  useMarker(map, 'marker-pickup', pickup)
  useMarker(map, 'marker-dropoff', dropoff)
  useOverviewCamera(map, focus, !follow)
  useCar(map, car, follow)

  return <div ref={containerRef} className="size-full" />
}

function useMap(containerRef: React.RefObject<HTMLDivElement | null>, center: Coordinates) {
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const initialCenter = useRef(center)

  useEffect(() => {
    const instance = new MapLibreMap({
      container: containerRef.current!,
      style: STYLE_URL,
      center: initialCenter.current,
      zoom: 14,
      attributionControl: false,
    })

    instance.on('load', () => {
      instance.addSource(ROUTE_ID, { type: 'geojson', data: toLine([]), lineMetrics: true })
      instance.addLayer({
        id: ROUTE_ID,
        type: 'line',
        source: ROUTE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-width': 6 },
      })
      setMap(instance)
    })

    return () => {
      setMap(null)
      instance.remove()
    }
  }, [containerRef])

  return map
}

function useRoute(map: MapLibreMap | null, route: Coordinates[] | undefined, progress: number) {
  const routeKey = JSON.stringify(route ?? [])

  useEffect(() => {
    map?.getSource<GeoJSONSource>(ROUTE_ID)?.setData(toLine(JSON.parse(routeKey)))
  }, [map, routeKey])

  useEffect(() => {
    map?.setPaintProperty(ROUTE_ID, 'line-gradient', [
      'step',
      ['line-progress'],
      progress > 0 ? '#b9b9be' : '#0a0a0a',
      progress,
      '#0a0a0a',
    ])
  }, [map, progress])
}

function useMarker(map: MapLibreMap | null, className: string, location?: Coordinates) {
  const [lng, lat] = location ?? []

  useEffect(() => {
    if (!map || lng === undefined || lat === undefined) return
    const marker = new Marker({ element: createElement(className) })
      .setLngLat([lng, lat])
      .addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, className, lng, lat])
}

function useOverviewCamera(map: MapLibreMap | null, focus: Coordinates[], enabled: boolean) {
  const focusKey = JSON.stringify(focus)

  useEffect(() => {
    if (!map || !enabled) return

    const bounds = new LngLatBounds()
    for (const point of JSON.parse(focusKey) as Coordinates[]) bounds.extend(point)

    const fit = () =>
      map.fitBounds(bounds, {
        padding: OVERVIEW_PADDING,
        maxZoom: 15.5,
        bearing: 0,
        pitch: 0,
        duration: 700,
      })

    fit()
    map.on('resize', fit)
    return () => {
      map.off('resize', fit)
    }
  }, [map, focusKey, enabled])
}

/** Moves the car smoothly between server updates. */
function useCar(map: MapLibreMap | null, car: Car | undefined, follow: boolean) {
  const targetRef = useRef(car)
  const followRef = useRef(follow)
  const visible = car !== undefined

  useEffect(() => {
    targetRef.current = car
    followRef.current = follow
  })

  useEffect(() => {
    if (!map || !visible || !targetRef.current) return

    let current = targetRef.current
    let previousTime = performance.now()
    let frame = 0
    const marker = new Marker({
      element: createElement('marker-car'),
      rotationAlignment: 'map',
      pitchAlignment: 'map',
    })
      .setLngLat(current.location)
      .setRotation(current.heading)
      .addTo(map)

    function animate(time: number) {
      const target = targetRef.current
      if (target) {
        current = moveTowards(current, target, 1 - Math.exp((previousTime - time) / SMOOTHING_MS))
        marker.setLngLat(current.location).setRotation(current.heading)
        if (followRef.current) {
          map!.jumpTo({ center: current.location, bearing: current.heading, ...FOLLOW_CAMERA })
        }
      }
      previousTime = time
      frame = requestAnimationFrame(animate)
    }

    frame = requestAnimationFrame(animate)
    return () => {
      cancelAnimationFrame(frame)
      marker.remove()
    }
  }, [map, visible])
}

function moveTowards(current: Car, target: Car, amount: number): Car {
  const [lng, lat] = current.location
  const deltaLng = target.location[0] - lng
  const deltaLat = target.location[1] - lat
  if (Math.hypot(deltaLng, deltaLat) > JUMP_THRESHOLD_DEGREES) return target

  // Always turn the short way: 350 to 10 degrees is a 20 degree turn.
  const turn = ((target.heading - current.heading + 540) % 360) - 180
  return {
    location: [lng + deltaLng * amount, lat + deltaLat * amount],
    heading: (current.heading + turn * amount + 360) % 360,
  }
}

function createElement(className: string) {
  const element = document.createElement('div')
  element.className = className
  return element
}

function toLine(coordinates: Coordinates[]) {
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates },
  }
}
