import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import { ArrowLeft, Target, Lightbulb } from "lucide-react-native";
import { useAuth } from "../../hooks/useAuth";
import { apiService, getErrorMessage } from "../../services/api";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";

// The emoji is only decoration on the chip; the goal is saved with the plain title.
const QUICK_GOAL_TEMPLATES = [
  { emoji: "💻", title: "New laptop", target: 50000 },
  { emoji: "✈️", title: "Semester trip", target: 20000 },
  { emoji: "🛡️", title: "Emergency fund", target: 15000 },
  { emoji: "📚", title: "Books & courses", target: 8000 },
];

export default function CreateGoalScreen({ navigation }: { navigation: any }) {
  const { completeOnboarding, hasCompletedOnboarding } = useAuth();
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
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

    setSaving(true);
    try {
      await apiService.createGoal({
        goal_name: name.trim(),
        target: targetAmount,
      });
      if (hasCompletedOnboarding) {
        // Created from the Goals tab: return to it (it refreshes on focus).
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

  return (
    <ScreenContainer maxWidth={440} className="py-2">
      {/* Header */}
      <View className="flex-row items-center py-3 mb-2">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          activeOpacity={0.7}
          className="p-2 -ml-2 mr-2 rounded-full active:bg-surface-cream"
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={22} color="#144a32" />
        </TouchableOpacity>
        <Text className="font-sans font-bold text-lg text-primary">
          {hasCompletedOnboarding ? "New savings goal" : "Your first goal"}
        </Text>
      </View>

      {/* Intro */}
      <View className="items-center mb-6 pt-1">
        <View className="w-14 h-14 rounded-full bg-primary-tint items-center justify-center mb-3">
          <Target size={28} color="#144a32" />
        </View>
        <Text className="font-sans font-bold text-2xl text-text-primary text-center tracking-tight">
          What are you saving for?
        </Text>
        <Text className="mt-2 text-center font-sans text-sm text-text-secondary leading-relaxed max-w-[310px]">
          Round-ups from your purchases go to your oldest active goal, and you can add money
          yourself at any time.
        </Text>
      </View>

      {/* Quick picks */}
      <View className="mb-5">
        <Text className="font-sans font-semibold text-xs text-text-secondary uppercase tracking-wider mb-2.5">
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
                  setTarget(tmpl.target.toString());
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: isMatch }}
                accessibilityLabel={`${tmpl.title}, ₹${tmpl.target.toLocaleString("en-IN")}`}
                className={`py-2 px-3.5 rounded-full border ${
                  isMatch ? "bg-primary border-primary" : "bg-surface border-border"
                }`}
              >
                <Text
                  className={`font-sans text-xs ${
                    isMatch ? "text-white font-bold" : "text-text-primary font-medium"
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
      <Card variant="default" padding="lg" className="shadow-card mb-5">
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
          leftIcon={<Text className="font-sans font-bold text-base text-primary">₹</Text>}
          accessibilityLabel="Target amount in Rupees"
          containerClassName="mb-0"
          required
        />
      </Card>

      <Card variant="cream" className="p-4 mb-6 flex-row items-start">
        <Lightbulb size={18} color="#856529" />
        <Text className="flex-1 ml-3 font-sans text-xs text-text-secondary leading-relaxed">
          You can rename it, change the target or delete it later from the Goals tab. Money already
          saved is never lost: deleting a goal moves it back to general savings.
        </Text>
      </Card>

      <View className="w-full mb-6">
        <Button
          title={saving ? "Creating your goal…" : submitTitle}
          onPress={handleCreateGoal}
          loading={saving}
          disabled={saving}
          variant="primary"
          size="lg"
        />
      </View>
    </ScreenContainer>
  );
}
