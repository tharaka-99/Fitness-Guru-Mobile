import React, { useEffect, useRef, useState } from "react";
import { View, Image, TouchableOpacity, ScrollView } from "react-native";
import { store } from "@/store";
import PageWrapper from "@components/app/PageWrapper";
import { MyTabNavigatorScreenProps } from "@navigation/types";
import { useQuery } from "@tanstack/react-query";
import { getFitnessGuruRequest } from "@utils/services/trainersService";
import { getClientWorkoutsForTrainerView } from "@utils/services/workoutService";
import { getMealPlan } from "@utils/services/mealPlanService";
import { gymActions } from "@features/gym/context/slice";
import { WorkoutType } from "@utils/types/types";
import { MealPlanType } from "@utils/types/mealPlanTypes";
import Box from "@components/atoms/Box";
import Text from "@components/atoms/Text";
import FullScreenLoader from "@components/atoms/FullScreenLoader";
import greetingTime from "greeting-time";
import { capitalizeString } from "@utils/helpers";
import PageHeader from "@components/app/header/PageHeader";
import Toast from "react-native-toast-message";
import { getClientProfileInfo } from "@utils/services/authServices";
import { useFocusEffect } from "@react-navigation/native";
import useSubscription from "@features/subscription/hooks/useSubscription";
import { useSelector } from "react-redux";
import { useBottomTabPadding } from "@/hooks/useBottomTabPadding";

// NEW SECTIONS
import CalendarSection from "../components/fitness-guru/CalendarSection";
import WeeklyGoalSection from "../components/fitness-guru/WeeklyGoalSection";
import MonthlySchedulesSection from "../components/fitness-guru/MonthlySchedulesSection";
import DailyHabitsSection from "../components/fitness-guru/DailyHabitsSection";
import PersonalisedPlanCard from "../components/fitness-guru/PersonalisedPlanCard";

// NEW HOOKS
import { useWeeklyOverview } from "../hooks/useWeeklyOverview";
import { useDailyHabits } from "../hooks/useDailyHabits";
import { getWeekMondayDateString } from "@utils/services/workoutSessionService";

const MAX_PREVIOUS_WEEKS = 4;

const shiftDateString = (dateStr: string, days: number): string => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
};

const formatWeekRangeLabel = (startDateStr: string, endDateStr: string): string => {
  const start = new Date(`${startDateStr}T00:00:00Z`);
  const end = new Date(`${endDateStr}T00:00:00Z`);
  const monthFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  });

  const startDay = String(start.getUTCDate()).padStart(2, "0");
  const endDay = String(end.getUTCDate()).padStart(2, "0");
  const startMonth = monthFmt.format(start);
  const endMonth = monthFmt.format(end);
  const startYear = start.getUTCFullYear();
  const endYear = end.getUTCFullYear();

  if (startYear === endYear && startMonth === endMonth) {
    return `${startDay} - ${endDay} ${endMonth} ${endYear}`;
  }
  if (startYear === endYear) {
    return `${startDay} ${startMonth} - ${endDay} ${endMonth} ${endYear}`;
  }
  return `${startDay} ${startMonth} ${startYear} - ${endDay} ${endMonth} ${endYear}`;
};

const QUOTES = [
  "Stronger Than Yesterday 🔥",
  "Progress Over Perfection 💪",
  "Built By Discipline ⚡",
  "Every Rep Counts 🔥",
  "Your Only Competition Is You 💪",
  "Earn Your Progress 🏆",
  "Keep Showing Up 🔥",
  "One Day Stronger 💪",
  "Push Beyond Limits ⚡",
  "Consistency Builds Champions 🏆",
  "Make Every Day Count 🔥",
  "Small Steps. Big Results. 💪",
  "Trust The Process ⚡",
  "No Limits. Just Progress. 🔥",
  "Become Your Strongest Self 💪",
  "Discipline Creates Results 🎯",
  "Better Every Single Day 🔥",
  "Your Journey. Your Strength. 💪",
  "Progress Starts With You ⚡",
  "Keep Going. Keep Growing. 🚀",
  "Greatness Takes Consistency 🔥",
  "Show Up. Get Stronger. 💪",
  "Make Yourself Proud ⚡",
  "Chase Progress, Not Perfection 🎯",
  "Your Effort Defines You 🔥",
  "Stronger With Every Rep 💪",
  "Keep The Momentum Going 🚀",
  "Hard Work Pays Off 🏆",
  "One Rep At A Time 💪",
  "Every Workout Matters 🔥",
  "Sweat Today. Shine Tomorrow. ⚡",
  "Push Hard. Stay Humble. 💪",
  "Strength Starts Within 🔥",
  "Turn Effort Into Results 🎯",
  "Believe. Achieve. Repeat. 🚀",
  "Stay Hungry. Stay Strong. 💪",
  "Your Goals Are Waiting 🔥",
  "Rise. Train. Conquer. ⚡",
  "Make Today Your Day 💪",
  "No Excuses. Just Action. 🔥",
  "Build Strength. Build Confidence. 🏆",
  "You’re Getting Better Daily 💪",
  "Strong Habits. Strong Results. ⚡",
  "Commit To Your Goals 🎯",
  "Train With Purpose 🔥",
  "Never Settle For Average 💪",
  "The Grind Builds Greatness ⚡",
  "Own Your Fitness Journey 🚀",
  "Today’s Effort. Tomorrow’s Strength. 🔥",
  "Keep Moving Forward 💪",
];

const FitnessGuruScreen: React.FC<MyTabNavigatorScreenProps<"FitnessGuru">> = ({
  navigation,
}) => {
  const bottomPadding = useBottomTabPadding();
  const { user } = useSelector((state: any) => state["feature/auth"]);
  const greetingMessage: string = greetingTime(new Date());
  const isMountedRef = useRef(true);
  const { isSubscribed } = useSubscription();

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // EXISTING DATA FETCHING
  const {
    isLoading: isFitnessGuruRequestLoading,
    data: fitnessGuruRequest,
    refetch: fitnessGuruRequestRefetch,
  } = useQuery({
    queryKey: ["fitnessGuruRequest"],
    queryFn: getFitnessGuruRequest,
  });

  const {
    isLoading: isProfileLoading,
    data: profile,
    refetch: profileRefetch,
  } = useQuery({
    queryKey: ["profile"],
    queryFn: getClientProfileInfo,
  });

  const {
    isLoading: isWorkoutLoading,
    data: workout,
    refetch: workoutRefetch,
  } = useQuery({
    queryKey: ["trainerWorkouts"],
    queryFn: getClientWorkoutsForTrainerView,
  });

  const {
    isLoading: isMealLoading,
    data: meal,
    refetch: mealRefetch,
  } = useQuery({
    queryKey: ["trainerMeals"],
    queryFn: getMealPlan,
  });

  const filteredWorkout = React.useMemo(() => {
    return workout?.filter((w) => w.type === "FitnessGuruCreated" || w.type === "TrainerCreated");
  }, [workout]);

  const targetWorkout = filteredWorkout?.[0] || workout?.[0];

  // QUOTE: new random quote every time the screen is opened/focused
  const [quote, setQuote] = useState("");
  const lastQuoteRef = useRef("");

  useFocusEffect(
    React.useCallback(() => {
      let next = lastQuoteRef.current;
      while (next === lastQuoteRef.current && QUOTES.length > 1) {
        next = QUOTES[Math.floor(Math.random() * QUOTES.length)];
      }
      lastQuoteRef.current = next;
      setQuote(next);
    }, [])
  );

  // NEW DATA FETCHING (Server-authoritative weekly sessions & targets)
  const [weekOffset, setWeekOffset] = useState(0);
  const selectedWeekStart = React.useMemo(() => {
    if (weekOffset === 0) return undefined;
    return shiftDateString(getWeekMondayDateString(), weekOffset * 7);
  }, [weekOffset]);

  const {
    data: weeklyOverview,
    isLoading: isWeeklyOverviewLoading,
    isFetching: isWeeklyOverviewFetching,
    refetch: weeklyOverviewRefetch,
  } = useWeeklyOverview(targetWorkout, selectedWeekStart);
  const calendarData = weeklyOverview?.calendar;
  const progressData = weeklyOverview?.progress;

  const weekLabel = React.useMemo(() => {
    const start = calendarData?.[0]?.date ?? selectedWeekStart ?? getWeekMondayDateString();
    const end = calendarData?.[calendarData.length - 1]?.date ?? shiftDateString(start, 6);
    return formatWeekRangeLabel(start, end);
  }, [calendarData, selectedWeekStart]);
  const {
    data: habitsData,
    logHabit,
    isLogging,
    isLoading: isHabitsLoading,
    refetch: habitsRefetch,
  } = useDailyHabits();

  const filteredMeal = React.useMemo(() => {
    return meal?.filter((m) => m.type === "FitnessGuruCreated" || m.type === "TrainerCreated");
  }, [meal]);

  React.useEffect(() => {
    if (workout) {
      store.dispatch(gymActions.setWorkouts(workout));
    }
  }, [workout]);

  useFocusEffect(
    React.useCallback(() => {
      const fetchData = async () => {
        try {
          await Promise.all([
            fitnessGuruRequestRefetch(),
            profileRefetch(),
            workoutRefetch(),
            mealRefetch(),
            habitsRefetch(),
            weeklyOverviewRefetch(),
          ]);
        } catch (error) {
          console.error("Error fetching profile info:", error);
          Toast.show({
            type: "error",
            text1: "Error",
            text2: "Error fetching profile info.",
          });
        }
      };
      fetchData();
    }, [
      profileRefetch,
      workoutRefetch,
      mealRefetch,
      fitnessGuruRequestRefetch,
      habitsRefetch,
      weeklyOverviewRefetch,
    ])
  );

  if (
    isFitnessGuruRequestLoading ||
    isWorkoutLoading ||
    isMealLoading ||
    isProfileLoading ||
    isWeeklyOverviewLoading ||
    isHabitsLoading
  ) {
    return <FullScreenLoader />;
  }

  const isLoading =
    !user ||
    user.subscription === undefined ||
    fitnessGuruRequest === undefined ||
    profile === undefined;

  if (isLoading) {
    return <FullScreenLoader />;
  }

  const isPending = fitnessGuruRequest?.status === "Pending";
  const hasActivePlans =
    (filteredWorkout?.length ?? 0) > 0 || (filteredMeal?.length ?? 0) > 0;
  console.log("hasActivePlans", hasActivePlans);
  return (
    <PageWrapper noPadding>
      <Box px={"md"}>
        <PageHeader title="Home" />
      </Box>

      <ScrollView
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: bottomPadding,
        }}
      >
        <Box
          px={"md"}
          flexDirection="row"
          alignItems="center"
          justifyContent="space-between"
        >
          <Box flexDirection="row" alignItems="center" flex={1}>
            {/* Dual overlapping avatar badge */}
            <Box flexDirection="row" alignItems="center">
              {user?.profileImageFileUrl ? (
                <Image
                  source={{ uri: profile.profileImageFileUrl }}
                  style={{ width: 60, height: 60, borderRadius: 30 }}
                />
              ) : (
                <Box
                  width={60}
                  height={60}
                  borderRadius="full"
                  backgroundColor="SecondaryGrey"
                  alignItems="center"
                  justifyContent="center"
                >
                  <Text variant="lgBold" color="PrimaryWhite">
                    {(capitalizeString(profile?.firstName?.[0] ?? "") || "") +
                      (capitalizeString(profile?.lastName?.[0] ?? "") || "")}
                  </Text>
                </Box>
              )}
              <Box
                style={{ marginLeft: -10 }}
                width={60}
                height={60}
                borderRadius="full"
                backgroundColor="PrimaryGreen"
                alignItems="center"
                justifyContent="center"
              >
                {profile?.gym?.logoFileUrl?.trim() ? (
                  <Image
                    source={{ uri: profile.gym.logoFileUrl.trim() }}
                    style={{ width: 60, height: 60, borderRadius: 30 }}
                    resizeMode="cover"
                  />
                ) : (
                  <Image
                    source={require("assets/images/green_logo_icon.png")}
                    style={{ width: 35, height: 35 }}
                    resizeMode="contain"
                  />
                )}
              </Box>
            </Box>
            <Box ml="md" flex={1}>
              <Text variant="lgBold" color="PrimaryWhite" numberOfLines={1}>
                Welcome Back,{" "}
                {capitalizeString(profile?.firstName || user?.name || "User")}
              </Text>
              {!!quote && (
                <Text
                  mt="xs"
                  variant="sm"
                  color="textSecondary"
                  numberOfLines={2}
                >
                  {quote}
                </Text>
              )}
            </Box>
          </Box>
        </Box>

        {/* If no active plans, show the Personalised Plan onboarding stepper */}
        {!hasActivePlans && (
          <Box flex={1} pt="md">
            <PersonalisedPlanCard
              stage={isPending ? "pending" : "requesting"}
              onCompleteProfile={() =>
                navigation.push("TrainerApplication", {
                  trainerId: "fitness-guru",
                  packageId: "456",
                })
              }
            />
          </Box>
        )}

        {/* NEW UI SECTIONS (ACTIVE PLAN DASHBOARD) */}
        {hasActivePlans && calendarData && (
          <CalendarSection
            dates={calendarData}
            weekLabel={weekLabel}
            isCurrentWeek={weekOffset === 0}
            canGoPrev={weekOffset > -MAX_PREVIOUS_WEEKS}
            isLoading={isWeeklyOverviewFetching}
            onPrevWeek={() =>
              setWeekOffset((prev) => Math.max(-MAX_PREVIOUS_WEEKS, prev - 1))
            }
            onNextWeek={() => setWeekOffset((prev) => Math.min(0, prev + 1))}
          />
        )}

        {hasActivePlans && (progressData || filteredMeal) && (
          <WeeklyGoalSection
            progress={progressData}
            mealPlan={
              filteredMeal?.[0] ||
              meal?.find((m) => m.type === "FitnessGuruCreated" || m.type === "TrainerCreated") ||
              meal?.[0] ||
              null
            }
            onViewWorkout={() => {
              store.dispatch(
                gymActions.setSelectedWorkout({
                  WorkoutType:
                    (filteredWorkout?.[0]?.type as WorkoutType) ??
                    WorkoutType.FitnessGuruCreated,
                  createdBy:
                    filteredWorkout?.[0]?.createdBy ??
                    fitnessGuruRequest?.trainerId,
                })
              );
              navigation.navigate("WorkoutRoutine");
            }}
            onViewMealPlan={() => {
              store.dispatch(
                gymActions.setSelectedMealPlanType(
                  filteredMeal?.[0]?.type ?? MealPlanType.FitnessGuruCreated
                )
              );
              navigation.navigate("MealPlan");
            }}
          />
        )}

        {hasActivePlans && (
          <MonthlySchedulesSection
            hasWorkout={(filteredWorkout?.length ?? 0) > 0}
            hasMealPlan={(filteredMeal?.length ?? 0) > 0}
            onWorkoutPress={() => {
              store.dispatch(
                gymActions.setSelectedWorkout({
                  WorkoutType:
                    (filteredWorkout?.[0]?.type as WorkoutType) ??
                    WorkoutType.FitnessGuruCreated,
                  createdBy:
                    filteredWorkout?.[0]?.createdBy ??
                    fitnessGuruRequest?.trainerId,
                })
              );
              navigation.navigate("WorkoutRoutine");
            }}
            onMealPress={() => {
              store.dispatch(
                gymActions.setSelectedMealPlanType(
                  filteredMeal?.[0]?.type ?? MealPlanType.FitnessGuruCreated
                )
              );
              navigation.navigate("MealPlan");
            }}
          />
        )}

        {hasActivePlans && habitsData && (
          <DailyHabitsSection
            habits={habitsData}
            onLogHabit={logHabit}
            isLoading={isLogging}
          />
        )}
      </ScrollView>
    </PageWrapper>
  );
};

export default FitnessGuruScreen;
