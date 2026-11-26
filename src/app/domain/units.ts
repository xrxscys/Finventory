// All unit logic lives here so other unit systems can be added later.

export const WATER_FILL_RATIO = 0.85;

export interface TankDimensions {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

/** Gross tank volume in liters (L × W × H / 1000). */
export function volumeLiters(t: TankDimensions): number {
  return (t.lengthCm * t.widthCm * t.heightCm) / 1000;
}

/** Approximate water volume in liters (~85% of gross). */
export function approxWaterLiters(t: TankDimensions): number {
  return volumeLiters(t) * WATER_FILL_RATIO;
}

/** Rounds liters for display: 1 decimal under 10 L, whole numbers above. */
export function formatLiters(liters: number): string {
  const rounded = liters < 10 ? Math.round(liters * 10) / 10 : Math.round(liters);
  return `${rounded} L`;
}

export function formatDimensions(t: TankDimensions): string {
  return `${t.lengthCm} × ${t.widthCm} × ${t.heightCm} cm`;
}
