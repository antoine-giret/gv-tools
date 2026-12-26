import { BIKE_MAX_KM } from './bikes';
import { isDay } from './commutes';

export const MAINTENANCE_TYPES = [
  { value: 'service', label: 'Révision' },
  { value: 'chain', label: 'Chaîne' },
  { value: 'cassette', label: 'Cassette / plateaux' },
  { value: 'tires', label: 'Pneus' },
  { value: 'brakes', label: 'Freins' },
  { value: 'transmission', label: 'Transmission / câbles' },
  { value: 'wheels', label: 'Roues' },
  { value: 'motor', label: 'Batterie / moteur' },
  { value: 'cleaning', label: 'Nettoyage / lubrification' },
  { value: 'other', label: 'Autre' },
] as const;

export const NOTE_MAX_LENGTH = 500;

export type TMaintenanceType = (typeof MAINTENANCE_TYPES)[number]['value'];

export type TMaintenanceInput = {
  // YYYY-MM-DD
  date: string;
  // The one of the bike that day, in meters
  distance: number | null;
  note: string;
  type: TMaintenanceType;
};

export type TMaintenance = TMaintenanceInput & { id: number };

const isType = (type: unknown): type is TMaintenanceType =>
  MAINTENANCE_TYPES.some(({ value }) => value === type);

// Today where the day starts first (UTC+14): the time zone of the user is not known
const getLastDay = () => new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);

export function parseMaintenance(body: unknown): TMaintenanceInput | null {
  const { date, distance, note, type } = (body ?? {}) as Record<string, unknown>;

  if (!isType(type) || !isDay(date) || date > getLastDay()) return null;
  if (typeof note !== 'string' || note.trim().length > NOTE_MAX_LENGTH) return null;
  if (
    distance !== null &&
    !(typeof distance === 'number' && distance >= 0 && distance <= BIKE_MAX_KM * 1000)
  )
    return null;

  return { type, date, distance, note: note.trim() };
}
