import React, { useMemo } from "react";
import { ActivityIndicator, Image } from "react-native";

import Box from "@components/atoms/Box";
import Text from "@components/atoms/Text";
import { theme } from "@utils/styles/theme";

interface Props {
  workoutInfo: {
    image: string;
    workoutName: string | undefined;
    description: string | undefined;
    additionalInfo: {
      title: string | undefined;
      value: string | undefined;
    }[];
  };
}

const PRIMARY_METRIC_TITLES = new Set(["sets", "reps", "rest"]);

const WorkoutInfoCard: React.FC<Props> = ({ workoutInfo }) => {
  const { workoutName, description, image, additionalInfo } = workoutInfo;

  const visibleAdditionalInfo = useMemo(
    () => additionalInfo?.filter((item) => Boolean(item?.value?.trim())) ?? [],
    [additionalInfo]
  );

  const primaryMetrics = useMemo(
    () =>
      visibleAdditionalInfo.filter((item) =>
        PRIMARY_METRIC_TITLES.has((item.title || "").trim().toLowerCase())
      ),
    [visibleAdditionalInfo]
  );

  const detailRows = useMemo(
    () =>
      visibleAdditionalInfo.filter(
        (item) =>
          !PRIMARY_METRIC_TITLES.has((item.title || "").trim().toLowerCase())
      ),
    [visibleAdditionalInfo]
  );

  const instructionSteps = useMemo(() => {
    if (!description?.trim()) return [];
    return description
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }, [description]);

  return (
    <Box width="100%" pb="lg" gap="sm">
      {/* Hero Exercise Image Card */}
      <Box
        width="100%"
        height={230}
        borderRadius="sm"
        overflow="hidden"
        backgroundColor="PrimaryWhite"
        p="sm"
        alignItems="center"
        justifyContent="center"
      >
        {image ? (
          <Image
            resizeMode="contain"
            source={{ uri: image }}
            style={{ width: "100%", height: "100%" }}
          />
        ) : (
          <ActivityIndicator size="large" color={theme.colors.PrimaryGreen} />
        )}
      </Box>

      {/* Exercise Title */}
      {Boolean(workoutName) && (
        <Text
          variant="xlBold"
          color="textPrimary"
          style={{ textTransform: "capitalize" }}
        >
          {workoutName}
        </Text>
      )}

      {/* Metrics & Training Details Card */}
      {(primaryMetrics.length > 0 || detailRows.length > 0) && (
        <Box
          width="100%"
          borderRadius="sm"
          backgroundColor="backgroundSecondary"
          borderWidth={1}
          borderColor="borderSecondary"
          p="md"
          pt={primaryMetrics.length > 0 ? "sm" : "md"}
        >
          {primaryMetrics.length > 0 && (
            <Box flexDirection="row" alignItems="center">
              {primaryMetrics.map(({ title, value }, index) => (
                <React.Fragment key={`${title}-${index}`}>
                  <Box
                    flex={1}
                    alignItems="center"
                    justifyContent="center"
                    style={{ flexBasis: 0 }}
                  >
                    <Text
                      color="PrimaryGreen"
                      variant="lgBold"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      style={{ fontSize: 20, textAlign: "center" }}
                    >
                      {value}
                    </Text>
                    <Text
                      color="textSecondary"
                      variant="xs"
                      numberOfLines={1}
                      style={{ textAlign: "center" }}
                    >
                      {title}
                    </Text>
                  </Box>
                  {index < primaryMetrics.length - 1 && (
                    <Box
                      width={1}
                      height={36}
                      backgroundColor="borderSecondary"
                    />
                  )}
                </React.Fragment>
              ))}
            </Box>
          )}

          {primaryMetrics.length > 0 && detailRows.length > 0 && (
            <Box
              height={1}
              width="100%"
              backgroundColor="borderSecondary"
              mt="sm"
              mb="sm"
            />
          )}

          {detailRows.length > 0 && (
            <Box gap="sm">
              {detailRows.map(({ title, value }, index) => (
                <Box
                  key={`${title}-${index}`}
                  flexDirection="row"
                  alignItems="center"
                  justifyContent="space-between"
                  gap="md"
                >
                  <Text color="textSecondary" variant="sm">
                    {title}
                  </Text>
                  <Text
                    color="textPrimary"
                    variant="smBold"
                    style={{ flexShrink: 1, textAlign: "right" }}
                  >
                    {value}
                  </Text>
                </Box>
              ))}
            </Box>
          )}
        </Box>
      )}

      {/* How to Perform Section */}
      {instructionSteps.length > 0 && (
        <Box gap="sm" mt="xs">
          <Box flexDirection="row" alignItems="center" gap="sm">
            <Box
              width={4}
              height={20}
              borderRadius="full"
              backgroundColor="PrimaryGreen"
            />
            <Text variant="lgBold" color="textPrimary">
              How to Perform
            </Text>
          </Box>

          <Box gap="sm">
            {instructionSteps.map((step, index) => (
              <Text
                key={index}
                color="textSecondary"
                variant="sm"
                style={{ lineHeight: 21 }}
              >
                {step}
              </Text>
            ))}
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default WorkoutInfoCard;
