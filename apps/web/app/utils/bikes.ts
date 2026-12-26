export const BIKE_TEXT_MAX_LENGTH = 50;

export type TBikeInput = {
  brand: string | null;
  isDefault: boolean;
  model: string | null;
  name: string | null;
};

export type TBike = TBikeInput & { id: number };

// The name can only be left out when the brand and the model both stand for it
export const isNameRequired = ({ brand, model }: { brand: string; model: string }) =>
  !brand.trim() || !model.trim();

export const getBikeLabel = ({ name, brand, model }: TBike) => name ?? `${brand} ${model}`;

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length <= BIKE_TEXT_MAX_LENGTH;

export function parseBike(body: unknown): TBikeInput | null {
  const { brand, isDefault, model, name } = (body ?? {}) as Record<string, unknown>;

  if (!isText(name) || !isText(brand) || !isText(model) || typeof isDefault !== 'boolean')
    return null;
  if (!name.trim() && isNameRequired({ brand, model })) return null;

  return {
    name: name.trim() || null,
    brand: brand.trim() || null,
    model: model.trim() || null,
    isDefault,
  };
}
