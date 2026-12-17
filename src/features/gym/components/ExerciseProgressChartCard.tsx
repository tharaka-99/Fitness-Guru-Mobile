import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  LayoutChangeEvent,
  Modal,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronDown,
  X,
  Calendar,
  Layers,
  Repeat,
  Weight,
} from 'lucide-react-native';

import Box from '@components/atoms/Box';
import Text from '@components/atoms/Text';
import { theme } from '@utils/styles/theme';
import {
  ExerciseSessionPoint,
  LogEntryDto,
  ProgressMetricTab,
  ProgressRangeOption,
} from '@utils/types/analyticsTypes';
import { Unit } from '@utils/types/types';
import {
  aggregateEligibleSessions,
  computeMetricProgress,
  filterSessionsByRange,
  formatNumberWithCommas,
  generateYAxisTicks,
} from '../utils/progressChartUtils';

interface Props {
  logHistory?: LogEntryDto[];
  exerciseId?: string;
  isLoading?: boolean;
}

const DEFAULT_WIDTH = Dimensions.get('window').width - 32;

const RANGE_OPTIONS: { label: string; value: ProgressRangeOption }[] = [
  { label: 'Last 5 Sessions', value: 5 },
  { label: 'Last 10 Sessions', value: 10 },
  { label: 'Last 20 Sessions', value: 20 },
  { label: 'All Sessions', value: 'all' },
];

export const ExerciseProgressChartCard: React.FC<Props> = ({
  logHistory = [],
  exerciseId,
  isLoading = false,
}) => {
  const [metric, setMetric] = useState<ProgressMetricTab>('volume');
  const [range, setRange] = useState<ProgressRangeOption>(5);
  const [chartWidth, setChartWidth] = useState(DEFAULT_WIDTH);
  const [selectedPoint, setSelectedPoint] = useState<ExerciseSessionPoint | null>(null);
  const [isRangeModalVisible, setIsRangeModalVisible] = useState(false);
  const [isDetailModalVisible, setIsDetailModalVisible] = useState(false);

  // Layout measurement
  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0 && Math.abs(width - chartWidth) > 2) {
      setChartWidth(width);
    }
  };

  // 1. Aggregate and sort points
  const allPoints = useMemo(() => {
    return aggregateEligibleSessions(logHistory, exerciseId);
  }, [logHistory, exerciseId]);

  // 2. Filter by range
  const visiblePoints = useMemo(() => {
    return filterSessionsByRange(allPoints, range);
  }, [allPoints, range]);

  // 3. Compute metric summary
  const metricSummary = useMemo(() => {
    return computeMetricProgress(visiblePoints, metric);
  }, [visiblePoints, metric]);

  // Dynamic range label
  const rangeDisplayLabel = useMemo(() => {
    if (range === 'all') return 'All Sessions';
    const totalCount = allPoints.length;
    if (totalCount < range && totalCount > 0) {
      return `Last ${totalCount} Sessions`;
    }
    return `Last ${range} Sessions`;
  }, [range, allPoints.length]);

  // Chart layout dimensions
  const chartHeight = 195;
  const paddingLeft = 34;
  const paddingRight = 54;
  const paddingTop = 38;
  const paddingBottom = 30;

  const plotWidth = Math.max(10, chartWidth - paddingLeft - paddingRight);
  const plotHeight = Math.max(10, chartHeight - paddingTop - paddingBottom);

  // Metric key accessor
  const metricKey =
    metric === 'volume'
      ? 'volumeKg'
      : metric === 'weight'
        ? 'maxWeightKg'
        : 'totalReps';

  const visibleValues = useMemo(() => {
    return visiblePoints.map((p) => p[metricKey]);
  }, [visiblePoints, metricKey]);

  // Y-axis tick scale
  const { minY, maxY, ticks } = useMemo(() => {
    return generateYAxisTicks(visibleValues, 5);
  }, [visibleValues]);

  const yRange = Math.max(0.001, maxY - minY);
  const count = visiblePoints.length;
  const colWidth = count > 1 ? plotWidth / (count - 1) : 0;

  // Active point: either the user-selected point or by default the latest session
  const activePoint = selectedPoint || (visiblePoints.length > 0 ? visiblePoints[visiblePoints.length - 1] : null);

  // Compute Coordinates for logged sessions
  const coords = useMemo(() => {
    return visiblePoints.map((point, idx) => {
      const x = paddingLeft + (count === 1 ? plotWidth / 2 : idx * colWidth);
      const val = point[metricKey];
      const normalized = Math.min(1, Math.max(0, (val - minY) / yRange));
      const y = paddingTop + (1 - normalized) * plotHeight;
      return { x, y, point, val };
    });
  }, [visiblePoints, count, colWidth, paddingLeft, plotWidth, metricKey, minY, yRange, paddingTop, plotHeight]);

  // SVG Line and Area path definitions
  let linePathD = '';
  let areaPathD = '';
  const bottomY = paddingTop + plotHeight;

  if (coords.length > 1) {
    linePathD = `M ${coords[0].x} ${coords[0].y}`;
    coords.forEach((coord, i) => {
      if (i > 0) {
        linePathD += ` L ${coord.x} ${coord.y}`;
      }
    });

    const firstX = coords[0].x;
    const lastX = coords[coords.length - 1].x;
    areaPathD = `${linePathD} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  }

  // Active point coordinates for tooltip
  const activeCoord = useMemo(() => {
    if (!activePoint) return null;
    return coords.find((c) => c.point.completedAt === activePoint.completedAt) || null;
  }, [activePoint, coords]);

  // Handle point selection & details
  const handlePointPress = (point: ExerciseSessionPoint) => {
    setSelectedPoint(point);
    setIsDetailModalVisible(true);
  };

  const handleDismissDetails = () => {
    setIsDetailModalVisible(false);
  };

  // Header percentage badge styling
  const renderBadge = () => {
    if (metricSummary.badgeStatus === 'insufficient_data') {
      return null;
    }

    let bg = 'rgba(255, 255, 255, 0.08)';
    let border = 'rgba(255, 255, 255, 0.2)';
    let textColor = theme.colors.SecondaryGrey;
    let IconComponent = Minus;

    if (metricSummary.badgeStatus === 'positive') {
      bg = 'rgba(160, 226, 32, 0.15)';
      border = 'rgba(160, 226, 32, 0.5)';
      textColor = theme.colors.PrimaryGreen;
      IconComponent = TrendingUp;
    } else if (metricSummary.badgeStatus === 'negative') {
      bg = 'rgba(255, 103, 103, 0.15)';
      border = 'rgba(255, 103, 103, 0.5)';
      textColor = theme.colors.PrimaryRed;
      IconComponent = TrendingDown;
    }

    return (
      <View style={[styles.badgeContainer, { backgroundColor: bg, borderColor: border }]}>
        <IconComponent size={14} color={textColor} style={{ marginRight: 3 }} />
        <Text style={[styles.badgeText, { color: textColor }]}>
          {metricSummary.badgeText}
        </Text>
      </View>
    );
  };

  return (
    <Box onLayout={onLayout} style={styles.cardContainer}>
      {/* 1. Header */}
      <Box flexDirection="row" justifyContent="space-between" alignItems="center" mb="sm">
        <Box flexDirection="row" alignItems="center" gap="xs">
          <TrendingUp color={theme.colors.PrimaryWhite} size={20} />
          <Text style={styles.headerTitle}>PROGRESS OVER TIME</Text>
        </Box>
        {renderBadge()}
      </Box>

      {/* 2. Metric Tabs */}
      <Box flexDirection="row" gap="sm" mb="md">
        {(['volume', 'weight', 'reps'] as ProgressMetricTab[]).map((tab) => {
          const isActive = metric === tab;
          const label = tab === 'volume' ? 'Volume' : tab === 'weight' ? 'Weight' : 'Reps';
          return (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.8}
              style={[styles.metricTab, isActive && styles.metricTabActive]}
              onPress={() => {
                setMetric(tab);
                setSelectedPoint(null);
              }}
            >
              <Text style={[styles.metricTabText, isActive && styles.metricTabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </Box>

      {/* 3. Hero Metric & Range Selector */}
      <Box flexDirection="row" justifyContent="space-between" alignItems="flex-end" mb="xs">
        <Box>
          <Text style={styles.heroSubLabel}>{metricSummary.heroLabel}</Text>
          <Text style={styles.heroValue}>{metricSummary.formattedHeroValue}</Text>
          {metricSummary.latestDateFormatted && (
            <Text style={styles.heroContext}>{metricSummary.latestDateFormatted}</Text>
          )}
        </Box>

        <TouchableOpacity
          style={styles.rangeSelectorPill}
          activeOpacity={0.7}
          onPress={() => setIsRangeModalVisible(true)}
        >
          <Text style={styles.rangeSelectorText}>{rangeDisplayLabel}</Text>
          <ChevronDown size={14} color={theme.colors.SecondaryGrey} style={{ marginLeft: 4 }} />
        </TouchableOpacity>
      </Box>

      {/* 4. Chart Area */}
      {visiblePoints.length === 0 ? (
        <Box height={chartHeight} justifyContent="center" alignItems="center" p="md">
          <Text style={styles.emptyText}>Log your first workout to start tracking progress.</Text>
        </Box>
      ) : (
        <View style={{ width: '100%', height: chartHeight, overflow: 'hidden' }}>
          <Svg width={chartWidth} height={chartHeight}>
            <Defs>
              <LinearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={theme.colors.PrimaryGreen} stopOpacity={0.35} />
                <Stop offset="100%" stopColor={theme.colors.PrimaryGreen} stopOpacity={0.0} />
              </LinearGradient>
            </Defs>

            {/* Horizontal Grid lines & Y-axis labels */}
            {ticks.map((tickVal, idx) => {
              const normalized = Math.min(1, Math.max(0, (tickVal - minY) / yRange));
              const y = paddingTop + (1 - normalized) * plotHeight;

              return (
                <G key={`tick-${idx}`}>
                  <SvgText
                    x={paddingLeft - 8}
                    y={y + 3.5}
                    fill={theme.colors.SecondaryGrey}
                    fontSize={10}
                    fontWeight="500"
                    textAnchor="end"
                  >
                    {formatNumberWithCommas(tickVal)}
                  </SvgText>
                  <Line
                    x1={paddingLeft}
                    y1={y}
                    x2={chartWidth - paddingRight}
                    y2={y}
                    stroke={theme.colors.PrimaryGreyDark}
                    strokeWidth={0.8}
                    strokeDasharray="3, 4"
                    opacity={0.5}
                  />
                </G>
              );
            })}

            {/* Base bottom axis line */}
            <Line
              x1={paddingLeft}
              y1={bottomY}
              x2={chartWidth}
              y2={bottomY}
              stroke={theme.colors.PrimaryGreyDark}
              strokeWidth={1}
              opacity={0.8}
            />

            {/* Gradient Area Fill under the line */}
            {areaPathD ? <Path d={areaPathD} fill="url(#chartGradient)" /> : null}

            {/* Main connecting green line */}
            {linePathD ? (
              <Path
                d={linePathD}
                stroke={theme.colors.PrimaryGreen}
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {/* Point Markers */}
            {coords.map(({ x, y, point }) => {
              const isActive = activePoint?.completedAt === point.completedAt;

              return (
                <G key={`marker-${point.completedAt}`}>
                  {isActive && (
                    <Circle
                      cx={x}
                      cy={y}
                      r={9}
                      fill={theme.colors.PrimaryGreen}
                      opacity={0.3}
                    />
                  )}
                  <Circle
                    cx={x}
                    cy={y}
                    r={isActive ? 5.5 : 4}
                    fill={theme.colors.PrimaryGreen}
                    stroke={theme.colors.PrimaryBlack}
                    strokeWidth={1.5}
                  />
                  {isActive && (
                    <Circle cx={x} cy={y} r={2} fill={theme.colors.PrimaryWhite} />
                  )}
                </G>
              );
            })}

            {/* Tooltip callout badge over active coordinate */}
            {activeCoord && (
              <G key="tooltip-callout">
                {(() => {
                  const tooltipVal = activeCoord.val;
                  const unitText = metric === 'reps' ? 'reps' : 'kg';
                  const labelText = `${formatNumberWithCommas(Math.round(tooltipVal * 10) / 10)} ${unitText}`;
                  const badgeW = Math.max(64, labelText.length * 7.5 + 16);
                  const badgeH = 22;
                  const clampedX = Math.min(
                    chartWidth - paddingRight - badgeW / 2,
                    Math.max(paddingLeft + badgeW / 2, activeCoord.x)
                  );
                  const badgeY = activeCoord.y - 10 - badgeH;
                  const arrowTipY = activeCoord.y - 5;

                  return (
                    <G>
                      {/* Downward triangle indicator */}
                      <Path
                        d={`M ${activeCoord.x - 4} ${badgeY + badgeH} L ${activeCoord.x + 4} ${badgeY + badgeH} L ${activeCoord.x} ${arrowTipY} Z`}
                        fill={theme.colors.PrimaryGreen}
                      />
                      {/* Badge rounded rectangle */}
                      <Rect
                        x={clampedX - badgeW / 2}
                        y={badgeY}
                        width={badgeW}
                        height={badgeH}
                        rx={6}
                        ry={6}
                        fill={theme.colors.PrimaryGreen}
                      />
                      {/* Badge text */}
                      <SvgText
                        x={clampedX}
                        y={badgeY + 15}
                        fill={theme.colors.PrimaryBlack}
                        fontSize={11}
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {labelText}
                      </SvgText>
                    </G>
                  );
                })()}
              </G>
            )}

            {/* X-axis date labels */}
            {coords.map(({ x, point }, index) => {
              // Sparse date labels if points count is large
              const shouldShowLabel =
                count <= 6 ||
                index === 0 ||
                index === count - 1 ||
                index % Math.ceil(count / 5) === 0;

              if (!shouldShowLabel) return null;
              const isActive = activePoint?.completedAt === point.completedAt;

              return (
                <SvgText
                  key={`xlabel-${point.completedAt}-${index}`}
                  x={x}
                  y={chartHeight - 8}
                  fill={isActive ? theme.colors.PrimaryGreen : theme.colors.SecondaryGrey}
                  fontSize={10}
                  fontWeight={isActive ? 'bold' : 'normal'}
                  textAnchor="middle"
                >
                  {point.dateLabel}
                </SvgText>
              );
            })}
          </Svg>

          {/* Touch target overlay for interactive tapping */}
          <View
            style={{
              position: 'absolute',
              left: paddingLeft - 10,
              top: paddingTop,
              width: plotWidth + 20,
              height: plotHeight + paddingBottom,
              flexDirection: 'row',
            }}
          >
            {coords.map(({ point }) => (
              <TouchableOpacity
                key={`touch-${point.completedAt}`}
                style={{ flex: 1 }}
                activeOpacity={0.7}
                onPress={() => handlePointPress(point)}
              />
            ))}
          </View>
        </View>
      )}

      {/* 1 Session notice */}
      {visiblePoints.length === 1 && (
        <Text style={styles.singleSessionNotice}>
          Log another session to see your progress trend.
        </Text>
      )}

      {/* Range Selector Modal */}
      <Modal
        visible={isRangeModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsRangeModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setIsRangeModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContent}>
                <Box flexDirection="row" justifyContent="space-between" alignItems="center" mb="md">
                  <Text variant="mdBold" color="PrimaryWhite">
                    Select Timeframe
                  </Text>
                  <TouchableOpacity onPress={() => setIsRangeModalVisible(false)}>
                    <X size={20} color={theme.colors.SecondaryGrey} />
                  </TouchableOpacity>
                </Box>
                {RANGE_OPTIONS.map((opt) => {
                  const isSelected = range === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.modalOption, isSelected && styles.modalOptionActive]}
                      onPress={() => {
                        setRange(opt.value);
                        setSelectedPoint(null);
                        setIsRangeModalVisible(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.modalOptionText,
                          isSelected && styles.modalOptionTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Point Details Inspection Modal */}
      <Modal
        visible={isDetailModalVisible && selectedPoint != null}
        transparent
        animationType="fade"
        onRequestClose={handleDismissDetails}
      >
        <TouchableWithoutFeedback onPress={handleDismissDetails}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.detailModalContent}>
                <Box flexDirection="row" justifyContent="space-between" alignItems="center" mb="md">
                  <Box flexDirection="row" alignItems="center" gap="xs">
                    <Calendar size={18} color={theme.colors.PrimaryGreen} />
                    <Text variant="mdBold" color="PrimaryWhite">
                      {selectedPoint?.fullDateLabel}
                    </Text>
                  </Box>
                  <TouchableOpacity onPress={handleDismissDetails}>
                    <X size={20} color={theme.colors.SecondaryGrey} />
                  </TouchableOpacity>
                </Box>

                {selectedPoint && (
                  <Box gap="sm">
                    <Box
                      flexDirection="row"
                      justifyContent="space-between"
                      alignItems="center"
                      bg="PrimaryGreyDark"
                      p="sm"
                      borderRadius="xs"
                    >
                      <Box flexDirection="row" alignItems="center" gap="xs">
                        <Layers size={16} color={theme.colors.PrimaryPurple} />
                        <Text variant="sm" color="SecondaryGrey">
                          Sets Completed
                        </Text>
                      </Box>
                      <Text variant="smBold" color="PrimaryWhite">
                        {selectedPoint.setCount}
                      </Text>
                    </Box>

                    <Box
                      flexDirection="row"
                      justifyContent="space-between"
                      alignItems="center"
                      bg="PrimaryGreyDark"
                      p="sm"
                      borderRadius="xs"
                    >
                      <Box flexDirection="row" alignItems="center" gap="xs">
                        <Repeat size={16} color={theme.colors.PrimaryRed} />
                        <Text variant="sm" color="SecondaryGrey">
                          Total Repetitions
                        </Text>
                      </Box>
                      <Text variant="smBold" color="PrimaryWhite">
                        {selectedPoint.totalReps} reps
                      </Text>
                    </Box>

                    <Box
                      flexDirection="row"
                      justifyContent="space-between"
                      alignItems="center"
                      bg="PrimaryGreyDark"
                      p="sm"
                      borderRadius="xs"
                    >
                      <Box flexDirection="row" alignItems="center" gap="xs">
                        <Weight size={16} color={theme.colors.LightBlue} />
                        <Text variant="sm" color="SecondaryGrey">
                          Training Volume
                        </Text>
                      </Box>
                      <Text variant="smBold" color="PrimaryGreen">
                        {formatNumberWithCommas(Math.round(selectedPoint.volumeKg))} kg
                      </Text>
                    </Box>

                    <Box
                      flexDirection="row"
                      justifyContent="space-between"
                      alignItems="center"
                      bg="PrimaryGreyDark"
                      p="sm"
                      borderRadius="xs"
                    >
                      <Box flexDirection="row" alignItems="center" gap="xs">
                        <TrendingUp size={16} color={theme.colors.PrimaryOrange} />
                        <Text variant="sm" color="SecondaryGrey">
                          Max Working Weight
                        </Text>
                      </Box>
                      <Text variant="smBold" color="PrimaryWhite">
                        {formatNumberWithCommas(Math.round(selectedPoint.maxWeightKg * 10) / 10)} kg
                      </Text>
                    </Box>
                  </Box>
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </Box>
  );
};

export default ExerciseProgressChartCard;

const styles = StyleSheet.create({
  cardContainer: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: {
    color: theme.colors.PrimaryWhite,
    fontSize: theme.textVariants.sm.fontSize,
    letterSpacing: 0.5,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metricTab: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#272727',
  },
  metricTabActive: {
    backgroundColor: theme.colors.PrimaryGreen,
  },
  metricTabText: {
    color: theme.colors.SecondaryGrey,
    fontSize: 13,
    fontWeight: '600',
  },
  metricTabTextActive: {
    color: theme.colors.PrimaryBlack,
    fontWeight: '600',
  },
  heroSubLabel: {
    color: theme.colors.SecondaryGrey,
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  heroValue: {
    color: theme.colors.PrimaryGreen,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
  },
  heroContext: {
    color: theme.colors.SecondaryGrey,
    fontSize: 10,
    marginTop: 2,
  },
  rangeSelectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#272727',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  rangeSelectorText: {
    color: theme.colors.SecondaryWhite,
    fontSize: 12,
    fontWeight: '500',
  },
  emptyText: {
    color: theme.colors.SecondaryGrey,
    fontSize: 13,
    textAlign: 'center',
  },
  singleSessionNotice: {
    color: theme.colors.SecondaryGrey,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: theme.colors.PrimaryGrey,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.PrimaryGreyDark,
  },
  detailModalContent: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: theme.colors.PrimaryGrey,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.colors.PrimaryGreyDark,
  },
  modalOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: '#272727',
  },
  modalOptionActive: {
    backgroundColor: 'rgba(160, 226, 32, 0.15)',
    borderWidth: 1,
    borderColor: theme.colors.PrimaryGreen,
  },
  modalOptionText: {
    color: theme.colors.SecondaryWhite,
    fontSize: 14,
    fontWeight: '500',
  },
  modalOptionTextActive: {
    color: theme.colors.PrimaryGreen,
    fontWeight: '700',
  },
});
