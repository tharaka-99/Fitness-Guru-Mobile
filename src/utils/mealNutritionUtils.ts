import { MealItem, MealItemID, MealItemUnit } from "@utils/types/mealPlanTypes";

export interface ResolvedMealItemNutrition {
  calories: number;
  carbs: number;
  fats: number;
  protein: number;
  count: number;
  unitName: string;
  gramEquivalent: number;
  effectiveGrams: number;
  quantityDisplay: string;
}

const GRAM_UNIT_ALIASES = new Set(["g", "gram", "grams"]);

const ABBREVIATED_UNITS = new Set([
  "g",
  "kg",
  "mg",
  "ml",
  "l",
  "tbsp",
  "tsp",
  "oz",
  "lb",
  "lbs",
]);

const COUNTABLE_UNIT_PLURALS: Record<string, [string, string]> = {
  slice: ["slice", "slices"],
  slices: ["slice", "slices"],
  piece: ["piece", "pieces"],
  pieces: ["piece", "pieces"],
  cup: ["cup", "cups"],
  cups: ["cup", "cups"],
  scoop: ["scoop", "scoops"],
  scoops: ["scoop", "scoops"],
  egg: ["egg", "eggs"],
  eggs: ["egg", "eggs"],
  bowl: ["bowl", "bowls"],
  bowls: ["bowl", "bowls"],
  packet: ["packet", "packets"],
  packets: ["packet", "packets"],
  serving: ["serving", "servings"],
  servings: ["serving", "servings"],
};

const stripLeadingOne = (label: string): string =>
  label.trim().replace(/^1\s*(?=[a-zA-Z])/, "").trim();

const normalizeUnitToken = (label: string): string => {
  const cleaned = stripLeadingOne(label).toLowerCase();
  if (GRAM_UNIT_ALIASES.has(cleaned)) return "g";
  const countable = COUNTABLE_UNIT_PLURALS[cleaned];
  return countable ? countable[0] : cleaned;
};

const toNonNegativeNumber = (value: unknown): number => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

const formatQuantityNumber = (value: number): string => {
  if (!Number.isFinite(value)) return "0";
  return Number.isInteger(value)
    ? String(value)
    : String(Number(value.toFixed(2)));
};

const formatUnitLabel = (rawUnitName: string, count: number): string => {
  const cleaned = stripLeadingOne(rawUnitName);
  if (!cleaned) return "";

  const lower = cleaned.toLowerCase();
  if (GRAM_UNIT_ALIASES.has(lower)) return "g";
  if (ABBREVIATED_UNITS.has(lower)) return lower;

  const countable = COUNTABLE_UNIT_PLURALS[lower];
  if (countable) {
    return count === 1 ? countable[0] : countable[1];
  }

  return cleaned;
};

const isMealItemUnitObject = (value: unknown): value is MealItemUnit =>
  typeof value === "object" &&
  value !== null &&
  ("gramEquivalent" in value || "unitName" in value);

const findMatchingUnitByLabel = (
  units: MealItemUnit[],
  candidateLabel: string
): MealItemUnit | undefined => {
  const trimmed = candidateLabel.trim().toLowerCase();
  if (!trimmed) return undefined;

  const normalizedCandidate = normalizeUnitToken(candidateLabel);
  return units.find((u) => {
    const raw = (u.unitName || "").trim().toLowerCase();
    return (
      raw === trimmed || normalizeUnitToken(u.unitName || "") === normalizedCandidate
    );
  });
};

const resolveUnitForItem = (
  item: MealItem,
  mealItemId: MealItemID | null
): { unitName: string; gramEquivalent: number } => {
  const baseUnit = mealItemId?.unit || item?.unit || "Gram";
  const units = Array.isArray(mealItemId?.units) ? mealItemId.units : [];
  const hasPopulatedMealItem = mealItemId !== null;

  // 1. Check explicit gramEquivalent on the item entry
  const explicitGramEquivalent = toNonNegativeNumber(item?.gramEquivalent);
  if (explicitGramEquivalent > 0) {
    const explicitLabel =
      item?.unitName ||
      (typeof item?.selectedUnit === "string" ? item.selectedUnit : undefined) ||
      (hasPopulatedMealItem && typeof item?.unit === "string"
        ? item.unit
        : undefined) ||
      units.find((u) => Number(u.gramEquivalent) === explicitGramEquivalent)
        ?.unitName ||
      baseUnit;
    return {
      unitName: explicitLabel,
      gramEquivalent: explicitGramEquivalent,
    };
  }

  // 2. Check explicit unit object on selectedUnit or item.unit
  const rawItemUnit = (item as unknown as { unit?: unknown })?.unit;
  const unitObject = isMealItemUnitObject(item?.selectedUnit)
    ? item.selectedUnit
    : hasPopulatedMealItem && isMealItemUnitObject(rawItemUnit)
      ? rawItemUnit
      : null;

  if (unitObject) {
    const matched = unitObject._id
      ? units.find((u) => u._id === unitObject._id)
      : unitObject.unitName
        ? findMatchingUnitByLabel(units, unitObject.unitName)
        : undefined;
    const gramEq = toNonNegativeNumber(
      unitObject.gramEquivalent ?? matched?.gramEquivalent
    );
    return {
      unitName: unitObject.unitName || matched?.unitName || baseUnit,
      gramEquivalent: gramEq > 0 ? gramEq : 1,
    };
  }

  // 3. Check explicit unitId (or string ID in selectedUnit)
  const candidateId =
    item?.unitId ||
    (typeof item?.selectedUnit === "string" ? item.selectedUnit : undefined);
  if (candidateId) {
    const matchedById = units.find((u) => u._id === candidateId);
    if (matchedById) {
      const gramEq = toNonNegativeNumber(matchedById.gramEquivalent);
      return {
        unitName: matchedById.unitName || baseUnit,
        gramEquivalent: gramEq > 0 ? gramEq : 1,
      };
    }
  }

  // 4. Check explicit unit label on the item entry
  const explicitUnitLabel =
    item?.unitName ||
    (typeof item?.selectedUnit === "string" ? item.selectedUnit : undefined) ||
    (hasPopulatedMealItem && typeof item?.unit === "string"
      ? item.unit
      : undefined);

  if (explicitUnitLabel) {
    const matchedByName = findMatchingUnitByLabel(units, explicitUnitLabel);
    if (matchedByName) {
      const gramEq = toNonNegativeNumber(matchedByName.gramEquivalent);
      return {
        unitName: matchedByName.unitName || explicitUnitLabel,
        gramEquivalent: gramEq > 0 ? gramEq : 1,
      };
    }
    return {
      unitName: explicitUnitLabel,
      gramEquivalent: 1,
    };
  }

  // 5. Fallback when the backend entry omits the selected unit:
  // - Single configured serving unit (e.g. butter -> 1tbsp = 14 g): use it directly.
  // - Multiple units (e.g. White Bread -> 1g / 1 Slice): if count is a small serving
  //   count (<= 10) and a serving unit (> 1 g) exists, use that serving unit; otherwise
  //   default to the 1 g unit so gram-based counts (e.g. 50) are not inflated into servings.
  if (units.length === 1 && toNonNegativeNumber(units[0]?.gramEquivalent) > 0) {
    return {
      unitName: units[0].unitName || baseUnit,
      gramEquivalent: toNonNegativeNumber(units[0].gramEquivalent),
    };
  }

  if (units.length > 1) {
    const count = toNonNegativeNumber(item?.count);
    const servingUnit = units.find((u) => toNonNegativeNumber(u.gramEquivalent) > 1);
    const gramUnit = units.find((u) => toNonNegativeNumber(u.gramEquivalent) === 1);

    if (servingUnit && count > 0 && count <= 10) {
      return {
        unitName: servingUnit.unitName || baseUnit,
        gramEquivalent: toNonNegativeNumber(servingUnit.gramEquivalent),
      };
    }

    if (gramUnit) {
      return {
        unitName: gramUnit.unitName || baseUnit,
        gramEquivalent: 1,
      };
    }
  }

  return {
    unitName: baseUnit,
    gramEquivalent: 1,
  };
};

/**
 * Resolves serving unit, effective grams, macros, and calories for a single meal item.
 * Uses `calPerUnit` (per `unitAmount`, defaulting to 100 g) as the calorie source of truth,
 * falling back to macro-derived calories (`4/9/4`) only when `calPerUnit` is absent or <= 0.
 */
export const resolveMealItemNutrition = (
  item?: MealItem | null
): ResolvedMealItemNutrition => {
  if (!item) {
    return {
      calories: 0,
      carbs: 0,
      fats: 0,
      protein: 0,
      count: 0,
      unitName: "",
      gramEquivalent: 1,
      effectiveGrams: 0,
      quantityDisplay: "",
    };
  }

  const mealItemId =
    typeof item.mealItemId === "object" && item.mealItemId !== null
      ? item.mealItemId
      : null;
  const nutritionSource = mealItemId ?? (item as unknown as MealItemID);

  const count = toNonNegativeNumber(item.count);
  const rawUnitAmount = toNonNegativeNumber(
    mealItemId?.unitAmount ?? item.unitAmount ?? nutritionSource?.unitAmount
  );
  const unitAmount = rawUnitAmount > 0 ? rawUnitAmount : 100;

  const { unitName, gramEquivalent } = resolveUnitForItem(item, mealItemId);
  const effectiveGrams = count * gramEquivalent;
  const multiplier = effectiveGrams / unitAmount;

  const carbs = toNonNegativeNumber(nutritionSource?.carbs) * multiplier;
  const fats = toNonNegativeNumber(nutritionSource?.fats) * multiplier;
  const protein = toNonNegativeNumber(nutritionSource?.protein) * multiplier;
  const macroCalories = carbs * 4 + fats * 9 + protein * 4;

  const calPerUnit = toNonNegativeNumber(
    mealItemId?.calPerUnit ?? item.calPerUnit ?? nutritionSource?.calPerUnit
  );
  const calories = calPerUnit > 0 ? calPerUnit * multiplier : macroCalories;

  const formattedUnit = formatUnitLabel(unitName, count);
  const countText = formatQuantityNumber(count);

  const quantityDisplay = `${countText}${formattedUnit ? ` ${formattedUnit}` : ""}`;

  return {
    calories,
    carbs,
    fats,
    protein,
    count,
    unitName: formattedUnit,
    gramEquivalent,
    effectiveGrams,
    quantityDisplay,
  };
};
