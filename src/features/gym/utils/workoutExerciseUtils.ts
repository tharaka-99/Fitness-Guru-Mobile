import { DefaultExercise, Exercises } from "@utils/types/types";
import { ActiveWorkoutSessionData } from "@utils/types/workoutSessionTypes";

type ExerciseWithDetails = Pick<
  Exercises | DefaultExercise,
  "sets" | "reps" | "rest" | "trainingIntensity" | "setTechnique"
>;

export interface ExerciseAdditionalInfoItem {
  title: string;
  value: string;
}

/** Formats a rest duration stored in seconds as decimal minutes (e.g. 90 -> "1.5 min"). */
export const formatRestTimeMinutes = (restSeconds?: number | null): string => {
  if (restSeconds == null) return "";
  const numericSeconds = Number(restSeconds);
  if (!Number.isFinite(numericSeconds) || numericSeconds < 0) return "";
  const minutes = Number((numericSeconds / 60).toFixed(2));
  return `${minutes} min`;
};

/** Formats the one-line exercise summary showing sets, reps, and rest in minutes. */
export const formatExerciseSummary = (
  sets?: number | null,
  reps?: number | null,
  restSeconds?: number | null
): string => {
  const restLabel = formatRestTimeMinutes(restSeconds);
  return `${sets} Sets | ${reps} Reps${restLabel ? ` | ${restLabel} Rest` : ""}`;
};

/** Builds the metric/attribute tile list for exercise detail cards and sheets. */
export const buildExerciseAdditionalInfo = (
  exercise?: Partial<ExerciseWithDetails> | null
): ExerciseAdditionalInfoItem[] => {
  if (!exercise) return [];

  const items: ExerciseAdditionalInfoItem[] = [
    {
      title: "Sets",
      value: exercise.sets != null ? String(exercise.sets) : "",
    },
    {
      title: "Reps",
      value: exercise.reps != null ? String(exercise.reps) : "",
    },
    {
      title: "Rest",
      value: formatRestTimeMinutes(exercise.rest),
    },
  ];

  if (exercise.trainingIntensity?.trim()) {
    items.push({
      title: "Intensity",
      value: exercise.trainingIntensity.trim(),
    });
  }

  if (exercise.setTechnique?.trim()) {
    items.push({
      title: "Technique",
      value: exercise.setTechnique.trim(),
    });
  }

  return items.filter((item) => Boolean(item.value));
};

/** Derives a stable identifier for the current active workout session. */
export const getActiveSessionKey = (
  activeSession?: Partial<ActiveWorkoutSessionData> | null,
  fallbackWorkoutId?: string,
  fallbackDay?: number
): string | null => {
  if (!activeSession) return null;
  if (activeSession._id) return String(activeSession._id);
  if (activeSession.id) return String(activeSession.id);
  const workoutId = activeSession.workoutId || fallbackWorkoutId || "";
  const day = activeSession.exerciseDay ?? fallbackDay ?? "";
  const createdAt = activeSession.createdAt || "";
  return `${workoutId}:${day}:${createdAt}`;
};

/** Checks whether an exercise appears as logged in a session's loggedExercises list. */
export const isExerciseInLoggedList = (
  loggedExercises?: ActiveWorkoutSessionData["loggedExercises"],
  exerciseId?: string,
  itemId?: string
): boolean => {
  if (!Array.isArray(loggedExercises) || (!exerciseId && !itemId)) {
    return false;
  }

  return loggedExercises.some((entry: any) => {
    if (typeof entry === "string") {
      return (
        (Boolean(exerciseId) && entry === exerciseId) ||
        (Boolean(itemId) && entry === itemId)
      );
    }
    if (!entry || typeof entry !== "object") {
      return false;
    }
    if ("isLogged" in entry && !entry.isLogged) {
      return false;
    }
    const id = entry.exerciseId || entry._id;
    return Boolean(
      id &&
      ((Boolean(exerciseId) && id === exerciseId) ||
        (Boolean(itemId) && id === itemId))
    );
  });
};
