import React, { useState, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Plus, ChevronRight, Calendar } from "lucide-react-native";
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
  SproutDuotone,
  NavGoalsIcon,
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
      <Header
        title="Goals"
        subtitle="What your round-ups are saving toward"
        showLogo
        logoSize={64}
        showNotification={false}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              triggerHaptic();
              navigation.navigate("GoalCreation");
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="w-10 h-10 rounded-full bg-primary items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Create a new savings goal"
          >
            <Plus size={20} color="#ffffff" />
          </TouchableOpacity>
        }
        className="mb-2"
      />

      {error && (
        <Card variant="sage" padding="md" className="mb-3">
          <Text className="text-xs text-primary font-londrina">{error}</Text>
        </Card>
      )}

      {loading && goals.length === 0 ? (
        <View className="py-2 gap-3">
          <Skeleton width="100%" height={115} className="rounded-[18px]" />
          <Skeleton width="100%" height={115} className="rounded-[18px]" />
          <Skeleton width="100%" height={115} className="rounded-[18px]" />
        </View>
      ) : goals.length === 0 && !error ? (
        <Card variant="default" padding="lg" className="my-4">
          <EmptyState
            title="No goals yet"
            description="Set your first savings goal and Penny Pilot will round up each purchase toward it."
            actionTitle="Create a goal →"
            onAction={() => {
              triggerHaptic();
              navigation.navigate("GoalCreation");
            }}
            icon={<NavGoalsIcon size={32} strokeColor="#144a32" />}
          />
        </Card>
      ) : goals.length === 0 ? null : (
        <View className="gap-3">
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
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel={`${goal.goal_name}, saved ₹${formatINR(goal.saved)} of ₹${formatINR(goal.target)}`}
              >
                <Card variant="default" padding="md">
                  <View className="flex-row items-center justify-between mb-2.5">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-11 h-11 rounded-[14px] bg-sage-light border-[1.5px] border-primary items-center justify-center mr-3">
                        <SproutDuotone size={22} strokeColor="#144a32" />
                      </View>
                      <View className="flex-1">
                        <Text
                          className="text-[19px] font-londrina text-primary"
                          numberOfLines={1}
                        >
                          {goal.goal_name}
                        </Text>
                        <View className="flex-row flex-wrap items-center gap-2 mt-0.5">
                          {(isRoundupGoal || isCompleted) && (
                            <View
                              className={`px-2.5 py-0.5 rounded-full border border-primary ${
                                isCompleted ? "bg-sage text-white" : "bg-sage-light"
                              }`}
                            >
                              <Text
                                className={`text-xs font-londrina ${
                                  isCompleted ? "text-white" : "text-primary"
                                }`}
                              >
                                {isCompleted ? "Reached" : "Receiving round-ups"}
                              </Text>
                            </View>
                          )}
                          {deadlineStr && (
                            <View className="flex-row items-center">
                              <Calendar size={12} color="#6b726c" />
                              <Text className="text-xs text-text-muted ml-1 font-londrina-light">
                                Target: {deadlineStr}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                    <ChevronRight size={18} color="#144a32" />
                  </View>

                  {goal.progress_percentage !== undefined ? (
                    <View>
                      <ProgressBar
                        progress={goal.progress_percentage}
                        height={9}
                        fillColor="bg-primary"
                        trackColor="bg-sage-tint"
                      />
                      <View className="flex-row justify-between items-center mt-1.5">
                        <Text className="text-[14px] font-londrina text-primary">
                          ₹{formatINR(goal.saved)} saved
                        </Text>
                        <Text className="text-[13px] font-londrina-light text-text-secondary">
                          {Math.round(goal.progress_percentage)}% · Target ₹{formatINR(goal.target)}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row justify-between items-center mt-1">
                      <Text className="text-[14px] font-londrina text-primary">
                        ₹{formatINR(goal.saved)} saved
                      </Text>
                      <Text className="text-[13px] font-londrina-light text-text-secondary">
                        Target: ₹{formatINR(goal.target)}
                      </Text>
                    </View>
                  )}
                </Card>
              </TouchableOpacity>
            );
          })}

          <Card variant="sage" padding="sm">
            <Text className="text-xs font-londrina-light text-primary text-center">
              Round-ups go to your oldest active goal. When it's reached, the next one takes over.
            </Text>
          </Card>

          <Button
            title="Add another goal"
            variant="primary"
            size="lg"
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
