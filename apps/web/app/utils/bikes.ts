export const BIKE_TEXT_MAX_LENGTH = 50;

export const BIKE_MAX_KM = 999_999;

export const BIKE_PHOTO_MAX_BYTES = 1024 * 1024;

export type TBikeInput = {
  brand: string | null;
  // In meters. Null goes back to the distance of the traces, undefined changes nothing
  distance?: number | null;
  isDefault: boolean;
  model: string | null;
  name: string | null;
};

export type TBike = TBikeInput & {
  distance: number;
  id: number;
  // Null without a photo
  photoVersion: number | null;
};

// The name can only be left out when the brand and the model both stand for it
export const isNameRequired = ({ brand, model }: { brand: string; model: string }) =>
  !brand.trim() || !model.trim();

export const getBikeLabel = ({ name, brand, model }: TBike) => name ?? `${brand} ${model}`;

// Already the label without a name
export const getBikeDetails = ({ name, brand, model }: TBike) =>
  name ? [brand, model].filter(Boolean).join(' ') : '';

export const getBikePhotoUrl = (userId: number, { id, photoVersion }: TBike) =>
  photoVersion === null ? null : `/api/users/${userId}/bikes/${id}/photo?v=${photoVersion}`;

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length <= BIKE_TEXT_MAX_LENGTH;

const isDistance = (value: unknown): value is number | null | undefined =>
  value == null || (typeof value === 'number' && value >= 0 && value <= BIKE_MAX_KM * 1000);

export function parseBike(body: unknown): TBikeInput | null {
  const { brand, distance, isDefault, model, name } = (body ?? {}) as Record<string, unknown>;

  if (!isText(name) || !isText(brand) || !isText(model) || typeof isDefault !== 'boolean')
    return null;
  if (!isDistance(distance)) return null;
  if (!name.trim() && isNameRequired({ brand, model })) return null;

  return {
    name: name.trim() || null,
    brand: brand.trim() || null,
    model: model.trim() || null,
    isDefault,
    distance,
  };
}
