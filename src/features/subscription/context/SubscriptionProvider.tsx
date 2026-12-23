import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, AppStateStatus, Linking, Platform } from "react-native";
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

export const getActiveEntitlementExpiration = (
  info: CustomerInfo | null | undefined
): number | null => {
  if (!info) return null;

  const premiumEntitlement =
    info.entitlements.active[SUBSCRIPTION_IDS.PREMIUM_ENTITLEMENT];
  if (premiumEntitlement?.expirationDateMillis) {
    return premiumEntitlement.expirationDateMillis;
  }
  if (premiumEntitlement?.expirationDate) {
    const parsed = new Date(premiumEntitlement.expirationDate).getTime();
    if (!isNaN(parsed)) return parsed;
  }

  let earliestActiveMillis: number | null = null;
  for (const key of Object.keys(info.entitlements.active || {})) {
    const ent = info.entitlements.active[key];
    const millis =
      ent?.expirationDateMillis ??
      (ent?.expirationDate ? new Date(ent.expirationDate).getTime() : null);
    if (millis && !isNaN(millis)) {
      if (earliestActiveMillis === null || millis < earliestActiveMillis) {
        earliestActiveMillis = millis;
      }
    }
  }
  if (earliestActiveMillis !== null) {
    return earliestActiveMillis;
  }

  if (info.activeSubscriptions && info.activeSubscriptions.length > 0) {
    let earliestSubMillis: number | null = null;
    for (const subId of info.activeSubscriptions) {
      const expStr = info.allExpirationDates?.[subId];
      if (expStr) {
        const millis = new Date(expStr).getTime();
        if (!isNaN(millis)) {
          if (earliestSubMillis === null || millis < earliestSubMillis) {
            earliestSubMillis = millis;
          }
        }
      }
    }
    if (earliestSubMillis !== null) {
      return earliestSubMillis;
    }
  }

  if (info.latestExpirationDate) {
    const parsed = new Date(info.latestExpirationDate).getTime();
    if (!isNaN(parsed)) return parsed;
  }

  return null;
};

export const isSubscriptionActive = (
  info: CustomerInfo | null | undefined
): boolean => {
  if (!info) return false;

  const premiumEntitlement =
    info.entitlements.active[SUBSCRIPTION_IDS.PREMIUM_ENTITLEMENT];

  if (premiumEntitlement) {
    const expMillis =
      premiumEntitlement.expirationDateMillis ??
      (premiumEntitlement.expirationDate
        ? new Date(premiumEntitlement.expirationDate).getTime()
        : null);

    if (expMillis && !isNaN(expMillis) && Date.now() >= expMillis) {
      return false;
    }
    return true;
  }

  for (const key of Object.keys(info.entitlements.active || {})) {
    const ent = info.entitlements.active[key];
    if (ent) {
      const expMillis =
        ent.expirationDateMillis ??
        (ent.expirationDate ? new Date(ent.expirationDate).getTime() : null);
      if (!expMillis || isNaN(expMillis) || Date.now() < expMillis) {
        return true;
      }
    }
  }

  if (info.activeSubscriptions && info.activeSubscriptions.length > 0) {
    const hasUnexpired = info.activeSubscriptions.some((productId) => {
      const expStr = info.allExpirationDates?.[productId];
      if (!expStr) return true;
      const expMillis = new Date(expStr).getTime();
      return isNaN(expMillis) || expMillis > Date.now();
    });
    return hasUnexpired;
  }

  return false;
};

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

  const expirationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartbeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scheduleExpirationCheckRef = useRef<(info: CustomerInfo) => void>(() => { });

  const clearTimers = useCallback(() => {
    if (expirationTimerRef.current) {
      clearTimeout(expirationTimerRef.current);
      expirationTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const updateSubscriptionStatus = useCallback(
    (info: CustomerInfo) => {
      const active = isSubscriptionActive(info);
      setIsSubscribed(active);
      dispatch(authActions.setSubscription({ status: active }));
      scheduleExpirationCheckRef.current(info);
    },
    [dispatch]
  );

  const syncCustomerInfoFromServer = useCallback(
    async (invalidateCache = false): Promise<CustomerInfo | null> => {
      try {
        if (invalidateCache) {
          try {
            await Purchases.invalidateCustomerInfoCache();
          } catch (cacheErr) {
            console.warn(
              "[Subscription] Warning invalidating customer info cache:",
              cacheErr
            );
          }
        }
        const updatedInfo = await Purchases.getCustomerInfo();
        setCustomerInfo(updatedInfo);
        updateSubscriptionStatus(updatedInfo);
        return updatedInfo;
      } catch (err) {
        console.error(
          "[Subscription] Error syncing customer info from server:",
          err
        );
        return null;
      }
    },
    [updateSubscriptionStatus]
  );

  const scheduleExpirationCheck = useCallback(
    (info: CustomerInfo) => {
      clearTimers();

      const isActive = isSubscriptionActive(info);
      if (!isActive) {
        return;
      }

      const expMillis = getActiveEntitlementExpiration(info);
      if (!expMillis) {
        return;
      }
      console.log("[Subscription] Expiration time:", expMillis);
      const now = Date.now();
      const delayMs = expMillis - now;

      if (delayMs <= 0) {
        setIsSubscribed(false);
        dispatch(authActions.setSubscription({ status: false }));
        void syncCustomerInfoFromServer(true);
        return;
      }

      // Cap delay to 24.8 days (maximum 32-bit signed int for setTimeout in Node/JS engines)
      const MAX_TIMEOUT_MS = 2147483647;
      const timerDelay = Math.min(delayMs, MAX_TIMEOUT_MS);

      expirationTimerRef.current = setTimeout(async () => {
        console.log(
          "[Subscription] Expiration timer fired. Synchronizing subscription state..."
        );

        // 1. Immediate optimistic local update so UI flips right away
        setIsSubscribed(false);
        dispatch(authActions.setSubscription({ status: false }));

        // 2. Invalidate cache and fetch fresh authoritative state from RevenueCat
        const freshInfo = await syncCustomerInfoFromServer(true);

        // 3. Retry guard: in sandbox or store grace periods, receipt processing may lag 3-5 seconds.
        // If freshInfo still evaluates as active right at boundary, schedule a single retry in 5s.
        if (freshInfo && isSubscriptionActive(freshInfo)) {
          retryTimerRef.current = setTimeout(async () => {
            console.log(
              "[Subscription] Retrying expiration sync after grace window..."
            );
            await syncCustomerInfoFromServer(true);
          }, 5000);
        }
      }, timerDelay);
    },
    [clearTimers, dispatch, syncCustomerInfoFromServer]
  );

  useEffect(() => {
    scheduleExpirationCheckRef.current = scheduleExpirationCheck;
  }, [scheduleExpirationCheck]);

  // Dynamic heartbeat: When subscribed, run periodic sanity check (every 30s)
  // to guard against timer throttling while screen was locked or JS suspended.
  useEffect(() => {
    if (!isSubscribed) {
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
        heartbeatIntervalRef.current = null;
      }
      return;
    }

    // heartbeatIntervalRef.current = setInterval(() => {
    //   if (customerInfo) {
    //     const stillActive = isSubscriptionActive(customerInfo);
    //     if (!stillActive) {
    //       console.log(
    //         "[Subscription] Heartbeat detected expiration. Syncing state..."
    //       );
    //       setIsSubscribed(false);
    //       dispatch(authActions.setSubscription({ status: false }));
    //       void syncCustomerInfoFromServer(true);
    //     }
    //   }
    // }, 30000);

    return () => {
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
        heartbeatIntervalRef.current = null;
      }
    };
  }, [isSubscribed, customerInfo, dispatch, syncCustomerInfoFromServer]);

  // Clean up all timers on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
        heartbeatIntervalRef.current = null;
      }
    };
  }, [clearTimers]);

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

        // Configure the SDK only ONCE per native process. Re-calling configure()
        // (e.g. when user._id changes or this effect re-runs) creates a new
        // native BillingWrapper and detaches the old one, which causes:
        // "Error connecting to billing client to display in-app messages:
        //  BillingWrapper is not attached to a listener".
        // User changes are handled with logIn/logOut instead.
        const alreadyConfigured = await Purchases.isConfigured();
        const targetUserId = user?._id || null;

        if (!alreadyConfigured) {
          Purchases.configure({
            apiKey,
            appUserID: targetUserId ?? undefined,
          });
        } else if (targetUserId) {
          const currentUserId = await Purchases.getAppUserID();
          if (currentUserId !== targetUserId) {
            await Purchases.logIn(targetUserId);
          }
        } else if (!(await Purchases.isAnonymous())) {
          await Purchases.logOut();
        }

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

  // Sync subscription status whenever app comes back to foreground (e.g. after canceling in Store Settings)
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (nextAppState === "active") {
        try {
          await syncCustomerInfoFromServer(true);
          if (Platform.OS === "ios") {
            refreshTrialEligibility();
          }
        } catch (error) {
          console.warn(
            "[Subscription] Error syncing customer info on app resume:",
            error
          );
        }
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [syncCustomerInfoFromServer, refreshTrialEligibility]);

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
            let storeProduct: PurchasesStoreProduct | null = null;
            try {
              const products = await Purchases.getProducts([iosTargetProductId]);
              if (products && products.length > 0) {
                storeProduct = products[0];
              }
            } catch (fetchErr) {
              console.warn(
                `[Subscription] Could not fetch store product ${iosTargetProductId}:`,
                fetchErr
              );
            }

            if (storeProduct) {
              const result = await Purchases.purchaseStoreProduct(storeProduct);
              setCustomerInfo(result.customerInfo);
              updateSubscriptionStatus(result.customerInfo);
              return result.customerInfo;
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

          throw new Error("The requested promotional offer is currently unavailable on the App Store.");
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
      const info = await syncCustomerInfoFromServer(true);
      return info;
    } catch (error) {
      console.error("Error refreshing customer info:", error);
      throw error;
    }
  }, [syncCustomerInfoFromServer]);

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
