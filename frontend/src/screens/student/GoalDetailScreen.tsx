import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import {
  Target,
  Calendar,
  Sparkles,
  ShieldAlert,
  Clock,
  Pencil,
  Trash2,
  Plus,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { Alert, confirmAction } from "../../utils/dialogs";
import {
  ScreenContainer,
  Header,
  Card,
  ProgressBar,
  Button,
  Input,
  Skeleton,
  EmptyState,
  SproutDuotone,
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
  const [addMoneyOpen, setAddMoneyOpen] = useState(false);
  const [addAmount, setAddAmount] = useState("");
  const [addingMoney, setAddingMoney] = useState(false);
  const [addMoneyError, setAddMoneyError] = useState<string | null>(null);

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
      const data: { goal_name: string; target: number; deadline?: string | null } = {
        goal_name: name,
        target,
        deadline: editDate.trim() || null,
      };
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

  const handleAddMoney = async () => {
    if (!goal) return;
    const numeric = parseFloat(addAmount.trim());
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setAddMoneyError("Enter an amount greater than ₹0.");
      return;
    }
    setAddMoneyError(null);
    setAddingMoney(true);
    try {
      await apiService.manualSave({ amount: numeric, goal_id: goal.goal_id });
      triggerHaptic();
      setAddAmount("");
      setAddMoneyOpen(false);
      await loadData();
    } catch (e: any) {
      setAddMoneyError(getErrorMessage(e, "Couldn't add savings to this goal."));
    } finally {
      setAddingMoney(false);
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
      className="pt-2"
    >
      <Header
        title="Goal Overview"
        subtitle="Track progress & top up anytime"
        onBack={() => {
          triggerHaptic();
          navigation.goBack();
        }}
        backLabel="Back to goals"
        showLogo
        logoSize={60}
        showNotification={false}
        className="mb-2"
      />

      {loading && !goal ? (
        <View className="gap-3.5 py-2">
          <Skeleton width="100%" height={180} className="rounded-[18px]" />
          <Skeleton width="100%" height={120} className="rounded-[18px]" />
          <Skeleton width="100%" height={100} className="rounded-[18px]" />
        </View>
      ) : goal ? (
        <View className="gap-3.5">
          {/* Stitch White Goal Overview Card */}
          <Card variant="default" padding="md">
            <View className="flex-row items-center mb-3">
              <View className="w-11 h-11 rounded-[14px] bg-sage-light border-[1.5px] border-primary items-center justify-center mr-3">
                <SproutDuotone size={22} strokeColor="#144a32" />
              </View>
              <View className="flex-1">
                <Text className="text-[22px] font-londrina text-primary" numberOfLines={1}>
                  {goal.goal_name}
                </Text>
                <Text className="text-xs text-text-muted font-londrina-light">
                  Automated Savings Goal
                </Text>
              </View>
            </View>

            <View className="flex-row justify-between items-end my-2 pt-2.5 border-t border-border-light">
              <View>
                <Text className="text-xs font-londrina-light text-text-muted">
                  Saved So Far
                </Text>
                <Text className="text-[28px] font-londrina text-primary">
                  ₹{formatINR(goal.saved)}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-xs font-londrina-light text-text-muted">
                  Target Amount
                </Text>
                <Text className="text-[19px] font-londrina text-text-secondary">
                  ₹{formatINR(goal.target)}
                </Text>
              </View>
            </View>

            {goal.progress_percentage !== undefined && (
              <View className="mt-1">
                <ProgressBar
                  progress={goal.progress_percentage}
                  height={9}
                  fillColor="bg-primary"
                  trackColor="bg-sage-tint"
                />
                <View className="flex-row justify-between items-center mt-1.5">
                  <Text className="text-xs font-londrina text-primary">
                    {Math.round(goal.progress_percentage)}% completed
                  </Text>
                  <Text className="text-xs text-text-muted font-londrina-light">
                    Target: {formattedDeadline}
                  </Text>
                </View>
              </View>
            )}
          </Card>

          {/* Deposit / Edit / Delete Card */}
          <Card variant="default" padding="md">
            {editing ? (
              <View>
                <Text className="text-[17px] font-londrina text-primary mb-2.5">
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
                  helperText="Future date (YYYY-MM-DD). Leave empty to remove target date."
                  autoCapitalize="none"
                />
                {editError && (
                  <Text className="text-xs text-danger font-londrina mb-2" accessibilityRole="alert">
                    {editError}
                  </Text>
                )}
                <Button title="Save changes" onPress={saveEdits} loading={saving} />
                <Button
                  title="Cancel"
                  variant="ghost"
                  onPress={() => setEditing(false)}
                  disabled={saving}
                  className="mt-1.5"
                />
              </View>
            ) : (
              <View>
                <View className="flex-row gap-2">
                  <TouchableOpacity
                    onPress={() => {
                      triggerHaptic();
                      setAddMoneyError(null);
                      setAddMoneyOpen((v) => !v);
                    }}
                    activeOpacity={0.8}
                    className="flex-1 flex-row items-center justify-center py-2.5 rounded-[14px] bg-primary border border-primary"
                    accessibilityRole="button"
                    accessibilityLabel="Add money to this goal"
                  >
                    <Plus size={14} color="#ffffff" />
                    <Text className="text-xs font-londrina text-white ml-1">Add money</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={startEditing}
                    activeOpacity={0.8}
                    className="flex-1 flex-row items-center justify-center py-2.5 rounded-[14px] bg-sage-light border border-primary"
                    accessibilityRole="button"
                    accessibilityLabel="Edit this goal"
                  >
                    <Pencil size={13} color="#144a32" />
                    <Text className="text-xs font-londrina text-primary ml-1.5">Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleDelete}
                    activeOpacity={0.8}
                    className="flex-1 flex-row items-center justify-center py-2.5 rounded-[14px] bg-danger-light border border-danger"
                    accessibilityRole="button"
                    accessibilityLabel="Delete this goal"
                  >
                    <Trash2 size={13} color="#ba1a1a" />
                    <Text className="text-xs font-londrina text-danger ml-1.5">Delete</Text>
                  </TouchableOpacity>
                </View>

                {addMoneyOpen && (
                  <View className="mt-3 pt-3 border-t border-border-light">
                    <Input
                      label="Manual deposit amount (₹)"
                      value={addAmount}
                      onChangeText={(val) => {
                        setAddAmount(val.replace(/[^0-9.]/g, ""));
                        if (addMoneyError) setAddMoneyError(null);
                      }}
                      placeholder="e.g. 500"
                      keyboardType="decimal-pad"
                    />
                    {addMoneyError && (
                      <Text className="text-xs text-danger font-londrina mb-2" accessibilityRole="alert">
                        {addMoneyError}
                      </Text>
                    )}
                    <View className="flex-row gap-2">
                      <Button
                        title="Add deposit"
                        onPress={handleAddMoney}
                        loading={addingMoney}
                        className="flex-1"
                      />
                      <Button
                        title="Cancel"
                        variant="ghost"
                        fullWidth={false}
                        onPress={() => {
                          setAddMoneyOpen(false);
                          setAddAmount("");
                          setAddMoneyError(null);
                        }}
                        disabled={addingMoney}
                      />
                    </View>
                  </View>
                )}
              </View>
            )}
          </Card>

          {/* Timeline & Forecast */}
          <Card variant="default" padding="md">
            <Text className="text-[17px] font-londrina text-primary mb-2">
              Timeline & Forecast
            </Text>

            <View className="flex-row items-center justify-between py-2 border-b border-border-light">
              <View className="flex-row items-center">
                <Calendar size={15} color="#6b726c" />
                <Text className="text-xs text-text-secondary font-londrina-light ml-2">
                  Target Date
                </Text>
              </View>
              <Text className="text-xs font-londrina text-primary">
                {formattedDeadline}
              </Text>
            </View>

            <View className="flex-row items-center justify-between py-2">
              <View className="flex-row items-center shrink-0">
                <Clock size={15} color="#144a32" />
                <Text className="text-xs text-text-secondary font-londrina-light ml-2">
                  Projected Completion
                </Text>
              </View>
              <Text
                className={`flex-1 text-right ml-4 text-xs font-londrina ${
                  formattedProjected ? "text-primary" : "text-text-muted"
                }`}
              >
                {formattedProjected ?? "Not enough recent savings to project"}
              </Text>
            </View>
          </Card>

          {feasibility && (
            <Card variant="default" padding="md">
              <Text className="text-xs font-londrina-light text-text-muted mb-1">
                Are you on track?
              </Text>
              <Text className="text-[18px] font-londrina text-primary">
                {feasibility.status === "ahead"
                  ? "You're ahead of schedule"
                  : feasibility.status === "on-track"
                  ? "You're on track"
                  : "You're behind schedule"}
              </Text>
              <Text className="text-xs text-text-secondary font-londrina-light mt-1 leading-snug">
                To reach this goal by your target date you need to save about ₹
                {feasibility.required_weekly_savings} a week
                {feasibility.current_weekly_savings_rate
                  ? `; over the last 30 days you've been saving about ₹${feasibility.current_weekly_savings_rate} a week.`
                  : "."}
              </Text>
            </Card>
          )}

          {/* Sage Insight Card */}
          <Card variant="sage" padding="md">
            <View className="flex-row items-center mb-1.5">
              <Sparkles size={16} color="#144a32" />
              <Text className="text-[17px] font-londrina text-primary ml-1.5">
                In plain words
              </Text>
            </View>
            {loadingForecast ? (
              <Skeleton width="100%" height={40} className="rounded-[12px]" />
            ) : forecast?.narrative ? (
              <Text className="text-xs text-primary font-londrina-light leading-snug">
                {forecast.narrative}
              </Text>
            ) : (
              <Text className="text-xs text-primary font-londrina-light leading-snug">
                A narrative forecast isn't available right now. Your projected date above is calculated from your last 30 days of savings.
              </Text>
            )}
          </Card>

          {/* Emergency Withdrawal Box */}
          <Card variant="default" padding="md">
            <View className="flex-row items-start">
              <View className="w-9 h-9 rounded-full bg-sage-light border border-primary items-center justify-center mr-3">
                <ShieldAlert size={17} color="#144a32" />
              </View>
              <View className="flex-1">
                <Text className="text-[16px] font-londrina text-primary">
                  Need emergency access?
                </Text>
                <Text className="text-xs text-text-muted font-londrina-light mt-0.5 leading-snug">
                  Life happens. Release money from this goal at any time — Penny Pilot records it so your balance stays accurate.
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
                  className="mt-2.5 self-start px-3.5 py-2 rounded-full bg-sage-light border border-primary"
                  accessibilityRole="button"
                  accessibilityLabel="Request emergency withdrawal"
                >
                  <Text className="text-xs font-londrina text-primary">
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
