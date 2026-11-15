import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import { ShoppingCart, ChevronRight } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useAuth } from "../../hooks/useAuth";
import { useIsFocused } from "@react-navigation/native";
import { apiService, getErrorMessage } from "../../services/api";
import { ScreenContainer, Header, Card, ProgressBar, Skeleton, PottedPlantIcon } from "../../components/ui";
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
  const { logout } = useAuth();
  const isFocused = useIsFocused();

  // User info state
  const [userName, setUserName] = useState<string>("");

  // Loading & refresh states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Backend stats states (zero client-side math)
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

  // Transactions state
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Simulation form states
  const [budgetCategories, setBudgetCategories] = useState<string[]>([]);

  // Roundup alert modal / banner state
  const [roundupAlert, setRoundupAlert] = useState<{
    amount: number;
    newGoalAmount?: number;
    explanation?: string;
    explanationSource?: "ai" | "template";
    transactionId?: number;
    note?: string;
  } | null>(null);
  const [simulating, setSimulating] = useState(false);

  // Load user profile name
  const loadUser = useCallback(async () => {
    try {
      const user = await apiService.getCurrentUser();
      if (user && user.full_name) {
        const firstName = user.full_name.trim().split(" ")[0];
        setUserName(firstName);
      }
    } catch {
      // Name stays blank; the greeting simply omits it
    }
  }, []);

  // Load stats, goals, transactions, categories & unread count from backend.
  // Each piece loads independently so one failure doesn't blank the dashboard.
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
      // Round-ups go to the oldest active goal — the list is oldest-first.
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

  // Load on mount and refetch whenever the screen regains focus
  useEffect(() => {
    if (isFocused) {
      loadDashboardData();
    }
  }, [isFocused, loadDashboardData]);

  // The banner shows an instant factual sentence. Ask for the AI's version in the
  // background and swap it in only if it arrives for the same banner.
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
      // The factual sentence stays; nothing to report.
    }
  };

  // Sandbox: ask the backend for the next transaction a bank feed might deliver,
  // based on this student's own imported history. It goes through the normal
  // round-up / budget pipeline and is stored as "Simulated".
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

  // A purchase was recorded by LogPurchaseCard: show the round-up banner (or why
  // there wasn't one) and refresh the totals from the backend.
  const handlePurchaseLogged = async (response: LoggedPurchase) => {
    if (response.roundup_applied && response.roundup_details?.success) {
      const amt = Number(response.roundup_details.roundup_amount || 0);
      const explanation = response.roundup_details.explanation;
      const newGoalAmt = response.roundup_details.new_goal_amount !== undefined
        ? Number(response.roundup_details.new_goal_amount)
        : undefined;

      setRoundupAlert({
        amount: amt,
        newGoalAmount: newGoalAmt,
        explanation: explanation,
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

    // Refresh stats from backend to update totals without client-side calculation
    await loadDashboardData();
  };

  // Helper formatting for currency (zero arithmetic, string formatting only)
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
      {/* Top Header with Brand and Notification Bell */}
      <Header
        title={`${greetingForHour(new Date().getHours())}${userName ? `, ${userName}` : ""} 👋`}
        subtitle={
          activeGoal
            ? `Round-ups are going to “${activeGoal.goal_name}”`
            : "Set a goal to start saving"
        }
        showLogo
        showNotification
        hasUnreadNotifications={unreadCount > 0}
        onNotificationPress={() => navigation.navigate("Notifications")}
        className="px-0 mb-2"
      />

      {loadError && (
        <Card variant="peach" padding="md" className="mb-3">
          <Text className="text-xs text-text-secondary font-sans">{loadError}</Text>
        </Card>
      )}

      {/* Main Stats Card: Total Auto-Saved & Active Goal */}
      <Card variant="default" padding="none" className="mb-4 shadow-card-elevated">
        <View className="p-4.5 bg-surface">
          {/* Top Row: Total Auto-Saved with Plant Motif */}
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1">
                Total Auto-Saved
              </Text>
              {loading && totalSaved === null ? (
                <Skeleton width={130} height={32} className="my-1" />
              ) : (
                <Text className="text-3xl font-extrabold text-primary font-sans tracking-tight">
                  ₹{formatINR(totalSaved)}
                </Text>
              )}
              <Text className="text-xs text-text-muted mt-1 font-sans">
                {roundupCount !== null
                  ? `From ${roundupCount} round-up${roundupCount === 1 ? "" : "s"}`
                  : loading
                  ? "Loading..."
                  : "Unavailable"}
              </Text>
            </View>

            {/* Plant Motif Illustration */}
            <View className="w-14 h-14 rounded-full bg-sage-light items-center justify-center border border-border">
              <PottedPlantIcon size={34} />
            </View>
          </View>

          {/* Goal Progress Section */}
          <View className="mt-4 pt-3.5 border-t border-border-light">
            {goalsLoading ? (
              <View className="py-2">
                <Skeleton width="60%" height={14} className="mb-2" />
                <Skeleton width="100%" height={8} className="rounded-full" />
              </View>
            ) : activeGoal ? (
              <View>
                <View className="flex-row justify-between items-center mb-1.5">
                  <View className="flex-row items-center flex-1 pr-2">
                    <Text
                      className="text-xs font-bold text-text-primary font-sans"
                      numberOfLines={1}
                    >
                      🎯 {activeGoal.goal_name}
                    </Text>
                  </View>
                  <Text className="text-xs font-semibold text-text-secondary font-sans">
                    ₹{formatINR(activeGoal.saved)} / ₹{formatINR(activeGoal.target)}
                  </Text>
                </View>

                {/* Progress bar uses backend progress_percentage (never computed client-side) */}
                {activeGoal.progress_percentage !== undefined ? (
                  <View className="mt-1">
                    <ProgressBar
                      progress={activeGoal.progress_percentage}
                      height={7}
                      fillColor="bg-primary"
                      trackColor="bg-cream"
                    />
                    <View className="flex-row justify-between items-center mt-1">
                      <Text className="text-[11px] text-text-muted font-medium">
                        Goal progress
                      </Text>
                      <Text className="text-[11px] font-bold text-primary">
                        {Math.round(activeGoal.progress_percentage)}%
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Skeleton width="100%" height={7} className="mt-1 rounded-full" />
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
                  <Text className="text-xs font-bold text-primary">
                    + Set your first savings goal
                  </Text>
                  <Text className="text-[11px] text-text-muted mt-0.5">
                    Connect round-ups directly to what you care about
                  </Text>
                </View>
                <ChevronRight size={16} color="#144a32" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Card>

      {/* AI Roundup Alert Banner (Displays after purchase simulation) */}
      {roundupAlert && (
        <Card variant="sage" padding="md" className="mb-4">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-xs font-bold text-primary tracking-wide">
              🎉 Micro-savings automated!
            </Text>
            <TouchableOpacity
              onPress={() => setRoundupAlert(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text className="text-xs font-semibold text-text-secondary">
                Dismiss
              </Text>
            </TouchableOpacity>
          </View>

          {roundupAlert.note && (
            <Text className="text-[11px] text-text-secondary font-sans mb-1">
              {roundupAlert.note}
            </Text>
          )}

          <Text className="text-2xl font-black text-primary font-sans mb-1">
            +₹{formatINR(roundupAlert.amount)}
          </Text>

          {/* New goal amount strictly from backend */}
          {roundupAlert.newGoalAmount !== undefined && (
            <Text className="text-xs font-bold text-text-primary mb-1">
              New Goal Balance: ₹{formatINR(roundupAlert.newGoalAmount)}
            </Text>
          )}

          {roundupAlert.explanation && (
            <Text
              className={`text-xs text-text-secondary mt-1 font-sans ${
                roundupAlert.explanationSource === "ai" ? "italic" : ""
              }`}
            >
              {roundupAlert.explanationSource === "ai"
                ? `“${roundupAlert.explanation}”`
                : roundupAlert.explanation}
            </Text>
          )}
        </Card>
      )}

      {/* Peach AI Nudge Card */}
      <TouchableOpacity
        onPress={() => {
          triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
          navigation.navigate("SubscriptionNegotiator");
        }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Thinking of buying something? Pause and see how it fits your goals."
        className="mb-4"
      >
        <Card variant="nudge" padding="md" className="flex-row items-center justify-between">
          <View className="w-10 h-10 rounded-full bg-nudge-border/50 items-center justify-center mr-3">
            <ShoppingCart size={18} color="#9a3412" />
          </View>
          <View className="flex-1 pr-2">
            <Text className="text-xs font-bold text-nudge-text font-sans uppercase tracking-wider">
              Thinking of buying something?
            </Text>
            <Text className="text-xs text-text font-medium mt-0.5">
              Pause and see how it fits your goals. →
            </Text>
          </View>
          <ChevronRight size={18} color="#9a3412" />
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
