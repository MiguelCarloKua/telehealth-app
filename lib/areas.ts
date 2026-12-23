// Approximate centre points. Distances are straight lines between areas, not travel routes.
export interface Area { name: string; city: string; lat: number; lng: number }
export const AREAS: Area[] = [
  { name: 'Grace Park', city: 'Caloocan', lat: 14.6445, lng: 120.9845 },
  { name: 'Sangandaan', city: 'Caloocan', lat: 14.6575, lng: 120.973 },
  { name: 'Tugatog', city: 'Malabon', lat: 14.6655, lng: 120.967 },
  { name: 'Karuhatan', city: 'Valenzuela', lat: 14.6885, lng: 120.975 },
  { name: 'Navotas', city: 'Navotas', lat: 14.6585, lng: 120.948 },
  { name: 'Diliman', city: 'Quezon City', lat: 14.6537, lng: 121.0689 },
  { name: 'Cubao', city: 'Quezon City', lat: 14.6195, lng: 121.051 },
  { name: 'Novaliches', city: 'Quezon City', lat: 14.721, lng: 121.04 },
  { name: 'Ermita', city: 'Manila', lat: 14.5825, lng: 120.9845 },
  { name: 'Sampaloc', city: 'Manila', lat: 14.6042, lng: 120.9942 },
  { name: 'Tondo', city: 'Manila', lat: 14.617, lng: 120.967 },
  { name: 'Greenhills', city: 'San Juan', lat: 14.602, lng: 121.049 },
  { name: 'Wack-Wack', city: 'Mandaluyong', lat: 14.5895, lng: 121.05 },
  { name: 'Concepcion', city: 'Marikina', lat: 14.6507, lng: 121.1029 },
  { name: 'Ortigas Center', city: 'Pasig', lat: 14.586, lng: 121.0614 },
  { name: 'Pateros', city: 'Pateros', lat: 14.545, lng: 121.067 },
  { name: 'Poblacion', city: 'Makati', lat: 14.565, lng: 121.031 },
  { name: 'BGC', city: 'Taguig', lat: 14.5502, lng: 121.0492 },
  { name: 'Malibay', city: 'Pasay', lat: 14.538, lng: 121.008 },
  { name: 'BF Homes', city: 'Parañaque', lat: 14.4545, lng: 121.024 },
  { name: 'Pamplona', city: 'Las Piñas', lat: 14.4456, lng: 120.9834 },
  { name: 'Alabang', city: 'Muntinlupa', lat: 14.4195, lng: 121.043 },
];
export const findArea = (name?: string | null) => AREAS.find((area) => area.name === name) ?? null;

export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}
