import type { Brew, BrewEquipmentDetails, BrewRecordDetails, BrewRecordDetailsInput } from "./types";
import { brewRecordDetailsInputSchema } from "./schemas";
import { withoutTrailingBlankPours } from "./free-brew-notes";
import { formatGrindSetting, grindSettingGrinderName, parseLegacyGrindSetting, type GrindSetting } from "./grinders";

/**
 * New structured `grind` input supersedes the legacy strings, which are then not written.
 * Input that only carries legacy strings (the pre-structured edit form) is preserved as typed,
 * plus a structured `grind` when — and only when — the pair parses safely.
 */
function normalizeEquipment(equipment: BrewEquipmentDetails | null): BrewEquipmentDetails | null {
  if (!equipment) return null;
  if (equipment.grind) {
    const next = { ...equipment };
    delete next.grinder;
    delete next.grinderSetting;
    return next;
  }
  const grind = parseLegacyGrindSetting(equipment.grinder, equipment.grinderSetting);
  return grind ? { ...equipment, grind } : equipment;
}

export function normalizeBrewRecordDetailsInput(input: BrewRecordDetailsInput) {
  const parsed = brewRecordDetailsInputSchema.parse(input);
  const bean = parsed.bean && Object.keys(parsed.bean).length ? parsed.bean : null;
  const equipment = normalizeEquipment(parsed.equipment && Object.keys(parsed.equipment).length ? parsed.equipment as BrewEquipmentDetails : null);
  const pours = withoutTrailingBlankPours(parsed.pouring?.pours ?? []);
  const pouring = parsed.pouring?.method || pours.length ? { ...(parsed.pouring?.method && { method: parsed.pouring.method }), ...(pours.length && { pours }) } : null;
  const normalized = { bean, equipment, actualDoseGrams: parsed.actualDoseGrams ?? null, actualWaterGrams: parsed.actualWaterGrams ?? null, actualTemperatureCelsius: parsed.actualTemperatureCelsius ?? null, notes: parsed.notes ?? null, ...(pouring && { pouring }) };
  return Object.values(normalized).every((value) => value === null) ? null : normalized;
}

/**
 * Local schema v1 → v2 and cloud read boundary: add `grind` to recorded equipment only when the
 * legacy grinder is a known model and its setting parses to a legal value. The legacy strings are
 * kept untouched as read-only history; anything unparseable is left exactly as it was.
 * Returns the same object when nothing changes.
 */
export function migrateLegacyEquipmentGrind(details: BrewRecordDetails | null): BrewRecordDetails | null {
  const equipment = details?.equipment;
  if (!details || !equipment || equipment.grind) return details;
  const grind = parseLegacyGrindSetting(equipment.grinder, equipment.grinderSetting);
  return grind ? { ...details, equipment: { ...equipment, grind } } : details;
}

export function migrateBrewEquipmentGrind(brew: Brew): Brew {
  const recordDetails = migrateLegacyEquipmentGrind(brew.recordDetails);
  return recordDetails === brew.recordDetails ? brew : { ...brew, recordDetails };
}

/** Display values for recorded equipment: the structured setting wins over legacy text. */
export function recordedGrind(equipment: BrewEquipmentDetails | null | undefined): { grinder?: string; setting?: string; grind?: GrindSetting } {
  if (equipment?.grind) return { grind: equipment.grind, grinder: grindSettingGrinderName(equipment.grind), setting: formatGrindSetting(equipment.grind) };
  return { ...(equipment?.grinder && { grinder: equipment.grinder }), ...(equipment?.grinderSetting && { setting: equipment.grinderSetting }) };
}

export function calculateNumericDifference(actual?:number|null,target?:number|null):number|null { return Number.isFinite(actual)&&Number.isFinite(target)?(actual as number)-(target as number):null; }
export function formatSignedNumber(value:number|null,unit=""):string { if(!Number.isFinite(value)) return "—"; const safe=Object.is(value,-0)?0:value as number; return `${safe>0?"+":""}${Number.isInteger(safe)?safe:Number(safe.toFixed(2))}${unit}`; }
