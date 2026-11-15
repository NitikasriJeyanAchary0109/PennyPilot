import React, { useState, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Target, Plus, ChevronRight, Calendar } from "lucide-react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  Header,
  Card,
  ProgressBar,
  Skeleton,
  EmptyState,
  Button,
} from "../../components/ui";

interface GoalItem {
  goal_id: number;
  goal_name: string;
  saved: number;
  target: number;
  deadline?: string;
  status?: string;
  progress_percentage?: number;
}

/**
 * The goal the backend sends round-ups to: the oldest active one
 * (ledger.pick_roundup_goal). The list arrives in that same order.
 */
const roundupGoalIdOf = (goals: GoalItem[]): number | undefined =>
  goals.find((g) => g.status === "active")?.goal_id;

export const GoalsScreen = () => {
  const navigation = useNavigation<any>();
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const loadGoals = useCallback(async () => {
    try {
      setLoading(true);
      // The list endpoint already includes the backend-computed progress_percentage.
      const rawGoals = await apiService.getGoals();
      setGoals(Array.isArray(rawGoals) ? rawGoals : []);
      setError(null);
    } catch (e: any) {
      console.warn("Failed to load goals:", e?.message);
      setError(getErrorMessage(e, "Couldn't load your goals."));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadGoals();
    }, [loadGoals])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadGoals();
    setRefreshing(false);
  };

  const roundupGoalId = roundupGoalIdOf(goals);

  const formatINR = (val: number): string => {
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
      {/* Brand Header */}
      <Header
        title="Goals"
        subtitle="What your round-ups are saving toward"
        showLogo
        showNotification={false}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              triggerHaptic();
              navigation.navigate("GoalCreation");
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="w-10 h-10 rounded-full bg-primary items-center justify-center shadow-button"
            accessibilityRole="button"
            accessibilityLabel="Create a new savings goal"
          >
            <Plus size={20} color="#ffffff" />
          </TouchableOpacity>
        }
        className="px-0 mb-3"
      />

      {error && (
        <Card variant="peach" padding="md" className="mb-3">
          <Text className="text-xs text-text-secondary font-sans">{error}</Text>
        </Card>
      )}

      {loading && goals.length === 0 ? (
        <View className="py-4 space-y-4">
          <Skeleton width="100%" height={120} className="rounded-card mb-3" />
          <Skeleton width="100%" height={120} className="rounded-card mb-3" />
          <Skeleton width="100%" height={120} className="rounded-card" />
        </View>
      ) : goals.length === 0 && !error ? (
        <Card variant="default" padding="lg" className="my-6 shadow-card">
          <EmptyState
            title="No goals yet"
            description="Set your first savings goal and Penny Pilot will round up each purchase toward it."
            actionTitle="Create a goal →"
            onAction={() => {
              triggerHaptic();
              navigation.navigate("GoalCreation");
            }}
            icon={<Target size={32} color="#144a32" />}
          />
        </Card>
      ) : goals.length === 0 ? null : (
        <View className="mb-6 space-y-3.5">
          {goals.map((goal, idx) => {
            const isRoundupGoal = goal.goal_id === roundupGoalId;
            const isCompleted = goal.status === "completed";
            const deadlineStr = goal.deadline
              ? new Date(goal.deadline).toLocaleDateString("en-IN", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : null;

            return (
              <TouchableOpacity
                key={goal.goal_id || idx}
                onPress={() => {
                  triggerHaptic();
                  navigation.navigate("GoalDetail", { goal });
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`${goal.goal_name}, saved ₹${formatINR(goal.saved)} of ₹${formatINR(goal.target)}`}
                className="mb-3.5"
              >
                <Card variant="default" padding="md" className="shadow-card">
                  {/* Top Row: Icon, Title & Target */}
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-10 h-10 rounded-full bg-sage-light items-center justify-center mr-3 border border-border">
                        <Target size={18} color="#144a32" />
                      </View>
                      <View className="flex-1">
                        <Text
                          className="text-base font-bold text-text-primary font-sans"
                          numberOfLines={1}
                        >
                          {goal.goal_name}
                        </Text>
                        {(isRoundupGoal || isCompleted) && (
                          <View className="flex-row mt-1">
                            <View
                              className={`px-2 py-0.5 rounded-full ${
                                isCompleted ? "bg-gold-light" : "bg-primary-tint"
                              }`}
                            >
                              <Text
                                className={`text-[10px] font-bold font-sans ${
                                  isCompleted ? "text-gold-text" : "text-primary"
                                }`}
                              >
                                {isCompleted ? "Reached" : "Receiving round-ups"}
                              </Text>
                            </View>
                          </View>
                        )}
                        {deadlineStr && (
                          <View className="flex-row items-center mt-0.5">
                            <Calendar size={11} color="#666e69" />
                            <Text className="text-[11px] text-text-muted ml-1 font-sans">
                              Target: {deadlineStr}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <ChevronRight size={18} color="#707773" />
                  </View>

                  {/* Progress Bar (zero arithmetic, uses backend percentage) */}
                  {goal.progress_percentage !== undefined ? (
                    <View className="mt-1">
                      <ProgressBar
                        progress={goal.progress_percentage}
                        height={7}
                        fillColor="bg-primary"
                        trackColor="bg-cream"
                      />
                      <View className="flex-row justify-between items-center mt-1.5">
                        <Text className="text-xs font-semibold text-text-secondary font-sans">
                          ₹{formatINR(goal.saved)} saved
                        </Text>
                        <Text className="text-xs font-bold text-primary font-sans">
                          {Math.round(goal.progress_percentage)}% • Target ₹{formatINR(goal.target)}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row justify-between items-center mt-2">
                      <Text className="text-xs font-semibold text-text-secondary font-sans">
                        ₹{formatINR(goal.saved)} saved
                      </Text>
                      <Text className="text-xs font-bold text-text-primary font-sans">
                        Target: ₹{formatINR(goal.target)}
                      </Text>
                    </View>
                  )}
                </Card>
              </TouchableOpacity>
            );
          })}

          <Text className="text-[11px] text-text-muted font-sans leading-relaxed px-1 mb-3">
            Round-ups go to your oldest active goal. When it's reached, the next one takes over.
          </Text>

          <Button
            title="Add another goal"
            variant="secondary"
            onPress={() => {
              triggerHaptic();
              navigation.navigate("GoalCreation");
            }}
          />
        </View>
      )}
    </ScreenContainer>
  );
};

export default GoalsScreen;
