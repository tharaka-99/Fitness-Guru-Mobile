import React from 'react';
import { ActivityIndicator, ScrollView, TouchableOpacity } from 'react-native';
import Box from '@components/atoms/Box';
import Text from '@components/atoms/Text';
import { constants, theme } from '@utils/styles/theme';
import {
  CheckCircle2,
  MoonStar,
  CircleDashed,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react-native';
import { WeeklyCalendarDay } from '@utils/types/analyticsTypes';
import { getLocalDateString } from '@utils/services/workoutSessionService';

interface Props {
  dates: WeeklyCalendarDay[];
  weekLabel?: string;
  isCurrentWeek?: boolean;
  canGoPrev?: boolean;
  isLoading?: boolean;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
}

const MIN_DAY_WIDTH = 45;
const GAP = 5;

const CalendarSection: React.FC<Props> = ({
  dates,
  weekLabel,
  isCurrentWeek = true,
  canGoPrev = true,
  isLoading = false,
  onPrevWeek,
  onNextWeek,
}) => {
  const todayStr = getLocalDateString();
  const showWeekSelector = Boolean(onPrevWeek || onNextWeek);
  const [loadingDirection, setLoadingDirection] = React.useState<'prev' | 'next' | null>(null);

  React.useEffect(() => {
    if (!isLoading) {
      setLoadingDirection(null);
    }
  }, [isLoading]);

  const handlePrevPress = () => {
    setLoadingDirection('prev');
    onPrevWeek?.();
  };

  const handleNextPress = () => {
    setLoadingDirection('next');
    onNextWeek?.();
  };

  const isPrevLoading = isLoading && loadingDirection === 'prev';
  const isNextLoading = isLoading && loadingDirection === 'next';

  return (
    <Box pt="md" pb="md">
      {showWeekSelector && (
        <Box
          px="md"
          mb="sm"
          flexDirection="row"
          alignItems="center"
          justifyContent="space-between"
        >
          <Text
            fontSize={isCurrentWeek ? 20 : 16}
            fontWeight={'700'}
            color={isCurrentWeek ? 'PrimaryGreen' : 'textSecondary'}
          >
            {isCurrentWeek ? 'This Week' : 'Previous Week'}
          </Text>

          <Box flexDirection="row" alignItems="center" gap="sm">
            {!!weekLabel && (
              <Text variant="sm" color="textPrimary" mr="xs">
                {weekLabel}
              </Text>
            )}

            <TouchableOpacity
              onPress={handlePrevPress}
              disabled={!canGoPrev || !onPrevWeek}
              activeOpacity={constants.activeOpacity}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Previous week"
              style={{
                width: 34,
                height: 34,
                borderRadius: theme.borderRadii.sm,
                backgroundColor: theme.colors.backgroundSecondary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: canGoPrev ? 1 : 0.45,
              }}
            >
              {isPrevLoading ? (
                <ActivityIndicator size="small" color={theme.colors.PrimaryGreen} />
              ) : (
                <ChevronLeft
                  size={20}
                  color={
                    canGoPrev
                      ? theme.colors.PrimaryWhite
                      : theme.colors.textSecondary
                  }
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleNextPress}
              disabled={isCurrentWeek || !onNextWeek}
              activeOpacity={constants.activeOpacity}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Next week"
              style={{
                width: 34,
                height: 34,
                borderRadius: theme.borderRadii.sm,
                backgroundColor: theme.colors.backgroundSecondary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: isCurrentWeek ? 0.45 : 1,
              }}
            >
              {isNextLoading ? (
                <ActivityIndicator size="small" color={theme.colors.PrimaryGreen} />
              ) : (
                <ChevronRight
                  size={20}
                  color={
                    isCurrentWeek
                      ? theme.colors.textSecondary
                      : theme.colors.PrimaryWhite
                  }
                />
              )}
            </TouchableOpacity>
          </Box>
        </Box>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1, // fill the screen when there's extra space
          minWidth: '100%',
          paddingHorizontal: theme.spacing.md,
        }}
      >
        {dates.map((day, index) => {
          const parts = day.date ? day.date.split('-').map(Number) : [];
          const dateObj =
            parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(day.date);
          const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
            .format(dateObj)
            .toUpperCase();
          const dateNum = dateObj.getDate();
          const isToday = day.date === todayStr;

          const isCompleted = day.status === 'completed' || day.completed === true;
          const isRest = !isCompleted && (day.status === 'rest' || day.restDay === true);
          const isMissed = !isCompleted && !isRest && day.status === 'missed';

          return (
            <Box
              key={day.date || index}
              alignItems="center"
              p="xs"
              borderRadius="sm"
              borderWidth={isToday ? 1 : 0}
              borderColor={isToday ? 'PrimaryGreen' : 'SecondaryGrey'}
              backgroundColor="backgroundSecondary"
              style={{
                flex: 1,
                minWidth: MIN_DAY_WIDTH,
                marginRight: index === dates.length - 1 ? 0 : GAP,
              }}
            >
              <Text variant="xs" color="textSecondary">{dayName}</Text>
              <Text variant="md" style={{ fontWeight: 'bold' }} mt="xs" mb="xs">{dateNum}</Text>
              {isCompleted && (
                <CheckCircle2 size={20} color={theme.colors.PrimaryBlack} fill={theme.colors.PrimaryGreen} />
              )}
              {isRest && (
                <MoonStar size={20} color={theme.colors.textSecondary} fill={theme.colors.textSecondary} />
              )}
              {isMissed && (
                <CircleDashed size={20} color={theme.colors.PrimaryBlack} />
              )}
              {!isCompleted && !isRest && !isMissed && (
                <CircleDashed size={20} color={theme.colors.borderSecondary} />
              )}
            </Box>
          );
        })}
      </ScrollView>
    </Box>
  );
};

export default CalendarSection;