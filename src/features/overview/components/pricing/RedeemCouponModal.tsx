import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { Tag, X, AlertCircle } from "lucide-react-native";
import Text from "@components/atoms/Text";
import { theme } from "@utils/styles/theme";
import PromoOfferCard from "./PromoOfferCard";
import {
  validateCouponCode,
  ResolvedCouponOffer,
} from "@features/subscription/services/couponService";
import useSubscription from "@features/subscription/hooks/useSubscription";

interface RedeemCouponModalProps {
  visible: boolean;
  onClose: () => void;
  onRedeemOffer: (offer: ResolvedCouponOffer) => Promise<void>;
  regularPrice?: string | null;
}

const RedeemCouponModal: React.FC<RedeemCouponModalProps> = ({
  visible,
  onClose,
  onRedeemOffer,
  regularPrice,
}) => {
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [promoError, setPromoError] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [validatedOffer, setValidatedOffer] =
    useState<ResolvedCouponOffer | null>(null);

  const { presentCodeRedemption, isSubscribed } = useSubscription();

  useEffect(() => {
    if (isSubscribed && visible) {
      handleClose();
    }
  }, [isSubscribed, visible]);

  const handleClose = () => {
    if (!isRedeeming && !isValidating) {
      setPromoCodeInput("");
      setPromoError("");
      setValidatedOffer(null);
      onClose();
    }
  };

  const handleValidateCode = async () => {
    setPromoError("");
    setIsValidating(true);

    try {
      const result = await validateCouponCode(promoCodeInput, regularPrice);

      if (!result.isValid || !result.offer) {
        setPromoError(result.message || "Invalid coupon or promo code.");
        return;
      }

      setValidatedOffer(result.offer);
    } catch (err: any) {
      setPromoError(
        err?.message || "Failed to validate promo code. Please try again."
      );
    } finally {
      setIsValidating(false);
    }
  };

  const handleConfirmRedeem = async () => {
    if (!validatedOffer) return;

    setPromoError("");
    setIsRedeeming(true);

    try {
      await onRedeemOffer(validatedOffer);
      handleClose();
    } catch (error: any) {
      const purchaseError = error as { userCancelled?: boolean };
      if (purchaseError?.userCancelled) {
      } else {
        console.error("[RedeemCouponModal] Error redeeming offer:", error);
        setPromoError(
          error?.message || "Failed to activate offer. Please try again."
        );
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleContainer}>
              <Tag
                size={20}
                color={theme.colors.PrimaryGreen}
                style={{ marginRight: 8 }}
              />
              <Text style={styles.modalTitle}>
                {validatedOffer ? "Special Offer Unlocked" : "Redeem Promo Code"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={isRedeeming || isValidating}
            >
              <X size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {!validatedOffer ? (
            /* Step 1: Code Entry Screen */
            <>
              <Text style={styles.modalDescription}>
                Enter your partner promotional code or free trial coupon below
                to unlock special pricing:
              </Text>

              <TextInput
                style={[
                  styles.promoInput,
                  isInputFocused && styles.promoInputFocused,
                  !!promoError && styles.promoInputError,
                ]}
                placeholder="e.g. PARTNER999 or FREEWEEK"
                placeholderTextColor={theme.colors.SecondaryGrey}
                value={promoCodeInput}
                onChangeText={(text) => {
                  setPromoCodeInput(text);
                  if (promoError) setPromoError("");
                }}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => setIsInputFocused(false)}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleValidateCode}
                editable={!isValidating}
              />

              {promoError ? (
                <View style={styles.errorContainer}>
                  <AlertCircle
                    size={14}
                    color={theme.colors.PrimaryRed}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.errorText}>{promoError}</Text>
                </View>
              ) : null}

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[
                    styles.redeemConfirmButton,
                    isValidating && styles.buttonDisabled,
                  ]}
                  onPress={handleValidateCode}
                  activeOpacity={0.8}
                  disabled={isValidating}
                >
                  {isValidating ? (
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.PrimaryBlack}
                    />
                  ) : (
                    <Text style={styles.redeemConfirmText}>Continue</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={handleClose}
                  disabled={isValidating}
                >
                  <Text color="textSecondary" variant="sm">
                    Cancel
                  </Text>
                </TouchableOpacity>

                {Platform.OS === "ios" && (
                  <TouchableOpacity
                    style={styles.nativeAppleButton}
                    onPress={async () => {
                      try {
                        await presentCodeRedemption();
                      } catch (err: any) {
                        const purchaseError = err as { userCancelled?: boolean };
                        if (!purchaseError?.userCancelled) {
                          setPromoError(
                            err?.message || "Could not open Apple offer code redemption."
                          );
                        }
                      }
                    }}
                    disabled={isValidating || isRedeeming}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.nativeAppleButtonText}>
                      Have an Apple Offer Code? Redeem with Apple
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          ) : (
            /* Step 2: Dynamic Offer Details Card */
            <PromoOfferCard
              offer={validatedOffer}
              appliedCode={promoCodeInput}
              isRedeeming={isRedeeming}
              promoError={promoError}
              onChangeCode={() => {
                setValidatedOffer(null);
                setPromoError("");
              }}
              onConfirm={handleConfirmRedeem}
              onCancel={handleClose}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

export default RedeemCouponModal;

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    backgroundColor: theme.colors.backgroundSecondary,
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: theme.colors.borderSecondary,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  modalTitle: {
    color: theme.colors.PrimaryWhite,
    fontSize: 18,
    fontWeight: "bold",
  },
  modalDescription: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  promoInput: {
    backgroundColor: theme.colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: theme.colors.borderSecondary,
    borderRadius: 12,
    color: theme.colors.PrimaryWhite,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    textAlign: "center",
    letterSpacing: 2,
    fontWeight: "bold",
    marginBottom: 16,
  },
  promoInputFocused: {
    borderColor: theme.colors.PrimaryGreen,
  },
  promoInputError: {
    borderColor: theme.colors.PrimaryRed,
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    marginTop: -8,
  },
  errorText: {
    color: theme.colors.PrimaryRed,
    fontSize: 12,
    flex: 1,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  modalActions: {
    gap: 8,
  },
  redeemConfirmButton: {
    backgroundColor: theme.colors.PrimaryGreen,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  redeemConfirmText: {
    color: theme.colors.PrimaryBlack,
    fontSize: 15,
    fontWeight: "bold",
    marginRight: 6,
  },
  cancelButton: {
    paddingVertical: 10,
    alignItems: "center",
  },
  nativeAppleButton: {
    paddingVertical: 8,
    alignItems: "center",
    marginTop: 4,
  },
  nativeAppleButtonText: {
    color: theme.colors.PrimaryGreen,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    textDecorationLine: "underline",
  },
});

