import { MyStackNavigatorScreenProps } from "@navigation/types";
import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Dimensions,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { useSelector, useDispatch } from "react-redux";
import Toast from "react-native-toast-message";
import { ArrowLeft } from "lucide-react-native";

import PageWrapper from "@components/app/PageWrapper";
import PricingPackageCard from "../components/PricingPackageCard";
import { theme } from "@utils/styles/theme";
import useSubscription from "@features/subscription/hooks/useSubscription";
import { SUBSCRIPTION_IDS } from "@features/subscription/context/SubscriptionProvider";
import { ResolvedCouponOffer } from "@features/subscription/services/couponService";
import Text from "@components/atoms/Text";
import { useQueryClient } from "@tanstack/react-query";

import { authActions } from "@features/auth/context/slice";
import { gymActions } from "@features/gym/context/slice";
import { RootState, store } from "@/store";

import { setClientProfileInfo } from "@utils/services/authServices";
import { createMealPlan } from "@utils/services/mealPlanService";
import { getClientPackages } from "@utils/services/packageService";
import { createWorkout } from "@utils/services/workoutService";
import { MealItemDto } from "@utils/types/mealPlanTypes";
import { SubscriptionPlans } from "@utils/types/subscriptionTypes";
import {
  DEFAULT_SET_TECHNIQUE,
  DEFAULT_TRAINING_INTENSITY,
  ExerciseDay,
  Exercises,
  Workout,
  WorkoutType,
} from "@utils/types/types";
import { hasPremiumAccess } from "@utils/helpers";
import FullScreenLoader from "@components/atoms/FullScreenLoader";

const { height: screenHeight } = Dimensions.get("window");

// ============================================================================
// CUSTOM HOOKS
// ============================================================================

/**
 * Hook for fetching subscription packages
 */
const usePackageService = () => {
  const [packages, setPackages] = useState<SubscriptionPlans>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchPackages = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const data = await getClientPackages();
        setPackages(data);
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error("Failed to fetch packages");
        setError(error);
        console.error("Error fetching packages:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPackages();
  }, []);

  return { packages, isLoading, error };
};

/**
 * Helper to check if a profile object contains actual, valid user data
 */
const isValidProfileData = (profile: any): boolean => {
  return Boolean(
    profile &&
    typeof profile === "object" &&
    profile.personalInfo?.age > 0 &&
    profile.personalInfo?.height > 0 &&
    profile.personalInfo?.weight > 0 &&
    profile.fitnessInfo?.goal &&
    profile.fitnessInfo?.activityLevel
  );
};

/**
 * Hook for handling profile and workout setup
 */
const useProfileSetup = () => {
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();

  const setupProfile = useCallback(
    async (profile: any, gymData: any, user: any) => {
      try {
        setIsLoading(true);

        const hasWorkoutData =
          gymData?.days?.exerciseDays &&
          gymData.days.exerciseDays.length > 0 &&
          gymData.days.exerciseDays.some(
            (exerciseDay: ExerciseDay) =>
              exerciseDay.exercises && exerciseDay.exercises.length > 0
          );

        const hasMealData =
          gymData?.mealDetails &&
          Object.keys(gymData.mealDetails).length > 0 &&
          ((gymData.mealDetails?.breakfast?.length || 0) > 0 ||
            (gymData.mealDetails?.lunch?.length || 0) > 0 ||
            (gymData.mealDetails?.snack?.length || 0) > 0 ||
            (gymData.mealDetails?.dinner?.length || 0) > 0);

        // Only create workout and meal plan if user has subscription AND actual data to persist
        if (user?.subscription?.status) {
          if (hasWorkoutData) {
            const transformedDays: Workout = {
              type: WorkoutType.SelfCreated,
              exerciseDays:
                gymData.days?.exerciseDays?.map((exerciseDay: ExerciseDay) => ({
                  day: exerciseDay.day,
                  exercises:
                    exerciseDay.exercises?.map((exercise: Exercises) => ({
                      order: exercise.order,
                      exercise: {
                        _id: exercise.exercise?._id,
                        name: exercise.exercise?.name,
                      },
                      sets: exercise.sets,
                      reps: exercise.reps,
                      rest: exercise.rest,
                      trainingIntensity:
                        exercise.trainingIntensity ||
                        DEFAULT_TRAINING_INTENSITY,
                      setTechnique:
                        exercise.setTechnique || DEFAULT_SET_TECHNIQUE,
                    })) || [],
                })) || [],
            };

            try {
              await createWorkout(transformedDays);
              queryClient.invalidateQueries({ queryKey: ["workout"] });
              queryClient.invalidateQueries({ queryKey: ["currentWorkout"] });
            } catch (workoutError) {
              console.warn("⚠️ Workout creation skipped or failed:", workoutError);
            }
          }

          if (hasMealData) {
            // Remove calPerUnit from meal items
            const omitCalPerUnit = (mealArray: MealItemDto[]) =>
              mealArray?.map(({ calPerUnit, ...rest }) => rest) || [];

            const mealDetailsWithoutCalPerUnit = {
              ...gymData.mealDetails,
              breakfast: omitCalPerUnit(gymData.mealDetails?.breakfast || []),
              lunch: omitCalPerUnit(gymData.mealDetails?.lunch || []),
              snack: omitCalPerUnit(gymData.mealDetails?.snack || []),
              dinner: omitCalPerUnit(gymData.mealDetails?.dinner || []),
            };

            try {
              await createMealPlan(mealDetailsWithoutCalPerUnit);
              queryClient.invalidateQueries({ queryKey: ["mealPlan"] });
              queryClient.invalidateQueries({ queryKey: ["currentMealPlan"] });
            } catch (mealError) {
              console.warn("⚠️ Meal plan creation skipped or failed:", mealError);
            }
          }
        }

        // Set profile info if valid profile object was passed
        if (isValidProfileData(profile)) {
          try {
            await setClientProfileInfo(profile);
            queryClient.invalidateQueries({ queryKey: ["profile"] });
          } catch (profileError) {
            console.warn("⚠️ Profile setup failed:", profileError);
          }
        }

        return { success: true };
      } catch (error) {
        console.error("Error during profile setup:", error);
        return { success: false, error };
      } finally {
        setIsLoading(false);
      }
    },
    [queryClient]
  );

  return { setupProfile, isLoading };
};

/**
 * Shared post-purchase and entitlement handler
 */
const handlePostPurchaseSuccess = async (options: any) => {
  // Handle injured user
  if (options.user?.isInjured) {
    options.dispatch(authActions.setIsInjured(true));
    options.navigation.navigate("Tab", { screen: "FitnessGuru" });
    return;
  }

  // Handle default workout
  if (
    options.gymData?.selectedWorkout?.WorkoutType === WorkoutType.Default
  ) {
    if (isValidProfileData(options.profile)) {
      try {
        await setClientProfileInfo(options.profile);
      } catch (err) {
        console.error("Error setting profile for default workout:", err);
      }
    }
    options.navigation.navigate("Tab", { screen: "FitnessGuru" });
    return;
  }

  // Handle trainer pending application
  if (options.pendingApplication) {
    Toast.show({
      type: "success",
      text1: "Success",
      text2:
        "Trainer subscription activated successfully, waiting for approval!",
    });
    setTimeout(() => {
      options.dispatch(authActions.setSubscription({ status: true }));
    }, 1000);
    options.navigation.navigate("Tab", { screen: "FitnessGuru" });
    return;
  }

  // Check if user has complete workout/meal data to save from onboarding
  const hasWorkoutData =
    options.gymData?.days?.exerciseDays &&
    options.gymData.days.exerciseDays.length > 0 &&
    options.gymData.days.exerciseDays.some(
      (day: any) => day.exercises && day.exercises.length > 0
    );

  const hasMealData =
    options.gymData?.mealDetails &&
    Object.keys(options.gymData.mealDetails).length > 0 &&
    ((options.gymData.mealDetails?.breakfast?.length || 0) > 0 ||
      (options.gymData.mealDetails?.lunch?.length || 0) > 0 ||
      (options.gymData.mealDetails?.snack?.length || 0) > 0 ||
      (options.gymData.mealDetails?.dinner?.length || 0) > 0);

  const hasProfileData = isValidProfileData(options.profile);

  const currentUser = (store.getState() as any)["feature/auth"].user;

  if (hasWorkoutData || hasMealData || hasProfileData) {
    try {
      await options.setupProfile(
        options.profile,
        options.gymData,
        currentUser
      );

      if (hasWorkoutData) {
        options.dispatch(gymActions.resetWorkouts());
      }
      if (hasMealData) {
        options.dispatch(gymActions.resetMeals());
      }
    } catch (setupError) {
      console.warn("Non-fatal setup warning:", setupError);
    }
  }

  Toast.show({
    type: "success",
    text1: "Success",
    text2: "Subscription activated successfully!",
  });
  options.navigation.navigate("Tab", { screen: "FitnessGuru" });
};

/**
 * Hook for handling purchase and post-purchase actions
 */
const usePurchaseHandler = (options: any) => {
  const [isLoading, setIsLoading] = useState(false);

  const executePurchase = useCallback(
    async (packageId: string) => {
      try {
        // Validate offerings
        if (!options.offerings?.current?.availablePackages.length) {
          console.warn("[PricingScreen] ⚠️ No available packages in current offering");
          Toast.show({
            type: "error",
            text1: "Error",
            text2: "No subscription packages available.",
          });
          return;
        }

        // Map package ID to RevenueCat identifier
        const packageIdentifier =
          packageId === SUBSCRIPTION_IDS.PREMIUM_PLAN_NAME
            ? SUBSCRIPTION_IDS.REVENUE_CAT_MONTHLY_PACKAGE
            : "";

        // Find selected package
        const selectedPackage =
          options.offerings.current.availablePackages.find(
            (pkg: any) => pkg.identifier === packageIdentifier
          );

        if (!selectedPackage) {
          console.warn("[PricingScreen] ⚠️ Selected package not found for identifier:", packageIdentifier);
          Toast.show({
            type: "error",
            text1: "Error",
            text2: "Selected package not found.",
          });
          return;
        }

        setIsLoading(true);
        // Execute purchase
        await options.purchasePackage(selectedPackage);
        await handlePostPurchaseSuccess(options);
      } catch (error: any) {
        if (!error?.userCancelled) {
          console.error("[PricingScreen] ❌ Error during purchase:", error);
          Toast.show({
            type: "error",
            text1: "Error",
            text2: "Failed to complete purchase. Please try again.",
          });
        }
      } finally {
        setIsLoading(false);
      }
    },
    [options]
  );

  const executePartnerPromotion = useCallback(
    async () => {
      try {
        setIsLoading(true);

        // Execute partner promotion purchase
        await options.purchasePartnerPromotion();

        await handlePostPurchaseSuccess(options);
      } catch (error: any) {
        if (!error?.userCancelled) {
          console.error("[PricingScreen] ❌ Error during partner promotion purchase:", error);
          Toast.show({
            type: "error",
            text1: "Promotion Error",
            text2:
              error?.message ||
              "Failed to activate partner promotion. Please try again.",
          });
        }
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [options]
  );

  const executeOffer = useCallback(
    async (offer: ResolvedCouponOffer) => {

      try {
        setIsLoading(true);

        if (options.purchaseOffer) {
          await options.purchaseOffer(offer.offerType, offer.storeIdentifiers);
        } else {
          await options.purchasePartnerPromotion();
        }

        await handlePostPurchaseSuccess(options);
      } catch (error: any) {
        if (!error?.userCancelled) {
          console.error("[PricingScreen] ❌ Error during offer purchase:", error);
          Toast.show({
            type: "error",
            text1: "Promotion Error",
            text2:
              error?.message ||
              "Failed to activate promotional offer. Please try again.",
          });
        }
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [options]
  );

  return { executePurchase, executePartnerPromotion, executeOffer, isLoading };
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const PricingPackagesScreen: React.FC<
  MyStackNavigatorScreenProps<"PricingPackages">
> = ({ navigation }) => {
  const dispatch = useDispatch();

  // Redux selectors
  const pendingApplication = useSelector(
    (state: RootState) => state["feature/trainer"].pendingApplication
  );

  const { profile } = store.getState()["feature/overview"];

  const { user } = useSelector((state: RootState) => state["feature/auth"]);
  const gymData = useSelector((state: RootState) => state["feature/gym"]);

  // Custom hooks
  const {
    offerings,
    purchasePackage,
    purchaseOffer,
    purchasePartnerPromotion,
    isSubscribed,
    refreshCustomerInfo,
  } = useSubscription();
  const {
    packages,
    isLoading: isPackagesLoading,
    error: packagesError,
  } = usePackageService();
  const { setupProfile } = useProfileSetup();

  const {
    executePurchase,
    executePartnerPromotion,
    executeOffer,
    isLoading: isPurchaseLoading,
  } = usePurchaseHandler({
    offerings,
    purchasePackage,
    purchasePartnerPromotion,
    purchaseOffer,
    user,
    profile,
    gymData,
    pendingApplication,
    navigation,
    dispatch,
    setupProfile,
  });

  // Local state
  const [currentPackage, setCurrentPackage] = useState<string>("Premium");

  // Sync subscription status with Redux bidirectionally
  useEffect(() => {
  if (isSubscribed !== Boolean(user?.subscription?.status)) {
    dispatch(authActions.setSubscription({ status: isSubscribed }));
  }
}, [isSubscribed, user?.subscription?.status, dispatch]);

// Refresh customer info when PricingPackagesScreen mounts to ensure latest real-time status
useEffect(() => {
  refreshCustomerInfo().catch((err) => {
    console.warn("[PricingScreen] Error refreshing customer info:", err);
  });
}, [refreshCustomerInfo]);

// Handlers
const handleChangePackage = useCallback((id: string) => {
  setCurrentPackage(id);
}, []);

const handleActionPress = useCallback(
  async (id: string) => {
    await executePurchase(id);
  },
  [executePurchase]
);

const handleOfferRedeem = useCallback(
  async (offer: ResolvedCouponOffer) => {
    await executeOffer(offer);
  },
  [executeOffer]
);

const handlePartnerPromoRedeem = useCallback(async () => {
  await executePartnerPromotion();
}, [executePartnerPromotion]);

const handleBackPress = useCallback(() => {
  navigation.goBack();
}, [navigation]);

// Computed values
const isLoading = isPurchaseLoading || isPackagesLoading;

// Error state
if (packagesError) {
  return (
    <View style={styles.errorContainer}>
      <Text color="PrimaryRed" variant="md" fontWeight="bold" mb="md">
        Failed to load packages
      </Text>
      <TouchableOpacity style={styles.retryButton} onPress={handleBackPress}>
        <Text color="PrimaryWhite" fontWeight="bold">
          Go Back
        </Text>
      </TouchableOpacity>
    </View>
  );
}

return (
  <View style={styles.container}>
    {/* Back Button */}
    <TouchableOpacity
      style={styles.backButton}
      onPress={handleBackPress}
      activeOpacity={0.7}
      disabled={isLoading}
    >
      <ArrowLeft size={30} color={theme.colors.PrimaryGreen} />
    </TouchableOpacity>

    {/* Hero Image Section */}
    <View style={styles.imageContainer}>
      <Image
        source={require("../../../../assets/images/pricing-img2.jpg")}
        style={styles.image}
        resizeMode="cover"
      />
    </View>

    {/* Pricing Cards Section */}
    <View style={styles.cardContainer}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!isLoading}
        overScrollMode="never"
      >
        {isLoading && !packages.length ? (
          <View style={styles.loadingContainer}>
            <Image
              source={require('assets/Fitness_Guru_Loading.gif')}
              style={{
                width: 35,
                height: 35,
              }}
              resizeMode="contain"
            />
          </View>
        ) : (
          <PricingPackageCard
            packages={packages}
            offerings={offerings ?? undefined}
            onActionPress={handleActionPress}
            onChangePackage={handleChangePackage}
            onRedeemPartnerPromo={handlePartnerPromoRedeem}
            onRedeemOffer={handleOfferRedeem}
          />
        )}
      </ScrollView>
    </View>
  </View>
);
};

export default PricingPackagesScreen;

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.backgroundPrimary,
  },
  backButton: {
    position: "absolute",
    top: Platform.OS === "ios" ? 20 : 10,
    left: 10,
    zIndex: 10,
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 20,
    padding: 5,
  },
  imageContainer: {
    flex: 1,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  cardContainer: {
    flex: 3,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  retryButton: {
    paddingHorizontal: 30,
    paddingVertical: 12,
    backgroundColor: theme.colors.PrimaryGreen,
    borderRadius: 8,
  },
});
