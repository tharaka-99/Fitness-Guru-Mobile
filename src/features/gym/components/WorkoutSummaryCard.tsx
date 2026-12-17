import React from "react";
import { StyleSheet, View } from "react-native";
import {
  TrendingUp,
  TrendingDown,
  GitCompare,
  Layers,
  Repeat,
  Dumbbell,
  BarChart2,
} from "lucide-react-native";

import Box from "@components/atoms/Box";
import Text from "@components/atoms/Text";
import { theme } from "@utils/styles/theme";
import { LastWeekAnalytics, LogEntryDto } from "@utils/types/analyticsTypes";
import ExerciseProgressChartCard from "./ExerciseProgressChartCard";

interface Props {
  lastWeekAnalytics?: LastWeekAnalytics;
  logHistory?: LogEntryDto[];
  exerciseId?: string;
  isLoading?: boolean;
}

const WorkoutSummaryCard: React.FC<Props> = ({
  lastWeekAnalytics,
  logHistory = [],
  exerciseId,
  isLoading = false,
}) => {
  const renderColumn = (
    title: string,
    value: number,
    change: number | undefined | null,
    icon: React.ReactNode
  ) => {
    const isPositive = change != null && change > 0;
    const changeVal = change != null && !isNaN(change) ? change : 0;

    return (
      <Box flex={1} alignItems="center" justifyContent="center" py="xs">
        {/* Icon container */}
        <Box style={styles.iconSquare}>{icon}</Box>

        {/* Title */}
        <Text style={styles.columnTitle} numberOfLines={1}>
          {title}
        </Text>

        {/* Big Value */}
        <Text style={styles.columnValue}>{value}</Text>

        {/* Increment / Trend Badge */}
        <View
          style={[
            styles.trendBadge,
            isPositive ? styles.trendBadgePositive : styles.trendBadgeNeutral,
          ]}
        >
          {isPositive ? (
            <TrendingUp size={12} color={theme.colors.PrimaryGreen} />
          ) : (
            <TrendingDown size={12} color={theme.colors.PrimaryRed} />
          )}
          <Text
            style={[
              styles.trendBadgeText,
              isPositive ? styles.trendBadgeTextPositive : styles.trendBadgeTextNeutral,
            ]}
          >
            {changeVal}
          </Text>
        </View>
      </Box >
    );
  };

  return (
    <Box borderRadius="md" bg="backgroundSecondary" overflow="hidden">
      {/* TOP SECTION: Progress Over Time Line Chart */}
      <ExerciseProgressChartCard
        logHistory={logHistory}
        exerciseId={exerciseId}
        isLoading={isLoading}
      />

      {/* SUBTLE HORIZONTAL DIVIDER */}
      <View style={styles.horizontalDivider} />

      {/* BOTTOM SECTION: Compared to Last Workout (inside the SAME card) */}
      <Box p="md" pt="sm" pb="lg">
        {/* Section Header */}
        <Box
          flexDirection="row"
          justifyContent="flex-start"
          alignItems="center"
          gap="xs"
          mb="md"
        >
          <GitCompare color={theme.colors.PrimaryWhite} size={20} />
          <Text style={styles.sectionTitle}>
            COMPARED TO LAST WORKOUT
          </Text>
        </Box>

        {/* 4 Columns Row with Separating Vertical Line Dividers */}
        <Box
          flexDirection="row"
          alignItems="center"
          justifyContent="space-between"
        >
          {/* 1. Sets */}
          {renderColumn(
            "Sets",
            lastWeekAnalytics?.sets ?? 0,
            lastWeekAnalytics?.setsIncrement,
            <Layers size={20} color={theme.colors.PrimaryGreen} />
          )}

          {/* Vertical Divider 1 */}
          <View style={styles.verticalDivider} />

          {/* 2. Repetitions */}
          {renderColumn(
            "Repetitions",
            lastWeekAnalytics?.reps ?? 0,
            lastWeekAnalytics?.repsIncrement,
            <Repeat size={20} color={theme.colors.PrimaryGreen} />
          )}

          {/* Vertical Divider 2 */}
          <View style={styles.verticalDivider} />

          {/* 3. Volume (kg) */}
          {renderColumn(
            "Volume",
            lastWeekAnalytics?.weight != null ? Math.round(lastWeekAnalytics.weight) : 0,
            lastWeekAnalytics?.weightIncrement != null ? Math.round(lastWeekAnalytics.weightIncrement) : 0,
            <Dumbbell size={20} color={theme.colors.PrimaryGreen} />
          )}

          {/* Vertical Divider 3 */}
          <View style={styles.verticalDivider} />

          {/* 4. kg/rep */}
          {renderColumn(
            "kg/rep",
            lastWeekAnalytics?.kgPerRep != null ? Math.round(lastWeekAnalytics.kgPerRep) : 0,
            lastWeekAnalytics?.kgPerRepIncrement != null ? Math.round(lastWeekAnalytics.kgPerRepIncrement) : 0,
            <BarChart2 size={20} color={theme.colors.PrimaryGreen} />
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default WorkoutSummaryCard;

const styles = StyleSheet.create({
  horizontalDivider: {
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    marginHorizontal: 16,
  },
  sectionTitle: {
    fontSize: theme.textVariants.sm.fontSize,
    color: theme.colors.PrimaryWhite,
    letterSpacing: 0.5,
  },
  sectionTitleBold: {
    fontWeight: '800',
    color: theme.colors.PrimaryWhite,
  },
  iconSquare: {
    width: 35,
    height: 35,
    borderRadius: 12,
    backgroundColor: "rgba(160, 226, 32, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(160, 226, 32, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  columnTitle: {
    color: theme.colors.PrimaryWhite,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 8,
    textAlign: "center",
  },
  columnValue: {
    color: theme.colors.PrimaryWhite,
    fontSize: theme.textVariants.md.fontSize,
    marginTop: 2,
    textAlign: "center",
  },
  verticalDivider: {
    width: 1,
    height: 112,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    alignSelf: "center",
  },
  trendBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 14,
    marginTop: 8,
    minWidth: 44,
  },
  trendBadgePositive: {
    backgroundColor: "rgba(160, 226, 32, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(160, 226, 32, 0.3)",
  },
  trendBadgeNeutral: {
    backgroundColor: "#232527",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  trendBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 3,
  },
  trendBadgeTextPositive: {
    color: theme.colors.PrimaryGreen,
  },
  trendBadgeTextNeutral: {
    color: theme.colors.SecondaryGrey,
  },
});
