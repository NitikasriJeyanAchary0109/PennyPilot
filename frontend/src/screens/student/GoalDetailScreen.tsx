import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import {
  ArrowLeft,
  Target,
  Calendar,
  Sparkles,
  ShieldAlert,
  Clock,
  Pencil,
  Trash2,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { Alert, confirmAction } from "../../utils/dialogs";
import {
  ScreenContainer,
  Card,
  ProgressBar,
  Button,
  Input,
  Skeleton,
  EmptyState,
} from "../../components/ui";

interface GoalDetailData {
  goal_id: number;
  user_id?: number;
  goal_name: string;
  saved: number;
  target: number;
  deadline?: string;
  progress_percentage?: number;
  projected_completion_date?: string;
}

export const GoalDetailScreen = ({ route, navigation }: { route: any; navigation: any }) => {
  const paramGoal = route?.params?.goal;
  const goalId = paramGoal?.goal_id || paramGoal?.id || route?.params?.goalId;

  const [goal, setGoal] = useState<GoalDetailData | null>(paramGoal || null);
  const [forecast, setForecast] = useState<any>(null);
  const [feasibility, setFeasibility] = useState<{
    status: "ahead" | "on-track" | "behind";
    required_weekly_savings: string;
    current_weekly_savings_rate?: string;
  } | null>(null);
  const [loading, setLoading] = useState(!paramGoal);
  const [loadingForecast, setLoadingForecast] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editName, setEditName] = useState("");
  const [editTarget, setEditTarget] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const loadData = useCallback(async () => {
    if (!goalId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const goalData = await apiService.getGoalById(goalId);
      setGoal(goalData);

      // Only goals with a target date have a weekly requirement; others skip it.
      setFeasibility(null);
      apiService
        .getGoalFeasibility(goalId)
        .then(setFeasibility)
        .catch(() => undefined);

      setLoadingForecast(true);
      try {
        const forecastData = await apiService.getGoalForecast(goalId);
        setForecast(forecastData);
      } catch (err) {
        console.warn("Forecast fetch error:", err);
      } finally {
        setLoadingForecast(false);
      }
    } catch (err: any) {
      console.warn("Failed to load goal details:", err?.message);
    } finally {
      setLoading(false);
    }
  }, [goalId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const startEditing = () => {
    if (!goal) return;
    triggerHaptic();
    setEditName(goal.goal_name);
    setEditTarget(String(goal.target));
    setEditDate(goal.deadline ? goal.deadline.slice(0, 10) : "");
    setEditError(null);
    setEditing(true);
  };

  const saveEdits = async () => {
    if (!goal) return;
    const name = editName.trim();
    const target = Number(editTarget);
    if (!name) return setEditError("Give the goal a name.");
    if (!Number.isFinite(target) || target <= 0) {
      return setEditError("The target must be more than ₹0.");
    }
    if (editDate && !/^\d{4}-\d{2}-\d{2}$/.test(editDate.trim())) {
      return setEditError("Use the date format YYYY-MM-DD, or leave it empty.");
    }
    setEditError(null);
    setSaving(true);
    try {
      const data: { goal_name: string; target: number; deadline?: string } = {
        goal_name: name,
        target,
      };
      if (editDate.trim()) data.deadline = editDate.trim();
      const updated = await apiService.updateGoal(goal.goal_id, data);
      setGoal({ ...goal, ...updated });
      setEditing(false);
      await loadData();
    } catch (e: any) {
      setEditError(getErrorMessage(e, "Couldn't save your changes."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!goal) return;
    triggerHaptic();
    const hasSavings = goal.saved > 0;
    const ok = await confirmAction(
      "Delete this goal?",
      hasSavings
        ? `₹${formatINR(goal.saved)} saved in "${goal.goal_name}" will move back to your general savings. Future round-ups go to your next goal.`
        : `"${goal.goal_name}" will be removed.`,
      "Delete goal"
    );
    if (!ok) return;
    try {
      await apiService.deleteGoal(goal.goal_id, hasSavings);
      navigation.navigate("Goals");
    } catch (e: any) {
      Alert.alert("Couldn't delete the goal", getErrorMessage(e, "Please try again."));
    }
  };

  const formatINR = (val: number): string => {
    return new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  if (!goalId && !goal) {
    return (
      <ScreenContainer className="pt-4">
        <EmptyState
          title="No Goal Selected"
          description="Pick a savings goal from the Goals tab."
          actionTitle="View Goals"
          onAction={() => navigation.navigate("Goals")}
          icon={<Target size={32} color="#144a32" />}
        />
      </ScreenContainer>
    );
  }

  const formattedDeadline = goal?.deadline
    ? new Date(goal.deadline).toLocaleDateString("en-IN", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "No target date set";

  const formattedProjected = goal?.projected_completion_date
    ? new Date(goal.projected_completion_date).toLocaleDateString("en-IN", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : forecast?.forecast_date
    ? new Date(forecast.forecast_date).toLocaleDateString("en-IN", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      className="pt-2 pb-8"
    >
      {/* Top Navigation Row */}
      <View className="flex-row items-center justify-between mb-4">
        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            navigation.goBack();
          }}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          className="w-10 h-10 rounded-full bg-white border border-border items-center justify-center shadow-card"
          accessibilityRole="button"
          accessibilityLabel="Back to goals"
        >
          <ArrowLeft size={20} color="#144a32" />
        </TouchableOpacity>
        <Text className="text-base font-bold text-text-primary font-sans">
          Goal Overview
        </Text>
        <View className="w-10" />
      </View>

      {loading && !goal ? (
        <View className="space-y-4 py-4">
          <Skeleton width="100%" height={220} className="rounded-card mb-4" />
          <Skeleton width="100%" height={140} className="rounded-card mb-4" />
          <Skeleton width="100%" height={100} className="rounded-card" />
        </View>
      ) : goal ? (
        <View className="space-y-4">
          {/* Main Hero Goal Card */}
          <Card variant="forest" padding="lg" className="shadow-card mb-4">
            <View className="flex-row items-center mb-3">
              <View className="w-10 h-10 rounded-full bg-sage-light items-center justify-center mr-3 border border-border">
                <Target size={20} color="#144a32" />
              </View>
              <View className="flex-1">
                <Text
                  className="text-xl font-bold text-white font-sans"
                  numberOfLines={1}
                >
                  {goal.goal_name}
                </Text>
                <Text className="text-xs text-sage-light font-sans mt-0.5">
                  Automated Savings Goal
                </Text>
              </View>
            </View>

            {/* Figures Grid */}
            <View className="flex-row justify-between items-end my-3 pt-2 border-t border-white/10">
              <View>
                <Text className="text-[11px] font-semibold text-sage-light uppercase tracking-wider font-sans">
                  Saved So Far
                </Text>
                <Text className="text-2xl font-bold text-white font-sans mt-0.5">
                  ₹{formatINR(goal.saved)}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-[11px] font-semibold text-sage-light uppercase tracking-wider font-sans">
                  Target Amount
                </Text>
                <Text className="text-lg font-bold text-gold font-sans mt-0.5">
                  ₹{formatINR(goal.target)}
                </Text>
              </View>
            </View>

            {/* Progress bar using server percentage */}
            {goal.progress_percentage !== undefined && (
              <View className="mt-2">
                <ProgressBar
                  progress={goal.progress_percentage}
                  height={8}
                  fillColor="bg-gold"
                  trackColor="bg-white/20"
                />
                <View className="flex-row justify-between items-center mt-2">
                  <Text className="text-xs font-bold text-white font-sans">
                    {Math.round(goal.progress_percentage)}% completed
                  </Text>
                  {formattedDeadline && (
                    <Text className="text-xs text-sage-light font-sans">
                      Target: {formattedDeadline}
                    </Text>
                  )}
                </View>
              </View>
            )}
          </Card>

          {/* Edit / delete */}
          <Card variant="default" padding="md" className="shadow-card mb-4">
            {editing ? (
              <View>
                <Text className="text-xs font-bold text-text-muted uppercase tracking-wider font-sans mb-3">
                  Edit goal
                </Text>
                <Input
                  label="Goal name"
                  value={editName}
                  onChangeText={setEditName}
                  maxLength={100}
                />
                <Input
                  label="Target amount (₹)"
                  value={editTarget}
                  onChangeText={setEditTarget}
                  keyboardType="decimal-pad"
                />
                <Input
                  label="Target date (optional)"
                  value={editDate}
                  onChangeText={setEditDate}
                  placeholder="YYYY-MM-DD"
                  helperText="Must be a future date."
                  autoCapitalize="none"
                />
                {editError && (
                  <Text className="text-xs text-danger font-sans mb-3" accessibilityRole="alert">
                    {editError}
                  </Text>
                )}
                <Button title="Save changes" onPress={saveEdits} loading={saving} />
                <Button
                  title="Cancel"
                  variant="ghost"
                  onPress={() => setEditing(false)}
                  disabled={saving}
                  className="mt-2"
                />
              </View>
            ) : (
              <View className="flex-row">
                <TouchableOpacity
                  onPress={startEditing}
                  activeOpacity={0.8}
                  className="flex-1 flex-row items-center justify-center py-2.5 mr-2 rounded-xl bg-sage-light border border-border"
                  accessibilityRole="button"
                  accessibilityLabel="Edit this goal"
                >
                  <Pencil size={14} color="#144a32" />
                  <Text className="text-xs font-bold text-primary font-sans ml-1.5">Edit goal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleDelete}
                  activeOpacity={0.8}
                  className="flex-1 flex-row items-center justify-center py-2.5 rounded-xl bg-danger-light border border-danger/30"
                  accessibilityRole="button"
                  accessibilityLabel="Delete this goal"
                >
                  <Trash2 size={14} color="#b3261e" />
                  <Text className="text-xs font-bold text-danger font-sans ml-1.5">Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </Card>

          {/* Goal Milestones & Dates */}
          <Card variant="default" padding="md" className="shadow-card mb-4">
            <Text className="text-xs font-bold text-text-muted uppercase tracking-wider font-sans mb-3">
              Timeline & Forecast
            </Text>

            <View className="space-y-3">
              <View className="flex-row items-center justify-between py-2 border-b border-border/50">
                <View className="flex-row items-center">
                  <Calendar size={16} color="#666e69" className="mr-2.5" />
                  <Text className="text-xs font-medium text-text-secondary font-sans ml-2">
                    Target Date
                  </Text>
                </View>
                <Text className="text-xs font-bold text-text-primary font-sans">
                  {formattedDeadline}
                </Text>
              </View>

              <View className="flex-row items-center justify-between py-2 border-b border-border/50">
                <View className="flex-row items-center shrink-0">
                  <Clock size={16} color="#144a32" className="mr-2.5" />
                  <Text className="text-xs font-medium text-text-secondary font-sans ml-2">
                    Projected Completion
                  </Text>
                </View>
                <Text
                  className={`flex-1 text-right ml-4 text-xs font-bold font-sans ${
                    formattedProjected ? "text-primary" : "text-text-muted"
                  }`}
                >
                  {formattedProjected ??
                    "Not enough recent savings to project"}
                </Text>
              </View>
            </View>
          </Card>

          {feasibility && (
            <Card variant="default" padding="md" className="shadow-card mb-4">
              <Text className="text-xs font-bold text-text-muted uppercase tracking-wider font-sans mb-2">
                Are you on track?
              </Text>
              <Text className="text-sm font-bold text-text-primary font-sans">
                {feasibility.status === "ahead"
                  ? "You're ahead of schedule"
                  : feasibility.status === "on-track"
                  ? "You're on track"
                  : "You're behind schedule"}
              </Text>
              <Text className="text-xs text-text-secondary font-sans mt-1 leading-relaxed">
                To reach this goal by your target date you need to save about ₹
                {feasibility.required_weekly_savings} a week
                {feasibility.current_weekly_savings_rate
                  ? `; over the last 30 days you've been saving about ₹${feasibility.current_weekly_savings_rate} a week.`
                  : "."}
              </Text>
            </Card>
          )}

          {/* AI Savings Engine Insight */}
          <Card variant="peach" padding="md" className="shadow-card mb-4">
            <View className="flex-row items-center mb-2">
              <Sparkles size={18} color="#856529" className="mr-2" />
              <Text className="text-sm font-bold text-text-primary font-sans ml-1.5">
                In plain words
              </Text>
            </View>
            {loadingForecast ? (
              <Skeleton width="100%" height={40} className="rounded-card" />
            ) : forecast?.narrative ? (
              <Text className="text-xs text-text-secondary font-sans leading-relaxed">
                {forecast.narrative}
              </Text>
            ) : (
              <Text className="text-xs text-text-secondary font-sans leading-relaxed">
                A narrative forecast isn't available right now. Your projected date above is calculated from your last 30 days of savings.
              </Text>
            )}
          </Card>

          {/* Emergency Safety Net Box */}
          <Card variant="default" padding="md" className="shadow-card border-danger/20 mb-4">
            <View className="flex-row items-start">
              <View className="w-9 h-9 rounded-full bg-danger-light items-center justify-center mr-3 mt-0.5">
                <ShieldAlert size={18} color="#b3261e" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-text-primary font-sans">
                  Need emergency access?
                </Text>
                <Text className="text-xs text-text-secondary font-sans mt-1 leading-relaxed">
                  Life happens. You can release money from this goal at any time — Penny Pilot records it, so your balance and history stay accurate. (Moving the money in your bank is up to you.)
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic();
                    navigation.navigate("EmergencyWithdrawal", {
                      goalId: goal.goal_id,
                      goalName: goal.goal_name,
                      savedAmount: goal.saved,
                    });
                  }}
                  activeOpacity={0.8}
                  className="mt-3 self-start px-3.5 py-2 rounded-xl bg-danger-light border border-danger/30"
                  accessibilityRole="button"
                  accessibilityLabel="Request emergency withdrawal"
                >
                  <Text className="text-xs font-bold text-danger font-sans">
                    Emergency Withdrawal →
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        </View>
      ) : null}
    </ScreenContainer>
  );
};

export default GoalDetailScreen;
