import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import { FileSpreadsheet, Repeat, Sparkles } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useAuth } from "../../hooks/useAuth";
import { apiService, getErrorMessage, SpendingAnalysis } from "../../services/api";
import {
  ScreenContainer,
  OnboardingProgressBar,
  Header,
  Card,
  ProgressBar,
  Button,
  Skeleton,
  EmptyState,
} from "../../components/ui";

const formatINR = (val: string | number | null | undefined): string =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(val ?? 0));

const formatINR2 = (val: string | number | null | undefined): string =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(val ?? 0));

const BAR_COLORS = ["bg-primary", "bg-sage-dark", "bg-sage", "bg-primary/60"];

/**
 * October Summary style Spending Analysis screen — displays backend-computed
 * spending distribution, recurring merchants, and round-up potential.
 */
export const SpendingAnalysisScreen = ({ navigation }: { navigation: any }) => {
  const { hasCompletedOnboarding } = useAuth();
  const [analysis, setAnalysis] = useState<SpendingAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingBudgets, setCreatingBudgets] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setAnalysis(await apiService.getSpendingAnalysis());
      setError(null);
    } catch (e: any) {
      setError(getErrorMessage(e, "Couldn't analyse your spending."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleContinue = () => {
    if (hasCompletedOnboarding) {
      navigation.popToTop();
    } else {
      navigation.navigate("CreateGoal");
    }
  };

  const handleCreateBudgets = async () => {
    if (!analysis) return;
    setCreatingBudgets(true);
    let created = 0;
    let skipped = 0;
    try {
      for (const cat of analysis.top_categories) {
        try {
          await apiService.createBudget({
            category: cat.category,
            limit_amount: Number(cat.suggested_budget),
            period: "monthly",
          });
          created += 1;
        } catch (e: any) {
          if (e?.response?.status === 409) skipped += 1;
          else throw e;
        }
      }
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Ignore on web
      }
      Alert.alert(
        "Budgets created",
        `${created} budget${created === 1 ? "" : "s"} created from your typical month` +
          (skipped ? ` (${skipped} already existed and were left as they are).` : ".")
      );
    } catch (e: any) {
      Alert.alert("Couldn't create budgets", getErrorMessage(e));
    } finally {
      setCreatingBudgets(false);
    }
  };

  return (
    <ScreenContainer maxWidth={390} className="py-3">
      {!hasCompletedOnboarding && <OnboardingProgressBar progress={80} />}

      <Header
        title="Your Spending Habits"
        subtitle="Nothing dramatic – just a clearer picture."
        onBack={() => navigation.goBack()}
        backLabel="Back"
        showLogo
        logoSize={64}
        showNotification={false}
        className="mb-3"
      />

      {loading ? (
        <View className="py-2">
          <Skeleton width="100%" height={140} className="rounded-[18px] mb-3.5" />
          <Skeleton width="100%" height={200} className="rounded-[18px] mb-3.5" />
          <Skeleton width="100%" height={110} className="rounded-[18px]" />
        </View>
      ) : error ? (
        <Card variant="sage" padding="md">
          <Text className="text-sm text-text-secondary font-londrina-light mb-2">{error}</Text>
          <TouchableOpacity onPress={load} accessibilityRole="button">
            <Text className="text-sm font-londrina text-primary underline">Try again</Text>
          </TouchableOpacity>
        </Card>
      ) : !analysis?.has_data ? (
        <Card variant="default" padding="lg">
          <EmptyState
            title="No spending history yet"
            description="Import a bank statement (CSV) and Penny Pilot will show where your money goes, which charges repeat, and what round-ups could add up to."
            actionTitle="Import a statement →"
            onAction={() => navigation.navigate("CSVUpload")}
            icon={<FileSpreadsheet size={30} color="#144a32" />}
          />
        </Card>
      ) : (
        <View className="gap-3.5">
          {/* October Summary Style Monthly Overview Card */}
          <Card variant="default" padding="md">
            <View className="flex-row items-baseline justify-between mb-2">
              <Text className="text-sm font-londrina-light text-text-muted">
                Typical month
              </Text>
              <Text className="text-[30px] font-londrina text-primary">
                ₹{formatINR(analysis.average_monthly_spend)}
              </Text>
            </View>

            {/* Segmented Breakdown Bar */}
            {analysis.top_categories.length > 0 && (
              <View className="w-full h-4 rounded-full overflow-hidden border border-primary bg-sage-tint flex-row mb-2.5">
                {analysis.top_categories.slice(0, 4).map((cat, idx) => (
                  <View
                    key={cat.category}
                    className={BAR_COLORS[idx % BAR_COLORS.length]}
                    style={{ width: `${Math.max(Number(cat.share_percent) || 0, 2)}%` }}
                  />
                ))}
              </View>
            )}

            <Text className="text-xs text-text-muted font-londrina-light">
              average spend · {analysis.months_covered} month
              {analysis.months_covered === 1 ? "" : "s"} of data ·{" "}
              {analysis.transaction_count} transactions
            </Text>

            {analysis.current_month_excluded && (
              <Text className="text-xs text-text-muted font-londrina-light mt-0.5">
                This month isn't counted until it's over.
              </Text>
            )}

            <View className="flex-row pt-3 mt-3 border-t border-border-light gap-2.5">
              <View className="flex-1 bg-sage-tint border border-primary/30 rounded-[14px] p-2.5">
                <Text className="text-xs font-londrina-light text-text-muted">
                  Money in
                </Text>
                <Text className="text-[18px] font-londrina text-primary mt-0.5">
                  ₹{formatINR(analysis.average_monthly_income)}
                </Text>
              </View>
              <View className="flex-1 bg-sage-light border border-primary/40 rounded-[14px] p-2.5">
                <Text className="text-xs font-londrina-light text-text-secondary">
                  Left over
                </Text>
                <Text className="text-[18px] font-londrina text-primary mt-0.5">
                  ₹{formatINR(analysis.average_monthly_net)}
                </Text>
              </View>
            </View>

            {analysis.spend_to_income_percent != null && (
              <Text className="text-xs text-text-secondary font-londrina-light mt-2.5">
                You spend {formatINR(analysis.spend_to_income_percent)}% of what comes in.
              </Text>
            )}
          </Card>

          {/* Where It Went Category Bars Card */}
          <Card variant="default" padding="md">
            <Text className="text-[20px] font-londrina text-primary mb-3">
              Where it goes
            </Text>
            {analysis.top_categories.map((cat, idx) => (
              <View key={cat.category} className="mb-3">
                <View className="flex-row items-center gap-2.5 mb-1">
                  <View className="px-3 py-1 rounded-[10px] bg-primary min-w-[92px] items-center">
                    <Text className="text-xs font-londrina text-white" numberOfLines={1}>
                      {cat.category}
                    </Text>
                  </View>
                  <View className="flex-1 flex-row justify-between items-baseline">
                    <Text className="text-[15px] font-londrina text-primary">
                      ₹{formatINR2(cat.monthly_average)}/mo
                    </Text>
                    <Text className="text-xs font-londrina text-text-secondary">
                      {formatINR(cat.share_percent)}%
                    </Text>
                  </View>
                </View>
                <ProgressBar
                  progress={Number(cat.share_percent)}
                  height={9}
                  fillColor={BAR_COLORS[idx % BAR_COLORS.length]}
                  trackColor="bg-sage-tint"
                />
              </View>
            ))}

            <Button
              title={creatingBudgets ? "Creating…" : "Create budgets from my typical month"}
              variant="secondary"
              size="md"
              onPress={handleCreateBudgets}
              loading={creatingBudgets}
              className="mt-1"
            />
            <Text className="text-xs text-text-muted font-londrina-light mt-2">
              Each limit is your monthly average rounded up to the next ₹50.
            </Text>
          </Card>

          {/* Recurring Charges */}
          {analysis.recurring_merchants.length > 0 && (
            <Card variant="default" padding="md">
              <View className="flex-row items-center mb-2.5">
                <Repeat size={16} color="#144a32" />
                <Text className="text-[18px] font-londrina text-primary ml-2">
                  Charges that repeat
                </Text>
              </View>
              {analysis.recurring_merchants.map((m, idx) => (
                <View
                  key={m.merchant}
                  className={`flex-row justify-between items-center py-2 ${
                    idx < analysis.recurring_merchants.length - 1 ? "border-b border-border-light" : ""
                  }`}
                >
                  <View className="flex-1 pr-2">
                    <Text className="text-[15px] font-londrina text-primary">
                      {m.merchant}
                    </Text>
                    <Text className="text-xs text-text-muted font-londrina-light">
                      {m.category} · seen in {m.months_seen} months
                    </Text>
                  </View>
                  <Text className="text-[15px] font-londrina text-primary">
                    ₹{formatINR2(m.typical_amount)}
                  </Text>
                </View>
              ))}
            </Card>
          )}

          {/* Gentle Nudge Round-up Potential Card (Sage #d8e3da matching October Summary) */}
          <Card variant="sage" padding="md">
            <View className="flex-row items-center mb-1.5">
              <Sparkles size={16} color="#144a32" />
              <Text className="text-[18px] font-londrina text-primary ml-1.5">
                What round-ups could do
              </Text>
            </View>
            <Text className="text-[14px] text-primary font-londrina-light leading-snug">
              Rounding up every purchase you made would have saved about{" "}
              <Text className="font-londrina text-primary">
                ₹{formatINR(analysis.estimated_monthly_roundup)}
              </Text>{" "}
              a month. {formatINR(analysis.weekend_spend_percent)}% of your spending
              happens on weekends
              {analysis.largest_purchase
                ? `, and your biggest purchase was ₹${formatINR(
                    analysis.largest_purchase.amount
                  )} at ${analysis.largest_purchase.merchant}.`
                : "."}
            </Text>
          </Card>

          <Button
            title={hasCompletedOnboarding ? "Done" : "Continue"}
            variant="primary"
            size="lg"
            onPress={handleContinue}
          />
        </View>
      )}
    </ScreenContainer>
  );
};

export default SpendingAnalysisScreen;
