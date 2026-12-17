import React from "react";
import {
  StyleSheet,
  View,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Check, CheckCircle2, Sparkles, AlertCircle } from "lucide-react-native";
import Text from "@components/atoms/Text";
import { theme } from "@utils/styles/theme";
import { ResolvedCouponOffer } from "@features/subscription/services/couponService";

interface PromoOfferCardProps {
  offer: ResolvedCouponOffer;
  appliedCode: string;
  isRedeeming: boolean;
  promoError?: string;
  onChangeCode: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

const PromoOfferCard: React.FC<PromoOfferCardProps> = ({
  offer,
  appliedCode,
  isRedeeming,
  promoError,
  onChangeCode,
  onConfirm,
  onCancel,
}) => {
  return (
    <>
      {/* Code Applied Pill */}
      <View style={styles.appliedCodeRow}>
        <View style={styles.appliedCodeLeft}>
          <CheckCircle2
            size={16}
            color={theme.colors.PrimaryGreen}
            style={{ marginRight: 6 }}
          />
          <Text style={styles.appliedCodeText}>
            Code Applied:{" "}
            <Text style={styles.appliedCodeHighlight}>
              {appliedCode.trim().toUpperCase()}
            </Text>
          </Text>
        </View>
        <TouchableOpacity onPress={onChangeCode} disabled={isRedeeming}>
          <Text style={styles.changeCodeText}>Change</Text>
        </TouchableOpacity>
      </View>

      {/* Dynamic Offer Details Banner */}
      <View style={styles.offerBanner}>
        <View style={styles.offerBadge}>
          <Sparkles
            size={12}
            color={theme.colors.PrimaryBlack}
            style={{ marginRight: 4 }}
          />
          <Text style={styles.offerBadgeText}>{offer.badge}</Text>
        </View>

        <Text style={styles.offerHeadline}>{offer.headline}</Text>
        <Text style={styles.offerSubline}>{offer.subline}</Text>

        <View style={styles.offerBulletContainer}>
          {offer.benefits.map((benefit, index) => (
            <View key={index} style={styles.offerBulletItem}>
              <Check
                size={14}
                color={theme.colors.PrimaryGreen}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.offerBulletText}>{benefit}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Error Message */}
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

      {/* Action Buttons */}
      <View style={styles.modalActions}>
        <TouchableOpacity
          style={[
            styles.redeemConfirmButton,
            isRedeeming && styles.buttonDisabled,
          ]}
          onPress={onConfirm}
          activeOpacity={0.8}
          disabled={isRedeeming}
        >
          {isRedeeming ? (
            <ActivityIndicator
              size="small"
              color={theme.colors.PrimaryBlack}
            />
          ) : (
            <Text style={styles.redeemConfirmText}>{offer.buttonLabel}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onCancel}
          disabled={isRedeeming}
        >
          <Text color="textSecondary" variant="sm">
            Maybe later
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
};

export default PromoOfferCard;

const styles = StyleSheet.create({
  appliedCodeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(160, 226, 32, 0.12)",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(160, 226, 32, 0.3)",
  },
  appliedCodeLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  appliedCodeText: {
    color: theme.colors.PrimaryWhite,
    fontSize: 13,
  },
  appliedCodeHighlight: {
    color: theme.colors.PrimaryGreen,
    fontWeight: "bold",
  },
  changeCodeText: {
    color: theme.colors.PrimaryGreen,
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline",
    marginLeft: 8,
  },
  offerBanner: {
    backgroundColor: "rgba(160, 226, 32, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(160, 226, 32, 0.25)",
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  offerBadge: {
    alignSelf: "flex-start",
    backgroundColor: theme.colors.PrimaryGreen,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  offerBadgeText: {
    color: theme.colors.PrimaryBlack,
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  offerHeadline: {
    color: theme.colors.PrimaryWhite,
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 4,
  },
  offerSubline: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  offerBulletContainer: {
    marginTop: 10,
    gap: 6,
  },
  offerBulletItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  offerBulletText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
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
    fontWeight: "600",
    fontSize: 15,
    marginRight: 6,
  },
  cancelButton: {
    paddingVertical: 10,
    alignItems: "center",
  },
});

