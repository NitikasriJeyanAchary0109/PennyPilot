import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import { Lightbulb } from "lucide-react-native";
import { useAuth } from "../../hooks/useAuth";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  OnboardingProgressBar,
  Header,
  Card,
  Button,
  Input,
  ProgressBar,
  PennyPilotLogoIcon,
  JarMilestoneStageIcon,
} from "../../components/ui";

const QUICK_GOAL_TEMPLATES = [
  { emoji: "💻", title: "New laptop" },
  { emoji: "✈️", title: "Semester trip" },
  { emoji: "🛡️", title: "Emergency fund" },
  { emoji: "📚", title: "Books & courses" },
];

export default function CreateGoalScreen({ navigation }: { navigation: any }) {
  const { completeOnboarding, hasCompletedOnboarding } = useAuth();
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCreateGoal = async () => {
    const targetAmount = Number(target.replace(/,/g, ""));
    if (!name.trim()) {
      Alert.alert("Goal name required", "Please name your savings goal.");
      return;
    }
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      Alert.alert("Target amount required", "Enter a target amount greater than ₹0.");
      return;
    }
    const trimmedDeadline = deadline.trim();
    if (trimmedDeadline && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDeadline)) {
      Alert.alert("Invalid date", "Use YYYY-MM-DD for the target date, or leave it blank.");
      return;
    }
    if (trimmedDeadline) {
      const parsed = new Date(`${trimmedDeadline}T23:59:59`);
      if (isNaN(parsed.getTime()) || parsed <= new Date()) {
        Alert.alert("Date must be in the future", "Choose a future target date or leave it blank.");
        return;
      }
    }

    setSaving(true);
    try {
      await apiService.createGoal({
        goal_name: name.trim(),
        target: targetAmount,
        deadline: trimmedDeadline || undefined,
      });
      if (hasCompletedOnboarding) {
        navigation.goBack();
      } else {
        await completeOnboarding();
      }
    } catch (error: any) {
      Alert.alert(
        "Couldn't create the goal",
        getErrorMessage(error, "Please check your inputs and try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  const submitTitle = hasCompletedOnboarding ? "Create goal" : "Create goal and finish setup";
  const parsedPreview = Number(target.replace(/,/g, ""));
  const formattedTargetPreview =
    Number.isFinite(parsedPreview) && parsedPreview > 0
      ? new Intl.NumberFormat("en-IN").format(parsedPreview)
      : "10,000";

  return (
    <ScreenContainer maxWidth={390} className="py-3">
      {!hasCompletedOnboarding && <OnboardingProgressBar progress={90} />}

      <Header
        title={hasCompletedOnboarding ? "New savings goal" : "Let's plant your first goal"}
        subtitle="Round-ups from purchases grow this jar, or you can add money anytime."
        onBack={() => navigation.goBack()}
        backLabel="Back"
        showLogo
        logoSize={64}
        showNotification={false}
        className="mb-3"
      />

      {/* Plant Your First Goal Preview Card */}
      <Card variant="default" padding="md" className="mb-3.5 items-center">
        <PennyPilotLogoIcon size={72} />
        <Text className="text-[14px] font-londrina-light text-text-muted mt-1 mb-2">
          Your jar fills as you spend
        </Text>
        <ProgressBar progress={4} height={9} trackColor="bg-sage-tint" fillColor="bg-primary" />
        <View className="w-full flex-row justify-between items-center mt-1.5">
          <Text className="text-sm font-londrina text-primary">₹0.00 saved</Text>
          <Text className="text-sm font-londrina-light text-text-muted">
            of ₹{formattedTargetPreview}
          </Text>
        </View>
      </Card>

      {/* Quick picks */}
      <View className="mb-3.5">
        <Text className="font-londrina text-[16px] text-primary mb-2">
          Quick picks
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {QUICK_GOAL_TEMPLATES.map((tmpl) => {
            const isMatch = name === tmpl.title;
            return (
              <TouchableOpacity
                key={tmpl.title}
                onPress={() => {
                  setName(tmpl.title);
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: isMatch }}
                accessibilityLabel={tmpl.title}
                className={`py-2 px-3 rounded-[14px] border-[1.5px] ${
                  isMatch ? "bg-primary border-primary" : "bg-sage-tint border-primary"
                }`}
              >
                <Text
                  className={`font-londrina text-xs ${
                    isMatch ? "text-white" : "text-primary"
                  }`}
                >
                  {tmpl.emoji} {tmpl.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Form */}
      <Card variant="default" padding="md" className="mb-3.5">
        <Input
          label="Goal name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Next semester's rent"
          required
        />
        <Input
          label="Target amount"
          value={target}
          onChangeText={(val) => setTarget(val.replace(/[^0-9]/g, ""))}
          keyboardType="number-pad"
          placeholder="10000"
          leftIcon={<Text className="font-londrina text-lg text-primary">₹</Text>}
          accessibilityLabel="Target amount in Rupees"
          required
        />
        <Input
          label="Target date (optional)"
          value={deadline}
          onChangeText={setDeadline}
          placeholder="YYYY-MM-DD"
          helperText="Optional. Add a date so Penny Pilot can tell if you're on track."
          autoCapitalize="none"
          containerClassName="mb-0"
        />
      </Card>

      {/* Jar Milestone Strip matching Plant Your First Goal */}
      <Card variant="default" padding="sm" className="mb-3.5">
        <View className="flex-row justify-around items-center">
          {(["Start", "25%", "60%", "Full jar"] as const).map((label, idx) => (
            <View key={label} className="items-center">
              <View
                className={`w-10 h-10 rounded-full items-center justify-center border ${
                  idx === 0 ? "bg-sage-light border-primary" : "bg-sage-tint border-primary/40"
                }`}
              >
                <JarMilestoneStageIcon stage={idx as 0 | 1 | 2 | 3} size={32} />
              </View>
              <Text className="text-xs font-londrina-light text-text-secondary mt-1">
                {label}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card variant="sage" padding="sm" className="mb-4 flex-row items-start">
        <Lightbulb size={16} color="#144a32" />
        <Text className="flex-1 ml-2.5 font-londrina-light text-xs text-primary leading-snug">
          You can rename it, change the target or delete it later from the Goals tab. Money already
          saved is never lost: deleting a goal moves it back to general savings.
        </Text>
      </Card>

      <Button
        title={saving ? "Creating your goal…" : submitTitle}
        onPress={handleCreateGoal}
        loading={saving}
        disabled={saving}
        variant="primary"
        size="lg"
      />
    </ScreenContainer>
  );
}
