/** UN/ECE Recommendation 20 – gebräuchliche Einheiten-Codes (BT-130) mit deutscher Anzeige. */
export const UNIT_CODES = {
  C62: { label: "Stk.", long: "Stück" },
  HUR: { label: "Std.", long: "Stunde" },
  DAY: { label: "Tag", long: "Tag" },
  MON: { label: "Monat", long: "Monat" },
  ANN: { label: "Jahr", long: "Jahr" },
  LS: { label: "Pausch.", long: "Pauschale" },
  KGM: { label: "kg", long: "Kilogramm" },
  MTR: { label: "m", long: "Meter" },
  MTK: { label: "m²", long: "Quadratmeter" },
  LTR: { label: "l", long: "Liter" },
  KMT: { label: "km", long: "Kilometer" },
} as const;

export type UnitCode = keyof typeof UNIT_CODES;

export const unitLabel = (code: string) => UNIT_CODES[code as UnitCode]?.label ?? code;
