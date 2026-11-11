import {
  PromoOfferType,
  OfferIdentifiers,
  SUBSCRIPTION_IDS,
} from "../context/SubscriptionProvider";

export interface ResolvedCouponOffer {
  code: string;
  offerType: PromoOfferType;
  badge: string;
  headline: string;
  subline: string;
  benefits: string[];
  initialPriceLabel: string;
  buttonLabel: string;
  isFreeTrial: boolean;
  storeIdentifiers: OfferIdentifiers;
}

export interface CouponValidationResult {
  isValid: boolean;
  message?: string;
  offer?: ResolvedCouponOffer;
}

/**
 * Mock coupon validation service.
 * Simulates a backend API call (e.g. POST /api/v1/coupons/validate).
 * When backend is ready, replace the mock block with:
 *   const response = await api.post('/client-subscription/validate-coupon', { code });
 *   return response.data;
 */
export const validateCouponCode = async (
  code: string,
  regularPrice?: string | null
): Promise<CouponValidationResult> => {
  const cleanCode = code.trim().toUpperCase();

  if (!cleanCode) {
    return {
      isValid: false,
      message: "Please enter a promotional code.",
    };
  }

  // Simulate network latency (300ms)
  await new Promise((resolve) => setTimeout(resolve, 300));

  const standardPriceText = regularPrice ? `${regularPrice}/month` : "Standard price for month";

  // Offer 1: 1-Week Free Trial Package (premium_monthly_free_tirla_ios)
  const freeTrialCodes = [
    "FREEWEEK",
    "TRIAL7",
    "7DAYSFREE",
    "FGWEEKFREE",
    "FITGURUTRIAL",
    "WEEKFREE",
    "FGFREE",
    "FGTRIAL",
    "FREETRIAL",
    "7FREE",
    "FREE",
  ];

  if (freeTrialCodes.includes(cleanCode)) {
    return {
      isValid: true,
      offer: {
        code: cleanCode,
        offerType: "FREE_TRIAL_WEEK",
        badge: "7 DAYS FREE",
        headline: "7-Day Free Trial",
        subline: regularPrice
          ? `7 Days Free, then after ${standardPriceText}.`
          : "7 Days Free, then after Standard price.",
        benefits: [
          "7 Days Free, then after Standard price",
          `Renews automatically at standard price thereafter (${standardPriceText})`,
          "Full personalized workout & AI meal plans",
          "Cancel anytime before trial ends in App Store settings",
        ],
        initialPriceLabel: "Free",
        buttonLabel: "Start 7-Day Free Trial",
        isFreeTrial: true,
        storeIdentifiers: {
          iosProductId: SUBSCRIPTION_IDS.IOS_FREE_TRIAL_PRODUCT,
          iosDiscountId: "fg-trial-offer",
          androidOfferId: "fg-trial-offer",
        },
      },
    };
  }

  // Offer 2: Discount Fixed Price Introductory Offer Package (premium_monthly_tirla_ios)
  const promoDiscountCodes = [
    "PROMO499",
    "MONTHPROMO",
    "PROMO",
    "FG499",
    "FITGURU499",
    "DISCOUNT499",
    "INTRO499",
    "SPECIAL499",
    "PARTNER499",
    "PARTNER",
    "PARTNER999",
    "PARTNER-OFFER",
    "FITPARTNER",
    "FITGURU999",
    "FG999",
  ];

  if (promoDiscountCodes.includes(cleanCode)) {
    return {
      isValid: true,
      offer: {
        code: cleanCode,
        offerType: "PROMO_MONTH_499",
        badge: "SPECIAL PROMO",
        headline: "1st Month for $4.99",
        subline: regularPrice
          ? `Discount fixed price for 1st Month ($4.99), then after ${standardPriceText}.`
          : "Discount fixed price for 1st Month, then after Standard price for month.",
        benefits: [
          "Discount fixed price for 1st Month ($4.99)",
          regularPrice
            ? `Then after Standard price for month (${standardPriceText})`
            : "Then after Standard price for month",
          "Full personalized workout & AI meal plans",
          "Cancel anytime in App Store subscription settings",
        ],
        initialPriceLabel: "$4.99",
        buttonLabel: "Subscribe for $4.99 / 1st Month",
        isFreeTrial: false,
        storeIdentifiers: {
          iosProductId: SUBSCRIPTION_IDS.IOS_PROMO_PRODUCT,
          iosDiscountId: "partner_offer_999",
          androidOfferId: "promo-offer",
        },
      },
    };
  }

  return {
    isValid: false,
    message: "Invalid code. Please enter a valid promo or trial coupon code.",
  };
};

