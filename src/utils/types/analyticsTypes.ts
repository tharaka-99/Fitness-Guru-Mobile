import { Unit } from './types';

export interface LogSetDto {
  setNo: number;
  unit: Unit;
  totalWeight: number;
  totalReps: number;
}

export interface CreateLogSetDto {
  workoutId: string;
  exerciseId: string;
  exerciseDay: number;
  timezoneOffsetMinutes?: number;
  logSets: LogSetDto[];
}

export interface LogEntryDto {
  logDate: string;
  logSets: LogSetDto[];
}

export interface LogResponseDto {
  data: LogEntryDto[];
}

export interface SessionComparisonMetric {
  current?: number | null;
  previous?: number | null;
  difference?: number | null;
}

export interface LastWeekAnalytics {
  sets: number;
  setsIncrement?: number | null;
  reps: number;
  repsIncrement?: number | null;
  weight: number;
  weightIncrement?: number | null;
  kgPerRep: number;
  kgPerRepIncrement?: number | null;
  has_previous_session?: boolean;
  current_session?: {
    date?: string;
  } | null;
  previous_session?: {
    date?: string;
  } | null;
  comparison?: {
    sets?: SessionComparisonMetric;
    repetitions?: SessionComparisonMetric;
    volume?: SessionComparisonMetric;
    kg_per_rep?: SessionComparisonMetric;
  };
}

export interface ExerciseSessionPoint {
  workoutSessionId?: string;
  exerciseId?: string;
  completedAt: string;
  dateLabel: string;
  fullDateLabel: string;
  setCount: number;
  totalReps: number;
  volumeKg: number;
  maxWeightKg: number;
  sets: LogSetDto[];
}

export type ProgressMetricTab = 'volume' | 'weight' | 'reps';
export type ProgressRangeOption = 5 | 10 | 20 | 'all';

export interface WeeklyCalendarDay {
  date: string;
  status: 'completed' | 'rest' | 'missed' | 'none';
  completed?: boolean;
  restDay?: boolean;
  exerciseDay?: number | null;
  workoutId?: string | null;
  sessions?: any[];
}

export interface WeeklyProgressData {
  sets: { current: number; target: number };
  days: { current: number; target: number };
  exercises: { current: number; target: number };
}
