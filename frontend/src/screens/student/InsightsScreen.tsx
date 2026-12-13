import React, { useState, useCallback, useRef } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Alert } from "../../utils/dialogs";
import {
  Sparkles,
  ShieldAlert,
  ArrowRight,
  Activity,
  HeartPulse,
} from "lucide-react-native";
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  Header,
  Card,
  Skeleton,
} from "../../components/ui";

interface TrendWeek {
  week_start: string;
  saved: number;
}

const CHART_W = 400;
const CHART_H = 140;
const CHART_PAD = 12;

const describeHealth = (score: number): string => {
  if (score >= 80) return "Looking healthy.";
  if (score >= 50) return "Some room to improve.";
  return "Needs attention.";
};

export const InsightsScreen = ({ navigation }: { navigation: any }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userName, setUserName] = useState<string>("");
  const [stressSummary, setStressSummary] = useState<string | null>(null);
  const [summarySource, setSummarySource] = useState<"factual" | "ai">("factual");
  const [narrating, setNarrating] = useState(false);
  const [healthScore, setHealthScore] = useState<number | null>(null);
  const [stressScore, setStressScore] = useState<number | null>(null);
  const [trend, setTrend] = useState<TrendWeek[] | null>(null);
  const [trendTotal, setTrendTotal] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const shownReportId = useRef<number | null>(null);

  const narrate = useCallback(async (reportId: number) => {
    setNarrating(true);
    try {
      const report = await apiService.narrateWellness(reportId, 30);
      if (reportId !== shownReportId.current) return;
      if (report.summary_source === "ai") {
        setStressSummary(report.ai_summary || null);
        setSummarySource("ai");
      }
    } catch (e: any) {
      console.warn("Wellness narration unavailable:", e?.message);
    } finally {
      if (reportId === shownReportId.current) setNarrating(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [user, wellness, savingsTrend] = await Promise.allSettled([
      apiService.getCurrentUser(),
      apiService.getStressMeter(30),
      apiService.getSavingsTrend(4),
    ]);

    if (user.status === "fulfilled" && user.value?.full_name) {
      setUserName(user.value.full_name.split(" ")[0]);
    }

    if (wellness.status === "fulfilled") {
      const res = wellness.value;
      shownReportId.current = res.report_id;
      setHealthScore(Number(res.health_score));
      setStressScore(Number(res.stress_score));
      setStressSummary(res.ai_summary || null);
      setSummarySource(res.summary_source);
      setError(null);
      if (res.summary_source !== "ai") narrate(res.report_id);
    } else {
      shownReportId.current = null;
      setHealthScore(null);
      setStressScore(null);
      setStressSummary(null);
      setError(getErrorMessage(wellness.reason, "Couldn't load your wellness score."));
    }

    if (savingsTrend.status === "fulfilled") {
      setTrend(
        savingsTrend.value.weeks.map((w) => ({
          week_start: w.week_start,
          saved: Number(w.saved),
        }))
      );
      setTrendTotal(Number(savingsTrend.value.total));
    } else {
      setTrend(null);
    }
    setLoading(false);
  }, [narrate]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleRunScanner = async () => {
    triggerHaptic();
    setLoading(true);
    try {
      const response = await apiService.getStressMeter(30);
      shownReportId.current = response.report_id;
      setHealthScore(Number(response.health_score));
      setStressScore(Number(response.stress_score));
      setStressSummary(response.ai_summary || null);
      setSummarySource(response.summary_source);
      setError(null);
      if (response.summary_source !== "ai") narrate(response.report_id);
      Alert.alert(
        "Financial health updated",
        response.ai_summary || `Your wellness score is ${response.health_score}/100.`
      );
    } catch (e: any) {
      Alert.alert("Couldn't update", getErrorMessage(e, "Failed to refresh your wellness score."));
    } finally {
      setLoading(false);
    }
  };

  const chartPoints = (trend || []).map((w, i, arr) => {
    const maxSaved = Math.max(...arr.map((x) => x.saved), 1);
    const x = arr.length > 1 ? (i / (arr.length - 1)) * CHART_W : CHART_W / 2;
    const y = CHART_H - CHART_PAD - (Math.max(w.saved, 0) / maxSaved) * (CHART_H - 2 * CHART_PAD);
    return { x, y };
  });
  const linePath = chartPoints.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
  const areaPath = chartPoints.length
    ? `${linePath} L${chartPoints[chartPoints.length - 1].x} ${CHART_H} L${chartPoints[0].x} ${CHART_H} Z`
    : "";
  const hasTrendData = Boolean(trend && trend.some((w) => w.saved > 0));

  const formatINR = (val: number): string =>
    new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(val);

  const GAUGE_CIRCUMFERENCE = 119.4;
  const healthOffset =
    GAUGE_CIRCUMFERENCE * (1 - Math.min(Math.max(healthScore ?? 0, 0), 100) / 100);
  const stressOffset =
    GAUGE_CIRCUMFERENCE * (1 - Math.min(Math.max(stressScore ?? 0, 0), 100) / 100);

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      className="pt-2"
    >
      <Header
        title="Insights"
        subtitle={
          userName
            ? `Hi ${userName}, your financial health overview`
            : "Your financial health overview"
        }
        showLogo
        logoSize={64}
        showNotification={false}
        className="mb-2"
      />

      {loading && healthScore === null && !error ? (
        <View className="gap-3.5 py-2">
          <Skeleton width="100%" height={150} className="rounded-[18px]" />
          <Skeleton width="100%" height={180} className="rounded-[18px]" />
          <Skeleton width="100%" height={110} className="rounded-[18px]" />
        </View>
      ) : (
        <View className="gap-3.5">
          {error && (
            <Card variant="sage" padding="md">
              <Text className="text-xs text-primary font-londrina mb-1.5">{error}</Text>
              <TouchableOpacity
                onPress={loadData}
                accessibilityRole="button"
                accessibilityLabel="Retry loading wellness score"
              >
                <Text className="text-xs font-londrina text-primary underline">Try again</Text>
              </TouchableOpacity>
            </Card>
          )}

          {/* Dual Gauges Bento Grid (October Summary palette) */}
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={handleRunScanner}
              activeOpacity={0.8}
              className="flex-1"
              accessibilityRole="button"
              accessibilityLabel={`Wellness Score: ${healthScore ?? "unavailable"}`}
            >
              <Card variant="default" padding="md" className="h-full justify-between">
                <View className="flex-row items-center justify-between w-full mb-1.5">
                  <Text
                    className="text-sm font-londrina text-primary flex-1 mr-1"
                    numberOfLines={1}
                  >
                    Wellness
                  </Text>
                  <HeartPulse size={15} color="#144a32" />
                </View>

                <View className="w-full items-center justify-center my-1 relative">
                  <Svg width={110} height={58} viewBox="0 0 100 52">
                    <Path
                      d="M 12 46 A 38 38 0 0 1 88 46"
                      fill="none"
                      stroke="#d8e3da"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                    <Path
                      d="M 12 46 A 38 38 0 0 1 88 46"
                      fill="none"
                      stroke="#144a32"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={`${GAUGE_CIRCUMFERENCE} ${GAUGE_CIRCUMFERENCE}`}
                      strokeDashoffset={healthOffset}
                    />
                  </Svg>
                  <View className="absolute bottom-0 items-center justify-center">
                    <Text className="text-[22px] font-londrina text-primary">
                      {healthScore ?? "--"}
                    </Text>
                  </View>
                </View>

                <Text className="text-xs text-text-muted text-center font-londrina-light mt-1.5">
                  {healthScore === null ? "Not available right now." : describeHealth(healthScore)}
                </Text>
              </Card>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                navigation.navigate("SubscriptionNegotiator");
              }}
              activeOpacity={0.8}
              className="flex-1"
              accessibilityRole="button"
              accessibilityLabel={`Stress Index: ${stressScore ?? "unavailable"}`}
            >
              <Card variant="default" padding="md" className="h-full justify-between">
                <View className="flex-row items-center justify-between w-full mb-1.5">
                  <Text
                    className="text-sm font-londrina text-text-secondary flex-1 mr-1"
                    numberOfLines={1}
                  >
                    Stress Index
                  </Text>
                  <Activity size={15} color="#43856f" />
                </View>

                <View className="w-full items-center justify-center my-1 relative">
                  <Svg width={110} height={58} viewBox="0 0 100 52">
                    <Path
                      d="M 12 46 A 38 38 0 0 1 88 46"
                      fill="none"
                      stroke="#d8e3da"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                    <Path
                      d="M 12 46 A 38 38 0 0 1 88 46"
                      fill="none"
                      stroke="#43856f"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={`${GAUGE_CIRCUMFERENCE} ${GAUGE_CIRCUMFERENCE}`}
                      strokeDashoffset={stressOffset}
                    />
                  </Svg>
                  <View className="absolute bottom-0 items-center justify-center">
                    <Text className="text-[22px] font-londrina text-sage">
                      {stressScore ?? "--"}
                    </Text>
                  </View>
                </View>

                <Text className="text-xs text-text-muted text-center font-londrina-light mt-1.5">
                  Lower is better. Tap to check purchases.
                </Text>
              </Card>
            </TouchableOpacity>
          </View>

          {/* Weekly Savings Trend Chart */}
          <Card variant="default" padding="md">
            <View className="mb-2.5">
              <Text className="text-[19px] font-londrina text-primary">
                Savings Growth Trajectory
              </Text>
              <Text className="text-xs text-text-muted font-londrina-light mt-0.5">
                {trend
                  ? `₹${formatINR(trendTotal)} saved over the last 4 weeks`
                  : "Weekly savings"}
              </Text>
            </View>

            {trend === null ? (
              <Text className="text-xs text-text-muted font-londrina-light py-5 text-center">
                Couldn't load your savings history. Pull down to retry.
              </Text>
            ) : !hasTrendData ? (
              <Text className="text-xs text-text-muted font-londrina-light py-5 text-center">
                No savings recorded in the last 4 weeks yet. Round-ups and manual deposits will show up here.
              </Text>
            ) : (
              <>
                <View
                  className="w-full h-36 overflow-hidden my-1 justify-end"
                  accessible
                  accessibilityLabel={`Weekly savings chart: ${formatINR(trendTotal)} rupees saved over the last 4 weeks`}
                >
                  <Svg
                    width="100%"
                    height="100%"
                    viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                    preserveAspectRatio="none"
                  >
                    <Defs>
                      <LinearGradient id="savingsGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <Stop offset="0%" stopColor="#144a32" stopOpacity="0.24" />
                        <Stop offset="100%" stopColor="#144a32" stopOpacity="0.02" />
                      </LinearGradient>
                    </Defs>
                    <Path d={areaPath} fill="url(#savingsGrad)" />
                    <Path d={linePath} fill="none" stroke="#144a32" strokeWidth="3" />
                    {chartPoints.map((p, i) => (
                      <Circle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r="4.5"
                        fill="#43856f"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    ))}
                  </Svg>
                </View>

                <View className="flex-row justify-between mt-2.5 pt-2 border-t border-border-light px-1">
                  {(trend || []).map((w) => (
                    <View key={w.week_start} className="items-center">
                      <Text className="text-xs text-text-muted font-londrina-light">
                        {new Date(
                          w.week_start.includes("T") ? w.week_start : `${w.week_start}T00:00:00`
                        ).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                        })}
                      </Text>
                      <Text className="text-xs text-primary font-londrina">
                        ₹{formatINR(w.saved)}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </Card>

          {/* AI Cash Flow Narrative Card */}
          {stressSummary && (
            <Card variant="sage" padding="md">
              <View className="flex-row items-center mb-1.5">
                <Sparkles size={15} color="#144a32" />
                <Text className="text-[17px] font-londrina text-primary ml-1.5">
                  Cash Flow Diagnostic
                </Text>
              </View>
              <Text className="text-[14px] text-primary font-londrina-light leading-snug">
                {stressSummary}
              </Text>
              <Text className="text-xs text-text-secondary font-londrina-light mt-1.5">
                {summarySource === "ai"
                  ? "Summary written by the AI coach from the figures above."
                  : narrating
                  ? "Writing a friendlier summary…"
                  : "Plain summary of the figures above."}
              </Text>
            </Card>
          )}

          {/* Action Row */}
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                navigation.navigate("SubscriptionNegotiator");
              }}
              activeOpacity={0.82}
              className="flex-1 py-3 px-3 rounded-[18px] bg-surface border-[1.5px] border-primary items-center flex-row justify-center"
              accessibilityRole="button"
              accessibilityLabel="Subscription Negotiator"
            >
              <Text className="text-sm font-londrina text-primary mr-1">
                Pause Subscriptions
              </Text>
              <ArrowRight size={14} color="#144a32" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                navigation.navigate("EmergencyWithdrawal");
              }}
              activeOpacity={0.82}
              className="flex-1 py-3 px-3 rounded-[18px] bg-sage-light border-[1.5px] border-primary items-center flex-row justify-center"
              accessibilityRole="button"
              accessibilityLabel="Emergency Safety Net"
            >
              <ShieldAlert size={14} color="#144a32" />
              <Text className="text-sm font-londrina text-primary ml-1.5">
                Emergency Net
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScreenContainer>
  );
};

export default InsightsScreen;
