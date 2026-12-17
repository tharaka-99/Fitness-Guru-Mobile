import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getWeeklyOverview, WeeklyOverviewData } from '@utils/services/analyticsService';

export const useWeeklyOverview = (workout?: any, startDate?: string) => {
  return useQuery<WeeklyOverviewData>({
    queryKey: ['weeklyOverview', workout?._id ?? 'default', startDate ?? 'current'],
    queryFn: () => getWeeklyOverview(workout, startDate),
    placeholderData: keepPreviousData,
  });
};
