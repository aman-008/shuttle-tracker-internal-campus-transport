import { lazy, Suspense } from 'react'
import type { Route, Stop, Vehicle } from '@/lib/api'

const MapContents = lazy(() => import('./map-contents'))

export function MapView({ routes, stops, vehicles, selectedRouteId }: {
  routes: Route[]
  stops: Stop[]
  vehicles: Vehicle[]
  selectedRouteId?: string
}) {
  return <div className="map-frame">
    <Suspense fallback={<div className="map-loading">Loading campus map…</div>}>
      <MapContents routes={routes} stops={stops} vehicles={vehicles} selectedRouteId={selectedRouteId} />
    </Suspense>
  </div>
}
