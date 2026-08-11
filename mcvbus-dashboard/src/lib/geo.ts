// Small geo helpers for map previews. No turf dependency — just the
// haversine-adjacent formulas needed for a circle outline and a polyline.

const EARTH_RADIUS_M = 6_371_000

/**
 * Builds a GeoJSON Polygon approximating a circle of `radiusMeters` around
 * `[lng, lat]`. Used to preview a stop's geofence radius on the map.
 */
export function circlePolygon(
  lng: number,
  lat: number,
  radiusMeters: number,
  points = 64,
): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = []
  const latRad = (lat * Math.PI) / 180

  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * 2 * Math.PI
    const dx = radiusMeters * Math.cos(angle)
    const dy = radiusMeters * Math.sin(angle)

    const dLat = dy / EARTH_RADIUS_M
    const dLng = dx / (EARTH_RADIUS_M * Math.cos(latRad))

    coords.push([lng + (dLng * 180) / Math.PI, lat + (dLat * 180) / Math.PI])
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [coords] },
  }
}

/** Builds a GeoJSON LineString from an ordered list of [lng, lat] points. */
export function lineString(
  points: [number, number][],
): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points },
  }
}
