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
    "K7M2P9X4R8T1W6Q3N5YB",
    "F9D4H2L7S8A3J6K1P5ZX",
    "R3V8N1C6B9M2Q7W4E5TY",
    "X6P1L9K3J7H2G8F4D5SA",
    "T2Y7U4I9O1P6A3S8D5FG",
    "B8N3M6Q1W9E4R7T2Y5UI",
    "Z4X9C2V7B1N6M3L8K5JH",
    "Q5W1E8R3T9Y2U7I4O6PA",
    "H2J7K4L9Z1X6C3V8B5NM",
    "P6O3I8U1Y7T4R9E2W5QA",
    "M8Q2Z7P4L9X1C6V3B5NR",
    "A4T9K2W7H1D6F8J3S5PL",
    "N6R1Y8B3Q9V4X2M7C5KL",
    "W3F7P1Z8T4J9L2H6D5QA",
    "C9K4M7R2X6B1N8V3Y5TP",
    "L5V2Q9H4S7W1E6J3K8XZ",
    "D7X3N9P1F6T4B8R2M5QY",
    "Y1H8C4L7Z2K9W5P3V6NR",
    "S6B9J2Q5M8X1T7D4F3KL",
    "V4P7E1N9R3C6Y2H8W5QZ",
  ];

  if (freeTrialCodes.includes(cleanCode)) {
    return {
      isValid: true,
      offer: {
        code: cleanCode,
        offerType: "FREE_TRIAL_WEEK",
        badge: "7 DAYS FREE",
        headline: "LKR 0 for your first 7 days",
        subline: "Then auto-renews at LKR 3,500/month.",
        benefits: [
          "Personalised workout plans",
          "Customised meal plans",
          "Full access to Premium features",
          "Cancel anytime",
        ],
        initialPriceLabel: "Free",
        buttonLabel: "Start My 7-Day Free Trial",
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
    "FITGURU1490"
  ];

  if (promoDiscountCodes.includes(cleanCode)) {
    return {
      isValid: true,
      offer: {
        code: cleanCode,
        offerType: "PROMO_MONTH_499",
        badge: "SPECIAL PROMO",
        headline: "LKR 1,490 for your first month",
        subline: regularPrice
          ? `Then auto-renews at ${standardPriceText}.`
          : "Discount fixed price for 1st Month, then after Standard price for month.",
        benefits: [
          "Personalised workout plans",
          "Customised meal plans",
          "Full access to Premium features",
          "Cancel anytime",
        ],
        initialPriceLabel: "LKR 1,490",
        buttonLabel: "Subscribe for LKR 1,490",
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

