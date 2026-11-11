import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Linking, Platform } from "react-native";
import Purchases, {
  CustomerInfo,
  PurchasesOfferings,
  PurchasesPackage,
  PurchasesStoreProduct,
  PurchasesStoreProductDiscount,
  PurchasesPromotionalOffer,
  SubscriptionOption,
  LOG_LEVEL,
  INTRO_ELIGIBILITY_STATUS,
} from "react-native-purchases";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import env from "@utils/env";
import { authActions } from "@features/auth/context/slice";

export const SUBSCRIPTION_IDS = {
  REVENUE_CAT_MONTHLY_PACKAGE: "$rc_monthly",
  PREMIUM_ENTITLEMENT: "Premium access",
  IOS_STANDARD_PRODUCT: "premium_monthly_ios",
  IOS_PROMO_PRODUCT: "premium_monthly_tirla_ios",
  IOS_FREE_TRIAL_PRODUCT: "premium_monthly_free_tirla_ios",
  IOS_TRIAL_PRODUCT: "premium_monthly_ios",
  PREMIUM_PLAN_NAME: "Premium",
  PARTNER_PROMOTION_OFFER_ANDROID: "promo-offer",
  TRIAL_OFFER_ANDROID: "fg-trial-offer",
} as const;

export type KnownPromoOfferType =
  | "PARTNER_999"
  | "FREE_WEEK"
  | "PROMO_MONTH_499"
  | "FREE_TRIAL_WEEK";
export type PromoOfferType = KnownPromoOfferType | (string & {});

export interface OfferIdentifiers {
  androidOfferId?: string;
  iosDiscountId?: string;
  iosProductId?: string;
  packageId?: string;
}

export const STORE_OFFERS: Record<string, OfferIdentifiers> = {
  PARTNER_999: {
    androidOfferId: "promo-offer",
    iosDiscountId: "partner_offer_999",
    iosProductId: "premium_monthly_tirla_ios",
  },
  PROMO_MONTH_499: {
    androidOfferId: "promo-offer",
    iosDiscountId: "partner_offer_999",
    iosProductId: "premium_monthly_tirla_ios",
  },
  FREE_WEEK: {
    androidOfferId: "fg-trial-offer",
    iosDiscountId: "fg-trial-offer",
    iosProductId: "premium_monthly_free_tirla_ios",
  },
  FREE_TRIAL_WEEK: {
    androidOfferId: "fg-trial-offer",
    iosDiscountId: "fg-trial-offer",
    iosProductId: "premium_monthly_free_tirla_ios",
  },
};

export interface TrialEligibility {
  status: INTRO_ELIGIBILITY_STATUS;
  isLoading: boolean;
}

export interface MonthlyPackageOffer {
  price: string | null;
  hasTrial: boolean;
}

interface SubscriptionContextType {
  customerInfo: CustomerInfo | null;
  offerings: PurchasesOfferings | null;
  isSubscribed: boolean;
  isLoading: boolean;
  isPurchasing: boolean;
  isRestoring: boolean;
  trialEligibility: TrialEligibility;
  purchasePackage: (pack: PurchasesPackage) => Promise<void>;
  purchasePartnerPromotion: () => Promise<CustomerInfo>;
  purchaseOffer: (
    offerType: PromoOfferType,
    storeIdentifiers?: OfferIdentifiers
  ) => Promise<CustomerInfo>;
  restorePurchases: () => Promise<CustomerInfo | null>;
  refreshCustomerInfo: () => Promise<CustomerInfo | null>;
  presentCodeRedemption: (promoCode?: string) => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(
  undefined
);

export const findRevenueCatPackage = (
  offerings: PurchasesOfferings | null | undefined,
  planId: string = SUBSCRIPTION_IDS.PREMIUM_PLAN_NAME
): PurchasesPackage | undefined => {
  const identifier =
    planId === SUBSCRIPTION_IDS.PREMIUM_PLAN_NAME
      ? SUBSCRIPTION_IDS.REVENUE_CAT_MONTHLY_PACKAGE
      : "";
  return offerings?.current?.availablePackages.find(
    (pkg) => pkg.identifier === identifier
  );
};

export const isSubscriptionActive = (info: CustomerInfo): boolean =>
  info.entitlements.active[SUBSCRIPTION_IDS.PREMIUM_ENTITLEMENT] !==
  undefined || info.activeSubscriptions.length > 0;

export const resolveMonthlyPackageOffer = (
  monthlyPackage: PurchasesPackage | undefined,
  trialEligibility: TrialEligibility
): MonthlyPackageOffer => {
  if (!monthlyPackage) {
    return { price: null, hasTrial: false };
  }

  const price = monthlyPackage.product.priceString ?? null;
  const introPrice = monthlyPackage.product.introPrice;
  const introTrial = introPrice && introPrice.price === 0 ? introPrice : null;

  const isEligible =
    trialEligibility.status ===
    INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE ||
    trialEligibility.status ===
    INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_UNKNOWN;

  const hasAndroidTrial =
    Platform.OS === "android" &&
    (!!monthlyPackage.product.defaultOption?.freePhase ||
      introPrice?.price === 0);

  const hasiOSTrial = Platform.OS === "ios" && isEligible && !!introTrial;

  return {
    price,
    hasTrial: hasAndroidTrial || hasiOSTrial,
  };
};

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state["feature/auth"].user);

  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [offerings, setOfferings] = useState<PurchasesOfferings | null>(null);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [trialEligibility, setTrialEligibility] = useState<TrialEligibility>({
    status: INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_UNKNOWN,
    isLoading: true,
  });

  const updateSubscriptionStatus = useCallback(
    (info: CustomerInfo) => {
      const active = isSubscriptionActive(info);
      setIsSubscribed(active);
      dispatch(authActions.setSubscription({ status: active }));
    },
    [dispatch]
  );

  const refreshTrialEligibility = useCallback(async () => {
    try {
      setTrialEligibility((prev) => ({ ...prev, isLoading: true }));

      const result = await Purchases.checkTrialOrIntroductoryPriceEligibility([
        SUBSCRIPTION_IDS.IOS_TRIAL_PRODUCT,
      ]);

      const status =
        result[SUBSCRIPTION_IDS.IOS_TRIAL_PRODUCT]?.status ??
        INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_UNKNOWN;

      setTrialEligibility({ status, isLoading: false });
    } catch (error) {
      console.error("Error checking trial eligibility:", error);
      setTrialEligibility({
        status: INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_UNKNOWN,
        isLoading: false,
      });
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initializePurchases = async () => {
      try {
        Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN);

        const apiKey =
          Platform.OS === "ios"
            ? env.EXPO_PUBLIC_RC_IOS
            : env.EXPO_PUBLIC_RC_ANDROID;

        if (!apiKey) return;

        Purchases.configure({
          apiKey,
          appUserID: user?._id || undefined,
        });

        const [info, offers] = await Promise.all([
          Purchases.getCustomerInfo(),
          Purchases.getOfferings(),
        ]);

        if (!isMounted) return;

        setCustomerInfo(info);
        updateSubscriptionStatus(info);
        setOfferings(offers);

        if (Platform.OS === "ios") {
          await refreshTrialEligibility();
        } else {
          setTrialEligibility({
            status: INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_UNKNOWN,
            isLoading: false,
          });
        }
      } catch (error) {
        console.error("Error initializing RevenueCat:", error);
        if (isMounted) {
          setTrialEligibility((prev) => ({ ...prev, isLoading: false }));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initializePurchases();

    return () => {
      isMounted = false;
    };
  }, [user?._id, updateSubscriptionStatus, refreshTrialEligibility]);

  useEffect(() => {
    const customerInfoUpdateListener = (info: CustomerInfo) => {
      setCustomerInfo(info);
      updateSubscriptionStatus(info);
      if (Platform.OS === "ios") {
        refreshTrialEligibility();
      }
    };

    Purchases.addCustomerInfoUpdateListener(customerInfoUpdateListener);

    return () => {
      void Purchases.removeCustomerInfoUpdateListener(
        customerInfoUpdateListener
      );
    };
  }, [updateSubscriptionStatus, refreshTrialEligibility]);

  const purchasePackage = useCallback(
    async (pack: PurchasesPackage) => {
      setIsPurchasing(true);
      try {
        if (Platform.OS === "android" && pack.product.subscriptionOptions?.length) {
          // Select the standard base plan option without a free trial or promo phase
          const baseOption = pack.product.subscriptionOptions.find(
            (opt: SubscriptionOption) =>
              !opt.freePhase &&
              !opt.pricingPhases?.some((phase) => phase.price.amountMicros === 0) &&
              !opt.id.toLowerCase().includes("trial") &&
              !opt.id.toLowerCase().includes("promo")
          );

          if (baseOption) {
            const result = await Purchases.purchaseSubscriptionOption(baseOption);
            setCustomerInfo(result.customerInfo);
            updateSubscriptionStatus(result.customerInfo);
            return;
          }
        }
        const result = await Purchases.purchasePackage(pack);
        setCustomerInfo(result.customerInfo);
        updateSubscriptionStatus(result.customerInfo);
      } catch (error: unknown) {
        const purchaseError = error as { userCancelled?: boolean };
        if (purchaseError?.userCancelled) {
          console.error("[Subscription] ❌ Error purchasing package:", error);
        }
        throw error;
      } finally {
        setIsPurchasing(false);
      }
    },
    [updateSubscriptionStatus]
  );

  const purchaseOffer = useCallback(
    async (
      offerType: PromoOfferType,
      storeIdentifiers?: OfferIdentifiers
    ): Promise<CustomerInfo> => {
      setIsPurchasing(true);
      try {
        const monthlyPackage = offerings?.current?.availablePackages.find(
          (pkg) => pkg.identifier === SUBSCRIPTION_IDS.REVENUE_CAT_MONTHLY_PACKAGE
        );

        const androidTargetOfferId =
          storeIdentifiers?.androidOfferId ||
          STORE_OFFERS[offerType]?.androidOfferId ||
          SUBSCRIPTION_IDS.PARTNER_PROMOTION_OFFER_ANDROID;

        const iosTargetDiscountId =
          storeIdentifiers?.iosDiscountId ||
          STORE_OFFERS[offerType]?.iosDiscountId;

        const iosTargetProductId =
          storeIdentifiers?.iosProductId ||
          STORE_OFFERS[offerType]?.iosProductId;

        if (Platform.OS === "android") {
          const matchesOption = (opt: SubscriptionOption): boolean => {
            if (androidTargetOfferId) {
              return (
                opt.id === androidTargetOfferId ||
                opt.id.endsWith(`:${androidTargetOfferId}`) ||
                opt.id.includes(androidTargetOfferId) ||
                opt.tags?.includes(androidTargetOfferId)
              );
            }
            return false;
          };

          // 1. Try to find subscription option matching criteria in the monthly package
          let targetOption: SubscriptionOption | null | undefined =
            monthlyPackage?.product.subscriptionOptions?.find(matchesOption);

          // 2. If it's FREE_WEEK, also check if there is an option with a free trial phase ($0)
          if (!targetOption && offerType === "FREE_WEEK") {
            targetOption = monthlyPackage?.product.subscriptionOptions?.find(
              (opt: SubscriptionOption) =>
                !!opt.freePhase ||
                opt.pricingPhases?.some((p) => p.price.amountMicros === 0) ||
                opt.id.toLowerCase().includes("trial") ||
                opt.id.toLowerCase().includes("free")
            );
          }

          // 3. Check across all available packages in the current offering
          if (!targetOption) {
            for (const pkg of offerings?.current?.availablePackages || []) {
              const opt = pkg.product.subscriptionOptions?.find(
                (o: SubscriptionOption) =>
                  matchesOption(o) ||
                  (offerType === "FREE_WEEK" &&
                    (!!o.freePhase ||
                      o.pricingPhases?.some((p) => p.price.amountMicros === 0)))
              );
              if (opt) {
                targetOption = opt;
                break;
              }
            }
          }

          if (targetOption) {
            const result = await Purchases.purchaseSubscriptionOption(targetOption);
            setCustomerInfo(result.customerInfo);
            updateSubscriptionStatus(result.customerInfo);
            return result.customerInfo;
          }

          // 5. If FREE_WEEK and default option has a free phase
          if (
            offerType === "FREE_WEEK" &&
            (monthlyPackage?.product.defaultOption?.freePhase ||
              monthlyPackage?.product.defaultOption?.pricingPhases?.some(
                (p) => p.price.amountMicros === 0
              ))
          ) {
            const result = await Purchases.purchaseSubscriptionOption(
              monthlyPackage.product.defaultOption
            );
            setCustomerInfo(result.customerInfo);
            updateSubscriptionStatus(result.customerInfo);
            return result.customerInfo;
          }

          console.error("[Subscription] ❌ Offer not found:", {
            targetOfferId: androidTargetOfferId,
            allAvailableOptions: monthlyPackage?.product.subscriptionOptions?.map((o) => o.id),
          });

          throw new Error(
            `Offer "${androidTargetOfferId}" not found in Google Play. Please verify the Offer ID in Google Play Console.`
          );
        } else {
          // 1. If a specific iOS product ID is targeted (e.g. premium_monthly_free_tirla_ios or premium_monthly_tirla_ios)
          if (iosTargetProductId) {
            let matchedPackage: PurchasesPackage | undefined =
              offerings?.current?.availablePackages.find(
                (pkg) =>
                  pkg.product.identifier === iosTargetProductId ||
                  pkg.identifier === storeIdentifiers?.packageId
              );

            if (!matchedPackage && offerings?.all) {
              for (const offering of Object.values(offerings.all)) {
                matchedPackage = offering.availablePackages.find(
                  (pkg) => pkg.product.identifier === iosTargetProductId
                );
                if (matchedPackage) break;
              }
            }

            if (matchedPackage) {
              const result = await Purchases.purchasePackage(matchedPackage);
              setCustomerInfo(result.customerInfo);
              updateSubscriptionStatus(result.customerInfo);
              return result.customerInfo;
            }

            // If not found in offerings as a package, fetch StoreKit product directly
            try {
              const products = await Purchases.getProducts([iosTargetProductId]);
              if (products && products.length > 0) {
                const storeProduct = products[0];
                const result = await Purchases.purchaseStoreProduct(storeProduct);
                setCustomerInfo(result.customerInfo);
                updateSubscriptionStatus(result.customerInfo);
                return result.customerInfo;
              }
            } catch (fetchErr) {
              console.warn(
                `[Subscription] Could not fetch store product ${iosTargetProductId}:`,
                fetchErr
              );
            }
          }

          if (monthlyPackage && iosTargetDiscountId) {
            const discount: PurchasesStoreProductDiscount | undefined =
              monthlyPackage.product.discounts?.find(
                (d) => d.identifier === iosTargetDiscountId || d.identifier === "fg_rc_trial" || d.identifier === "fg-trial-offer"
              );

            if (discount) {
              const promotionalOffer: PurchasesPromotionalOffer | undefined =
                await Purchases.getPromotionalOffer(monthlyPackage.product, discount);

              if (promotionalOffer) {
                const result = await Purchases.purchaseDiscountedProduct(
                  monthlyPackage.product,
                  promotionalOffer
                );
                setCustomerInfo(result.customerInfo);
                updateSubscriptionStatus(result.customerInfo);
                return result.customerInfo;
              }
            }
          }

          // Fallback to standard store product purchase
          if (monthlyPackage) {
            const result = await Purchases.purchaseStoreProduct(monthlyPackage.product);
            setCustomerInfo(result.customerInfo);
            updateSubscriptionStatus(result.customerInfo);
            return result.customerInfo;
          }

          throw new Error("No subscription product available on App Store.");
        }
      } catch (error: unknown) {
        const purchaseError = error as { userCancelled?: boolean };
        if (purchaseError?.userCancelled) {

          console.error("[Subscription] ❌ Error purchasing promotional offer:", error);
        }
        throw error;
      } finally {
        setIsPurchasing(false);
      }
    },
    [offerings, updateSubscriptionStatus]
  );

  const purchasePartnerPromotion = useCallback(async (): Promise<CustomerInfo> => {
    return purchaseOffer("PARTNER_999");
  }, [purchaseOffer]);

  const restorePurchases = useCallback(async () => {
    setIsRestoring(true);
    try {
      const info = await Purchases.restorePurchases();
      setCustomerInfo(info);
      updateSubscriptionStatus(info);
      if (Platform.OS === "ios") {
        await refreshTrialEligibility();
      }
      return info;
    } catch (error) {
      console.error("Error restoring purchases:", error);
      throw error;
    } finally {
      setIsRestoring(false);
    }
  }, [updateSubscriptionStatus, refreshTrialEligibility]);

  const refreshCustomerInfo = useCallback(async () => {
    try {
      const info = await Purchases.getCustomerInfo();
      setCustomerInfo(info);
      updateSubscriptionStatus(info);
      return info;
    } catch (error) {
      console.error("Error refreshing customer info:", error);
      throw error;
    }
  }, [updateSubscriptionStatus]);

  const presentCodeRedemption = useCallback(async (promoCode?: string) => {
    try {
      if (Platform.OS === "ios") {
        await Purchases.presentCodeRedemptionSheet();
        const updatedInfo = await Purchases.getCustomerInfo();
        setCustomerInfo(updatedInfo);
        updateSubscriptionStatus(updatedInfo);
      } else if (Platform.OS === "android") {
        const cleanCode = promoCode?.trim();
        const url = cleanCode
          ? `https://play.google.com/redeem?code=${encodeURIComponent(cleanCode)}`
          : "https://play.google.com/redeem";
        await Linking.openURL(url);
      }
    } catch (error) {
      console.error("Error presenting code redemption:", error);
      throw error;
    }
  }, [updateSubscriptionStatus]);

  const value = useMemo(
    () => ({
      customerInfo,
      offerings,
      isSubscribed,
      isLoading,
      isPurchasing,
      isRestoring,
      trialEligibility,
      purchasePackage,
      purchasePartnerPromotion,
      purchaseOffer,
      restorePurchases,
      refreshCustomerInfo,
      presentCodeRedemption,
    }),
    [
      customerInfo,
      offerings,
      isSubscribed,
      isLoading,
      isPurchasing,
      isRestoring,
      trialEligibility,
      purchasePackage,
      purchasePartnerPromotion,
      purchaseOffer,
      restorePurchases,
      refreshCustomerInfo,
      presentCodeRedemption,
    ]
  );

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error(
      "useSubscription must be used within a SubscriptionProvider"
    );
  }
  return context;
};
