import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
} from "react-native";
import { Alert } from "../../utils/dialogs";
import {
  ShieldAlert,
  Check,
  ChevronDown,
  HeartHandshake,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  Header,
  Card,
  Button,
  Skeleton,
  EmptyState,
} from "../../components/ui";

const PRESET_AMOUNTS = [500, 1000];

const REASONS = [
  { value: "medical", label: "Medical Emergency" },
  { value: "food", label: "Food & Daily Essentials" },
  { value: "rent", label: "Rent & Housing" },
  { value: "travel", label: "Urgent Family Travel" },
  { value: "other", label: "Other Unexpected Emergency" },
];

export const EmergencyWithdrawalScreen = ({
  route,
  navigation,
}: {
  route: any;
  navigation: any;
}) => {
  const goalIdParam = route?.params?.goalId;
  const [goalId, setGoalId] = useState<number | null>(goalIdParam || null);
  const [goalName, setGoalName] = useState<string>(route?.params?.goalName || "");
  const [balance, setBalance] = useState<number>(route?.params?.savedAmount || 0);

  const [availableGoals, setAvailableGoals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [showPicker, setShowPicker] = useState(false);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const loadGoalData = useCallback(async () => {
    try {
      setLoading(true);
      if (goalIdParam) {
        const goalData = await apiService.getGoalById(goalIdParam);
        if (goalData) {
          setGoalId(goalData.goal_id);
          setGoalName(goalData.goal_name);
          setBalance(Number(goalData.saved) || 0);
        }
      } else {
        const allGoals = await apiService.getGoals();
        if (Array.isArray(allGoals) && allGoals.length > 0) {
          setAvailableGoals(allGoals);
          const firstWithBalance = allGoals.find((g) => Number(g.saved) > 0) || allGoals[0];
          setGoalId(firstWithBalance.goal_id);
          setGoalName(firstWithBalance.goal_name);
          setBalance(Number(firstWithBalance.saved) || 0);
        }
      }
    } catch (e: any) {
      console.warn("Failed to load goal for withdrawal:", e?.message);
      Alert.alert("Couldn't load goals", getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [goalIdParam]);

  useEffect(() => {
    loadGoalData();
  }, [loadGoalData]);

  const formatINR = (val: number): string => {
    return new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const handleConfirm = async () => {
    if (!goalId) {
      Alert.alert("Goal Required", "Please select a goal to withdraw funds from.");
      return;
    }
    if (!reason) {
      Alert.alert("Reason Required", "Please choose a reason for this withdrawal.");
      return;
    }

    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid withdrawal amount.");
      return;
    }

    if (val > balance) {
      Alert.alert(
        "Insufficient Balance",
        `Your maximum withdrawable balance from "${goalName}" is ₹${formatINR(balance)}.`
      );
      return;
    }

    triggerHaptic();
    setIsProcessing(true);

    try {
      const result = await apiService.withdrawGoal(goalId, { amount: val, reason });
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Ignore on web
      }

      Alert.alert("Withdrawal recorded", result.message, [
        { text: "Done", onPress: () => navigation.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert(
        "Withdrawal not recorded",
        getErrorMessage(e, "Failed to record the withdrawal. Please try again.")
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const selectedReasonLabel =
    REASONS.find((r) => r.value === reason)?.label || "Choose emergency reason...";

  return (
    <ScreenContainer className="pt-2">
      <Header
        title="Emergency Safety Net"
        subtitle="Guilt-free access to your savings when you need it"
        onBack={() => {
          triggerHaptic();
          navigation.goBack();
        }}
        backLabel="Back"
        showLogo
        logoSize={60}
        showNotification={false}
        className="mb-2"
      />

      {loading ? (
        <View className="gap-3.5 py-2">
          <Skeleton width="100%" height={110} className="rounded-[18px]" />
          <Skeleton width="100%" height={130} className="rounded-[18px]" />
          <Skeleton width="100%" height={80} className="rounded-[18px]" />
        </View>
      ) : balance <= 0 && !goalName ? (
        <Card variant="default" padding="lg" className="items-center my-4">
          <EmptyState
            title="No Withdrawable Goals"
            description="You don't currently have any active savings goals with an accumulated balance."
            actionTitle="View Goals →"
            onAction={() => navigation.navigate("Goals")}
            icon={<ShieldAlert size={30} color="#144a32" />}
          />
        </Card>
      ) : (
        <View className="gap-3">
          {/* Sage Reassurance Card (Stitch October Summary Palette) */}
          <Card variant="sage" padding="md">
            <View className="flex-row items-start">
              <View className="w-9 h-9 rounded-full bg-surface border border-primary items-center justify-center mr-3">
                <HeartHandshake size={18} color="#144a32" />
              </View>
              <View className="flex-1">
                <Text className="text-[16px] font-londrina text-primary">
                  Savings are there for urgent needs
                </Text>
                <Text className="text-xs text-primary font-londrina-light mt-0.5 leading-snug">
                  Recording a withdrawal takes it off the goal with no penalty and keeps your history accurate. Penny Pilot doesn't move money itself, so transfer it in your bank app.
                </Text>
              </View>
            </View>
          </Card>

          {/* Source Goal Card */}
          <Card variant="default" padding="md">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-xs font-londrina-light text-text-muted">
                Source Goal
              </Text>
              {availableGoals.length > 1 && (
                <TouchableOpacity
                  onPress={() => setShowGoalPicker(true)}
                  className="flex-row items-center px-2.5 py-0.5 rounded-full bg-sage-light border border-primary"
                >
                  <Text className="text-xs font-londrina text-primary mr-1">
                    Change Goal
                  </Text>
                  <ChevronDown size={13} color="#144a32" />
                </TouchableOpacity>
              )}
            </View>

            <Text className="text-[19px] font-londrina text-primary">
              {goalName}
            </Text>

            <View className="flex-row items-baseline mt-2 pt-2 border-t border-border-light">
              <Text className="text-xs text-text-muted font-londrina-light">
                Available to release:
              </Text>
              <Text className="text-[17px] font-londrina text-primary ml-2">
                ₹{formatINR(balance)}
              </Text>
            </View>
          </Card>

          {/* Amount Entry Card */}
          <Card variant="default" padding="md" className="items-center">
            <Text className="text-xs font-londrina-light text-text-muted mb-1">
              Withdrawal Amount
            </Text>

            <View className="flex-row items-center justify-center my-1.5">
              <Text className="text-[28px] font-londrina text-primary mr-1.5">₹</Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                placeholder="0"
                placeholderTextColor="#6b726c"
                keyboardType="numeric"
                className="text-[34px] font-londrina text-primary text-left w-36 pb-1"
                maxLength={7}
              />
            </View>

            {balance > 0 && (
              <View className="flex-row flex-wrap justify-center gap-2 mt-2">
                {PRESET_AMOUNTS.filter((preset) => preset < balance).map((preset) => (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => {
                      triggerHaptic();
                      setAmount(preset.toString());
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-cream border border-primary"
                    accessibilityRole="button"
                  >
                    <Text className="text-xs font-londrina text-primary">
                      ₹{preset.toLocaleString("en-IN")}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    triggerHaptic();
                    setAmount(balance.toFixed(2));
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-sage-light border border-primary"
                >
                  <Text className="text-xs font-londrina text-primary">
                    All (₹{formatINR(balance)})
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </Card>

          {/* Reason Selector */}
          <View>
            <Text className="text-xs font-londrina-light text-text-muted mb-1.5 ml-1">
              Reason for withdrawal
            </Text>
            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                setShowPicker(true);
              }}
              activeOpacity={0.8}
              className="flex-row items-center justify-between px-4 py-3 bg-surface border-[1.5px] border-primary rounded-[18px] min-h-[48px]"
              accessibilityRole="button"
              accessibilityLabel={`Reason: ${selectedReasonLabel}`}
            >
              <Text
                className={`text-sm font-londrina ${
                  reason ? "text-primary" : "text-text-muted"
                }`}
              >
                {selectedReasonLabel}
              </Text>
              <ChevronDown size={18} color="#144a32" />
            </TouchableOpacity>
          </View>

          <Button
            title={isProcessing ? "Recording..." : "Record Emergency Withdrawal"}
            variant="danger"
            size="lg"
            disabled={isProcessing || !amount || parseFloat(amount) <= 0 || parseFloat(amount) > balance}
            onPress={handleConfirm}
            className="mt-1"
          />
        </View>
      )}

      {/* Reason Picker Modal */}
      <Modal visible={showPicker} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/40">
          <View className="bg-surface rounded-t-3xl pt-3 pb-8 px-5 border-t-[1.5px] border-primary">
            <View className="w-12 h-1.5 bg-sage-light rounded-full mx-auto mb-4" />
            <Text className="text-[20px] font-londrina text-primary mb-3">
              Select Emergency Reason
            </Text>
            {REASONS.map((r) => {
              const isSelected = reason === r.value;
              return (
                <TouchableOpacity
                  key={r.value}
                  onPress={() => {
                    triggerHaptic();
                    setReason(r.value);
                    setShowPicker(false);
                  }}
                  className="py-3.5 border-b border-border-light flex-row justify-between items-center min-h-[48px]"
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text
                    className={`text-base font-londrina ${
                      isSelected ? "text-primary" : "text-text-secondary"
                    }`}
                  >
                    {r.label}
                  </Text>
                  {isSelected && <Check size={18} color="#144a32" />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Goal Switcher Modal */}
      {availableGoals.length > 1 && (
        <Modal visible={showGoalPicker} transparent animationType="slide">
          <View className="flex-1 justify-end bg-black/40">
            <View className="bg-surface rounded-t-3xl pt-3 pb-8 px-5 border-t-[1.5px] border-primary">
              <View className="w-12 h-1.5 bg-sage-light rounded-full mx-auto mb-4" />
              <Text className="text-[20px] font-londrina text-primary mb-3">
                Select Source Goal
              </Text>
              {availableGoals.map((g) => {
                const isSelected = goalId === g.goal_id;
                return (
                  <TouchableOpacity
                    key={g.goal_id}
                    onPress={() => {
                      triggerHaptic();
                      setGoalId(g.goal_id);
                      setGoalName(g.goal_name);
                      setBalance(Number(g.saved) || 0);
                      setShowGoalPicker(false);
                    }}
                    className="py-3.5 border-b border-border-light flex-row justify-between items-center min-h-[48px]"
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <View>
                      <Text className="text-base font-londrina text-primary">
                        {g.goal_name}
                      </Text>
                      <Text className="text-xs text-text-muted font-londrina-light mt-0.5">
                        Balance: ₹{formatINR(Number(g.saved) || 0)}
                      </Text>
                    </View>
                    {isSelected && <Check size={18} color="#144a32" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Modal>
      )}
    </ScreenContainer>
  );
};

export default EmergencyWithdrawalScreen;
