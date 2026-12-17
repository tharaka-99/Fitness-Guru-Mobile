import {
  ExerciseSessionPoint,
  LogEntryDto,
  ProgressMetricTab,
  ProgressRangeOption,
} from '@utils/types/analyticsTypes';
import { Unit } from '@utils/types/types';

export const KG_PER_LB = 0.45359237;

/**
 * Format number with thousands separators (e.g. 1,200)
 */
export const formatNumberWithCommas = (val: number): string => {
  if (val == null || isNaN(val)) return '0';
  const parts = val.toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

/**
 * Aggregates raw log entries into canonical ExerciseSessionPoint records.
 * Rules:
 * - Sorts chronologically ascending by logDate.
 * - Filters for eligible working sets (weight >= 0, reps > 0).
 * - Converts Imperial (lbs) to Metric (kg).
 * - Volume = sum(weightKg * reps).
 * - Max Weight = max(weightKg).
 * - Total Reps = sum(reps).
 */
export const aggregateEligibleSessions = (
  records: LogEntryDto[],
  exerciseId?: string
): ExerciseSessionPoint[] => {
  if (!Array.isArray(records) || records.length === 0) {
    return [];
  }

  // Sort ascending by logDate
  const sorted = [...records].sort((a, b) => {
    const timeA = new Date(a.logDate).getTime();
    const timeB = new Date(b.logDate).getTime();
    return timeA - timeB;
  });

  const sessionPoints: ExerciseSessionPoint[] = [];

  for (const entry of sorted) {
    if (!entry || !Array.isArray(entry.logSets) || entry.logSets.length === 0) {
      continue;
    }

    // Filter eligible sets: weight >= 0 and reps > 0
    const eligibleSets = entry.logSets.filter((set) => {
      const weight = Number(set.totalWeight);
      const reps = Number(set.totalReps);
      return !isNaN(weight) && weight >= 0 && !isNaN(reps) && reps > 0;
    });

    if (eligibleSets.length === 0) {
      continue;
    }

    let totalVolume = 0;
    let maxWeight = 0;
    let totalReps = 0;

    eligibleSets.forEach((set) => {
      const rawWeight = Number(set.totalWeight);
      const reps = Math.floor(Number(set.totalReps));
      // Normalize weight to kg if Imperial
      const isImperial = set.unit === Unit.Imperial || (set.unit as any) === 'Imperial';
      const weightKg = isImperial ? rawWeight * KG_PER_LB : rawWeight;

      totalVolume += weightKg * reps;
      if (weightKg > maxWeight) {
        maxWeight = weightKg;
      }
      totalReps += reps;
    });

    const sessionDate = new Date(entry.logDate);
    const dateLabel = sessionDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const fullDateLabel = sessionDate.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    sessionPoints.push({
      workoutSessionId: (entry as any).workoutSessionId || (entry as any)._id,
      exerciseId,
      completedAt: entry.logDate,
      dateLabel,
      fullDateLabel,
      setCount: eligibleSets.length,
      totalReps,
      volumeKg: Math.round(totalVolume * 10) / 10,
      maxWeightKg: Math.round(maxWeight * 10) / 10,
      sets: eligibleSets,
    });
  }

  return sessionPoints;
};

/**
 * Filters session points based on the selected range.
 */
export const filterSessionsByRange = (
  points: ExerciseSessionPoint[],
  range: ProgressRangeOption
): ExerciseSessionPoint[] => {
  if (!points || points.length === 0) return [];
  if (range === 'all') return points;
  return points.slice(-range);
};

export interface MetricProgressSummary {
  metric: ProgressMetricTab;
  heroLabel: string;
  unit: string;
  latestValue: number | null;
  firstValue: number | null;
  formattedHeroValue: string;
  latestDateFormatted: string | null;
  changePct: number | null;
  badgeStatus: 'positive' | 'negative' | 'neutral' | 'insufficient_data' | 'zero_baseline';
  badgeText: string | null;
}

/**
 * Computes hero metric, percentage change, and badge status across visible sessions.
 */
export const computeMetricProgress = (
  visiblePoints: ExerciseSessionPoint[],
  metric: ProgressMetricTab
): MetricProgressSummary => {
  const metricConfigs = {
    volume: {
      key: 'volumeKg' as const,
      heroLabel: 'Training Volume',
      unit: 'kg',
      format: (v: number) => `${formatNumberWithCommas(Math.round(v))} kg`,
    },
    weight: {
      key: 'maxWeightKg' as const,
      heroLabel: 'Max Working Weight',
      unit: 'kg',
      format: (v: number) => {
        const rounded = Math.round(v * 10) / 10;
        return `${formatNumberWithCommas(rounded)} kg`;
      },
    },
    reps: {
      key: 'totalReps' as const,
      heroLabel: 'Total Repetitions',
      unit: 'reps',
      format: (v: number) => `${formatNumberWithCommas(Math.round(v))} reps`,
    },
  };

  const config = metricConfigs[metric];

  if (!visiblePoints || visiblePoints.length === 0) {
    return {
      metric,
      heroLabel: config.heroLabel,
      unit: config.unit,
      latestValue: null,
      firstValue: null,
      formattedHeroValue: '--',
      latestDateFormatted: null,
      changePct: null,
      badgeStatus: 'insufficient_data',
      badgeText: null,
    };
  }

  const latestPoint = visiblePoints[visiblePoints.length - 1];
  const firstPoint = visiblePoints[0];

  const latestVal = latestPoint[config.key];
  const firstVal = firstPoint[config.key];

  const latestDateFormatted = `Latest workout - ${latestPoint.fullDateLabel}`;
  const formattedHeroValue = config.format(latestVal);

  if (visiblePoints.length < 2) {
    return {
      metric,
      heroLabel: config.heroLabel,
      unit: config.unit,
      latestValue: latestVal,
      firstValue: firstVal,
      formattedHeroValue,
      latestDateFormatted,
      changePct: null,
      badgeStatus: 'insufficient_data',
      badgeText: null,
    };
  }

  if (firstVal === 0) {
    return {
      metric,
      heroLabel: config.heroLabel,
      unit: config.unit,
      latestValue: latestVal,
      firstValue: firstVal,
      formattedHeroValue,
      latestDateFormatted,
      changePct: null,
      badgeStatus: 'zero_baseline',
      badgeText: 'N/A',
    };
  }

  const rawChange = ((latestVal - firstVal) / firstVal) * 100;
  let rounded = Math.round(rawChange * 10) / 10;
  if (Object.is(rounded, -0) || Math.abs(rounded) < 0.0001) {
    rounded = 0.0;
  }

  let badgeStatus: 'positive' | 'negative' | 'neutral' = 'neutral';
  let badgeText = `${rounded.toFixed(1)}%`;

  if (rounded > 0) {
    badgeStatus = 'positive';
    badgeText = `+${rounded.toFixed(1)}%`;
  } else if (rounded < 0) {
    badgeStatus = 'negative';
    badgeText = `${rounded.toFixed(1)}%`;
  } else {
    badgeStatus = 'neutral';
    badgeText = '0.0%';
  }

  return {
    metric,
    heroLabel: config.heroLabel,
    unit: config.unit,
    latestValue: latestVal,
    firstValue: firstVal,
    formattedHeroValue,
    latestDateFormatted,
    changePct: rounded,
    badgeStatus,
    badgeText,
  };
};

/**
 * Calculates readable round Y-axis ticks for SVG chart.
 */
export const generateYAxisTicks = (
  values: number[],
  targetCount = 5
): { minY: number; maxY: number; ticks: number[] } => {
  if (!values || values.length === 0) {
    return { minY: 0, maxY: 100, ticks: [0, 25, 50, 75, 100] };
  }

  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);

  if (dataMin === dataMax) {
    if (dataMax === 0) {
      return { minY: 0, maxY: 10, ticks: [0, 2, 4, 6, 8, 10] };
    }
    const delta = Math.max(1, Math.round(dataMax * 0.2));
    const low = Math.max(0, dataMax - delta * 2);
    const high = dataMax + delta * 2;
    const step = (high - low) / (targetCount - 1);
    const ticks: number[] = [];
    for (let i = 0; i < targetCount; i++) {
      ticks.push(Math.round(low + i * step));
    }
    return { minY: low, maxY: high, ticks };
  }

  // Determine a nice range and step
  const range = dataMax - dataMin;
  // If dataMin is significantly above 0 (e.g. Volume values 900 to 1200),
  // starting slightly below dataMin provides much clearer visualization like the design
  const startAtZero = dataMin <= 0 || dataMin < range * 0.5;
  const rawMin = startAtZero ? 0 : Math.max(0, dataMin - range * 0.15);
  const rawMax = dataMax + range * 0.15;

  const rawRange = rawMax - rawMin;
  const rawStep = rawRange / (targetCount - 1);

  // Pick nice step: 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000...
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalizedStep = rawStep / magnitude;

  let niceStepFactor = 1;
  if (normalizedStep <= 1) niceStepFactor = 1;
  else if (normalizedStep <= 2) niceStepFactor = 2;
  else if (normalizedStep <= 5) niceStepFactor = 5;
  else niceStepFactor = 10;

  const step = niceStepFactor * magnitude;
  const minY = Math.floor(rawMin / step) * step;
  const maxY = Math.ceil(rawMax / step) * step;

  const ticks: number[] = [];
  for (let val = minY; val <= maxY + step * 0.1; val += step) {
    ticks.push(Math.round(val));
  }

  // Guard against excessive or single ticks
  if (ticks.length < 2) {
    ticks.push(minY + step);
  }

  return {
    minY: ticks[0],
    maxY: ticks[ticks.length - 1],
    ticks,
  };
};
