import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import { ChevronRight } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useAuth } from "../../hooks/useAuth";
import { useIsFocused } from "@react-navigation/native";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  Header,
  Card,
  ProgressBar,
  Skeleton,
  CoinJarDuotone,
  SproutDuotone,
  ShoppingBagDuotone,
} from "../../components/ui";
import { Transaction } from "../../types";
import { triggerHaptic } from "../../utils/haptics";
import { BankSandboxCard } from "./home/BankSandboxCard";
import { LogPurchaseCard, LoggedPurchase } from "./home/LogPurchaseCard";
import { RecentTransactionsCard } from "./home/RecentTransactionsCard";

const greetingForHour = (hour: number): string => {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export const HomeScreen = ({ navigation }: { navigation: any }) => {
  useAuth();
  const isFocused = useIsFocused();

  const [userName, setUserName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [totalSaved, setTotalSaved] = useState<number | null>(null);
  const [roundupCount, setRoundupCount] = useState<number | null>(null);
  const [activeGoal, setActiveGoal] = useState<{
    goal_id: number;
    goal_name: string;
    saved: number;
    target: number;
    progress_percentage?: number;
  } | null>(null);
  const [goalsLoading, setGoalsLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgetCategories, setBudgetCategories] = useState<string[]>([]);

  const [roundupAlert, setRoundupAlert] = useState<{
    amount: number;
    newGoalAmount?: number;
    explanation?: string;
    explanationSource?: "ai" | "template";
    transactionId?: number;
    note?: string;
  } | null>(null);
  const [simulating, setSimulating] = useState(false);

  const loadUser = useCallback(async () => {
    try {
      const user = await apiService.getCurrentUser();
      if (user && user.full_name) {
        const firstName = user.full_name.trim().split(" ")[0];
        setUserName(firstName);
      }
    } catch {
      // Name stays blank
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setGoalsLoading(true);
    const [stats, goalsList, txs, budgets, notifications] = await Promise.allSettled([
      apiService.getRoundupStats(),
      apiService.getGoals(),
      apiService.getTransactions({ limit: 5 }),
      apiService.getBudgets(),
      apiService.getNotifications(),
    ]);

    let failures = 0;

    if (stats.status === "fulfilled") {
      setTotalSaved(Number(stats.value.total_saved) || 0);
      setRoundupCount(Number(stats.value.roundup_transactions_count) || 0);
    } else {
      failures += 1;
    }

    if (goalsList.status === "fulfilled") {
      const goals = goalsList.value as any[];
      const goal = goals.find((g) => g.status === "active") || goals[0];
      setActiveGoal(
        goal
          ? {
              goal_id: goal.goal_id,
              goal_name: goal.goal_name,
              saved: goal.saved,
              target: goal.target,
              progress_percentage: goal.progress_percentage,
            }
          : null
      );
    } else {
      failures += 1;
    }

    if (txs.status === "fulfilled") {
      setTransactions(txs.value as Transaction[]);
    } else {
      failures += 1;
    }

    if (budgets.status === "fulfilled") {
      setBudgetCategories(
        Array.from(new Set((budgets.value as any[]).map((b) => b.category)))
      );
    }

    if (notifications.status === "fulfilled") {
      setUnreadCount(
        (notifications.value as any[]).filter((n) => n.status !== "read").length
      );
    }

    setLoadError(
      failures > 0
        ? "Some of your data couldn't be loaded. Pull down to refresh."
        : null
    );
    setLoading(false);
    setGoalsLoading(false);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadUser(), loadDashboardData()]);
    setRefreshing(false);
  };

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (isFocused) {
      loadDashboardData();
    }
  }, [isFocused, loadDashboardData]);

  const upgradeExplanation = async (transactionId: number) => {
    try {
      const result = await apiService.explainRoundup(transactionId);
      if (result.explanation_source !== "ai") return;
      setRoundupAlert((current) =>
        current && current.transactionId === transactionId
          ? { ...current, explanation: result.explanation, explanationSource: "ai" }
          : current
      );
    } catch {
      // Keeps factual sentence
    }
  };

  const handleSimulateBankTransaction = async () => {
    setSimulating(true);
    try {
      const res = await apiService.simulateBankTransaction();
      triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
      const what = `₹${formatINR(res.amount)} at ${res.merchant}`;
      const basis = `Simulated bank debit, modelled on your ${res.based_on_purchases} past purchase${
        res.based_on_purchases === 1 ? "" : "s"
      } there.`;

      if (res.roundup_applied && res.roundup_details?.success) {
        setRoundupAlert({
          amount: Number(res.roundup_details.roundup_amount || 0),
          newGoalAmount:
            res.roundup_details.new_goal_amount !== undefined
              ? Number(res.roundup_details.new_goal_amount)
              : undefined,
          explanation: res.roundup_details.explanation,
          explanationSource: res.roundup_details.explanation_source,
          transactionId: res.trans_id,
          note: `${what}. ${basis}`,
        });
        upgradeExplanation(res.trans_id);
      } else {
        Alert.alert(
          "Simulated bank transaction",
          `${what}. ${basis}\n\n${
            res.roundup_details?.reason ||
            (activeGoal ? "No round-up was applied." : "Set a savings goal to start rounding up.")
          }`
        );
      }
      await loadDashboardData();
    } catch (e: any) {
      if (e?.response?.status === 409) {
        Alert.alert("Nothing to base it on yet", getErrorMessage(e), [
          { text: "Not now", style: "cancel" },
          { text: "Import a statement", onPress: () => navigation.navigate("CSVUpload") },
        ]);
      } else {
        Alert.alert("Couldn't simulate", getErrorMessage(e));
      }
    } finally {
      setSimulating(false);
    }
  };

  const handlePurchaseLogged = async (response: LoggedPurchase) => {
    if (response.roundup_applied && response.roundup_details?.success) {
      const amt = Number(response.roundup_details.roundup_amount || 0);
      const explanation = response.roundup_details.explanation;
      const newGoalAmt =
        response.roundup_details.new_goal_amount !== undefined
          ? Number(response.roundup_details.new_goal_amount)
          : undefined;

      setRoundupAlert({
        amount: amt,
        newGoalAmount: newGoalAmt,
        explanation,
        explanationSource: response.roundup_details.explanation_source,
        transactionId: response.trans_id,
      });
      upgradeExplanation(response.trans_id);
    } else {
      Alert.alert(
        "Purchase logged",
        response.roundup_details?.reason ||
          (activeGoal
            ? "No round-up was applied to this purchase."
            : "Set a savings goal to start rounding up your purchases.")
      );
    }

    await loadDashboardData();
  };

  const formatINR = (val: number | null | undefined): string => {
    if (val === null || val === undefined) return "--";
    return new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      className="pt-2"
    >
      {/* Stitch Brand Header */}
      <Header
        title={`${greetingForHour(new Date().getHours())}${userName ? `, ${userName}` : ""}`}
        subtitle={
          activeGoal
            ? `Round-ups are going to “${activeGoal.goal_name}”`
            : "Set a goal to start saving"
        }
        showLogo
        logoSize={64}
        showNotification
        hasUnreadNotifications={unreadCount > 0}
        onNotificationPress={() => navigation.navigate("Notifications")}
        className="mb-2"
      />

      {loadError && (
        <Card variant="sage" padding="md" className="mb-3">
          <Text className="text-xs text-primary font-londrina">{loadError}</Text>
        </Card>
      )}

      {/* Main Stats Card: Total Auto-Saved & Active Goal */}
      <Card variant="default" padding="md" className="mb-3.5">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-xs font-londrina-light text-text-muted mb-0.5">
              Total auto-saved
            </Text>
            {loading && totalSaved === null ? (
              <Skeleton width={130} height={34} className="my-1" />
            ) : (
              <Text className="text-[32px] leading-[36px] text-primary font-londrina">
                ₹{formatINR(totalSaved)}
              </Text>
            )}
            <Text className="text-[13px] text-text-secondary font-londrina-light mt-0.5">
              {roundupCount !== null
                ? `from ${roundupCount} round-up${roundupCount === 1 ? "" : "s"}`
                : loading
                ? "Loading..."
                : "Unavailable"}
            </Text>
          </View>

          <View className="w-16 h-16 rounded-full bg-sage-light border-[1.5px] border-primary items-center justify-center">
            <CoinJarDuotone size={44} strokeColor="#144a32" />
          </View>
        </View>

        {/* Active Goal Progress Section */}
        <View className="mt-3.5 pt-3 border-t border-border-light">
          {goalsLoading ? (
            <View className="py-1.5">
              <Skeleton width="60%" height={14} className="mb-2" />
              <Skeleton width="100%" height={9} className="rounded-full" />
            </View>
          ) : activeGoal ? (
            <View>
              <View className="flex-row items-center justify-between mb-1.5">
                <View className="flex-row items-center flex-1 pr-2">
                  <View className="w-8 h-8 rounded-[10px] bg-sage-light border border-primary items-center justify-center mr-2">
                    <SproutDuotone size={18} strokeColor="#144a32" />
                  </View>
                  <Text
                    className="text-[17px] font-londrina text-primary flex-1"
                    numberOfLines={1}
                  >
                    {activeGoal.goal_name}
                  </Text>
                </View>
                <Text className="text-[13px] font-londrina text-text-secondary">
                  ₹{formatINR(activeGoal.saved)} / ₹{formatINR(activeGoal.target)}
                </Text>
              </View>

              {activeGoal.progress_percentage !== undefined ? (
                <View className="mt-1">
                  <ProgressBar
                    progress={activeGoal.progress_percentage}
                    height={9}
                    fillColor="bg-primary"
                    trackColor="bg-sage-tint"
                  />
                  <View className="flex-row justify-between items-center mt-1">
                    <Text className="text-xs font-londrina-light text-text-muted">
                      Active goal
                    </Text>
                    <Text className="text-xs font-londrina text-primary">
                      {Math.round(activeGoal.progress_percentage)}% saved
                    </Text>
                  </View>
                </View>
              ) : (
                <Skeleton width="100%" height={9} className="mt-1 rounded-full" />
              )}
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => navigation.navigate("GoalCreation")}
              className="flex-row items-center justify-between py-1"
              accessibilityRole="button"
              accessibilityLabel="Set your first savings goal"
            >
              <View>
                <Text className="text-[16px] font-londrina text-primary">
                  + Set your first savings goal
                </Text>
                <Text className="text-xs font-londrina-light text-text-muted mt-0.5">
                  Connect round-ups directly to what you care about
                </Text>
              </View>
              <ChevronRight size={16} color="#144a32" />
            </TouchableOpacity>
          )}
        </View>
      </Card>

      {/* AI Roundup Alert Banner */}
      {roundupAlert && (
        <Card variant="sage" padding="md" className="mb-3.5">
          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="text-xs font-londrina text-primary">
              Micro-savings automated!
            </Text>
            <TouchableOpacity
              onPress={() => setRoundupAlert(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text className="text-xs font-londrina text-text-secondary underline">
                Dismiss
              </Text>
            </TouchableOpacity>
          </View>

          {roundupAlert.note && (
            <Text className="text-xs font-londrina-light text-text-secondary mb-1">
              {roundupAlert.note}
            </Text>
          )}

          <Text className="text-[26px] font-londrina text-primary mb-0.5">
            +₹{formatINR(roundupAlert.amount)}
          </Text>

          {roundupAlert.newGoalAmount !== undefined && (
            <Text className="text-sm font-londrina text-primary mb-1">
              New Goal Balance: ₹{formatINR(roundupAlert.newGoalAmount)}
            </Text>
          )}

          {roundupAlert.explanation && (
            <Text className="text-xs text-text-secondary mt-0.5 font-londrina-light">
              {roundupAlert.explanationSource === "ai"
                ? `“${roundupAlert.explanation}”`
                : roundupAlert.explanation}
            </Text>
          )}
        </Card>
      )}

      {/* Sage Nudge Card (October Summary Palette) */}
      <TouchableOpacity
        onPress={() => {
          triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
          navigation.navigate("SubscriptionNegotiator");
        }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Thinking of buying something? Pause and see how it fits your goals."
        className="mb-3.5"
      >
        <Card variant="sage" padding="md" className="flex-row items-center justify-between">
          <View className="w-11 h-11 rounded-[14px] bg-surface border-[1.5px] border-primary items-center justify-center mr-3">
            <ShoppingBagDuotone size={22} strokeColor="#144a32" />
          </View>
          <View className="flex-1 pr-2">
            <Text className="text-[17px] font-londrina text-primary">
              Thinking of buying something?
            </Text>
            <Text className="text-[13px] font-londrina-light text-text-secondary mt-0.5">
              Pause and see how it fits your goals. →
            </Text>
          </View>
          <ChevronRight size={18} color="#144a32" />
        </Card>
      </TouchableOpacity>

      <LogPurchaseCard
        budgetCategories={budgetCategories}
        onLogged={handlePurchaseLogged}
      />

      <BankSandboxCard
        navigation={navigation}
        simulating={simulating}
        onSimulate={handleSimulateBankTransaction}
      />

      <RecentTransactionsCard
        loading={loading}
        transactions={transactions}
        onSeeAll={() => navigation.navigate("RoundupTracker")}
        onManage={() => navigation.navigate("Transactions")}
      />
    </ScreenContainer>
  );
};

export default HomeScreen;
