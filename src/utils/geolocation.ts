import { auth } from '../firebase';
import {
  detectDeviceLocationDefaults,
  inferCountryFromLocation,
  inferRegionFromLocation,
} from './rankingBadges';

export type GeolocationPermissionStatus =
  | 'idle'
  | 'requesting'
  | 'granted'
  | 'denied'
  | 'unavailable'
  | 'error';

export interface GpsLocationState {
  status: GeolocationPermissionStatus;
  city: string;
  region: string;
  country: string;
  countryCode: string;
  lat?: number;
  lng?: number;
  updatedAtMs?: number;
  errorMessage?: string;
}

const GPS_STORAGE_KEY = 'hiraya_gps_location_v1';
const GPS_EVENT_NAME = 'hiraya:gps-updated';

export function readCachedGpsLocation(): GpsLocationState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GPS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GpsLocationState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng)
    ) {
      const defaults = detectDeviceLocationDefaults();
      return {
        status: parsed.status === 'granted' ? 'granted' : 'idle',
        city: String(parsed.city || defaults.city).trim(),
        region: String(parsed.region || '').trim(),
        country: String(parsed.country || defaults.country).trim(),
        countryCode: String(parsed.countryCode || defaults.countryCode).trim(),
        lat: parsed.lat,
        lng: parsed.lng,
        updatedAtMs:
          typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCachedGpsLocation(next: GpsLocationState): void {
  if (typeof window === 'undefined') return;
  try {
    if (next.status === 'granted' && typeof next.lat === 'number' && typeof next.lng === 'number') {
      window.localStorage.setItem(GPS_STORAGE_KEY, JSON.stringify(next));
    }
    window.dispatchEvent(new CustomEvent<GpsLocationState>(GPS_EVENT_NAME, { detail: next }));
  } catch {
    // Non-fatal storage failure
  }
}

export function subscribeGpsLocationChanges(
  handler: (next: GpsLocationState) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (ev: Event) => {
    const detail = (ev as CustomEvent<GpsLocationState>).detail;
    if (detail) handler(detail);
  };
  window.addEventListener(GPS_EVENT_NAME, listener);
  return () => window.removeEventListener(GPS_EVENT_NAME, listener);
}

export async function queryBrowserGeolocationPermission(): Promise<
  'granted' | 'prompt' | 'denied' | 'unsupported'
> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return 'unsupported';
  }
  try {
    if (navigator.permissions?.query) {
      const result = await navigator.permissions.query({ name: 'geolocation' });
      if (result.state === 'granted' || result.state === 'prompt' || result.state === 'denied') {
        return result.state;
      }
    }
  } catch {
    // Some browsers/WebViews reject permissions.query({ name: 'geolocation' })
  }
  return 'prompt';
}

async function reverseGeocodeViaServer(
  lat: number,
  lng: number
): Promise<{
  city: string;
  region: string;
  country: string;
  countryCode: string;
}> {
  const fallbackDefaults = detectDeviceLocationDefaults();
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      const res = await fetch(
        `/api/location/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          city?: string;
          region?: string;
          country?: string;
          countryCode?: string;
        };
        const country = String(data.country || fallbackDefaults.country).trim();
        const city = String(data.city || fallbackDefaults.city).trim();
        const countryInfo = inferCountryFromLocation(city, country, '');
        return {
          city: city || fallbackDefaults.city,
          region:
            String(data.region || '').trim() ||
            inferRegionFromLocation(city, country, ''),
          country: countryInfo.label || country,
          countryCode:
            String(data.countryCode || countryInfo.code || fallbackDefaults.countryCode)
              .trim()
              .toUpperCase(),
        };
      }
    } catch {
      // Fall through to browser-side reverse lookup
    }
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&zoom=10&addressdetails=1`,
      { headers: { Accept: 'application/json' } }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        address?: Record<string, string | undefined>;
      };
      const addr = json.address ?? {};
      const city =
        addr.city ||
        addr.town ||
        addr.municipality ||
        addr.suburb ||
        addr.city_district ||
        addr.state_district ||
        addr.province ||
        addr.state ||
        fallbackDefaults.city;
      const country = addr.country || fallbackDefaults.country;
      const countryCode = (
        addr.country_code ||
        inferCountryFromLocation(city, country, '').code ||
        fallbackDefaults.countryCode
      ).toUpperCase();
      return {
        city: String(city).trim(),
        region: String(addr.region || addr.state || '').trim(),
        country: String(country).trim(),
        countryCode,
      };
    }
  } catch {
    // Use device timezone defaults if reverse lookup is blocked
  }

  return {
    city: fallbackDefaults.city,
    region: fallbackDefaults.regionId,
    country: fallbackDefaults.country,
    countryCode: fallbackDefaults.countryCode,
  };
}

let inFlightLocationRequest: Promise<GpsLocationState> | null = null;

/**
 * Invokes `navigator.geolocation.getCurrentPosition` synchronously on call
 * so browser user-gesture requirements are preserved when called from a click handler.
 */
export function requestBrowserGeolocation(options?: {
  forceRefresh?: boolean;
}): Promise<GpsLocationState> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    const defaults = detectDeviceLocationDefaults();
    return Promise.resolve({
      status: 'unavailable',
      city: defaults.city,
      region: defaults.regionId,
      country: defaults.country,
      countryCode: defaults.countryCode,
      errorMessage: 'Geolocation is not supported on this device/browser.',
    });
  }

  if (inFlightLocationRequest && !options?.forceRefresh) {
    return inFlightLocationRequest;
  }

  const cached = readCachedGpsLocation();
  const promise = new Promise<GpsLocationState>((resolve) => {
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lng = Number(pos.coords.longitude.toFixed(4));
          void reverseGeocodeViaServer(lat, lng)
            .then((resolved) => {
              const next: GpsLocationState = {
                status: 'granted',
                city: resolved.city,
                region: resolved.region,
                country: resolved.country,
                countryCode: resolved.countryCode,
                lat,
                lng,
                updatedAtMs: Date.now(),
              };
              writeCachedGpsLocation(next);
              resolve(next);
            })
            .catch(() => {
              const defaults = detectDeviceLocationDefaults();
              const next: GpsLocationState = {
                status: 'granted',
                city: cached?.city || defaults.city,
                region: cached?.region || defaults.regionId,
                country: cached?.country || defaults.country,
                countryCode: cached?.countryCode || defaults.countryCode,
                lat,
                lng,
                updatedAtMs: Date.now(),
              };
              writeCachedGpsLocation(next);
              resolve(next);
            });
        },
        (err) => {
          const defaults = detectDeviceLocationDefaults();
          const isDenied = err.code === 1;
          const next: GpsLocationState = {
            status: isDenied ? 'denied' : 'error',
            city: cached?.city || defaults.city,
            region: cached?.region || defaults.regionId,
            country: cached?.country || defaults.country,
            countryCode: cached?.countryCode || defaults.countryCode,
            lat: cached?.lat,
            lng: cached?.lng,
            errorMessage: isDenied
              ? 'Location permission is blocked. Please allow location access in your browser site settings.'
              : err.message || 'Unable to read GPS location right now.',
          };
          writeCachedGpsLocation(next);
          resolve(next);
        },
        {
          enableHighAccuracy: false,
          timeout: 10_000,
          maximumAge: options?.forceRefresh ? 0 : 180_000,
        }
      );
    } catch (error) {
      const defaults = detectDeviceLocationDefaults();
      resolve({
        status: 'error',
        city: cached?.city || defaults.city,
        region: cached?.region || defaults.regionId,
        country: cached?.country || defaults.country,
        countryCode: cached?.countryCode || defaults.countryCode,
        errorMessage:
          error instanceof Error ? error.message : 'Unable to request location permission.',
      });
    }
  }).finally(() => {
    inFlightLocationRequest = null;
  });

  inFlightLocationRequest = promise;
  return promise;
}
