import React from 'react';

import Box from '@components/atoms/Box';
import WorkoutSummaryCard from './WorkoutSummaryCard';
import WorkoutSummaryTable from './WorkoutSummeryTable';
import { LastWeekAnalytics, LogEntryDto } from '@utils/types/analyticsTypes';

interface Props {
  logHistoryByWorkoutDayExercise: LogEntryDto[];
  lastWeekAnalytics: LastWeekAnalytics;
  exerciseId?: string;
  isLoading?: boolean;
}

const AnalyticsDashboard: React.FC<Props> = ({
  logHistoryByWorkoutDayExercise,
  lastWeekAnalytics,
  exerciseId,
  isLoading,
}) => {
  return (
    <Box gap="md">
      <WorkoutSummaryCard
        lastWeekAnalytics={lastWeekAnalytics}
        logHistory={logHistoryByWorkoutDayExercise}
        exerciseId={exerciseId}
        isLoading={isLoading}
      />
      <WorkoutSummaryTable tableData={logHistoryByWorkoutDayExercise} />
    </Box>
  );
};

export default AnalyticsDashboard;
