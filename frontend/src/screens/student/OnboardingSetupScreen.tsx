import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import { ArrowRight } from "lucide-react-native";
import { useAuth } from "../../hooks/useAuth";
import { getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  OnboardingProgressBar,
  Button,
  Card,
  Header,
} from "../../components/ui";

const STEPS = [
  { title: "Set a goal", body: "A laptop, a trip, an emergency fund." },
  { title: "Log or import spending", body: "Add purchases, or a bank statement CSV." },
  { title: "Round-ups fill the goal", body: "₹127.60 becomes ₹128 — the ₹0.40 is saved." },
];

export default function OnboardingSetupScreen({ navigation }: { navigation: any }) {
  const { completeOnboarding } = useAuth();

  const handleSkip = async () => {
    try {
      await completeOnboarding();
    } catch (e: any) {
      Alert.alert("Couldn't continue", getErrorMessage(e, "Please try again."));
    }
  };

  return (
    <ScreenContainer maxWidth={390} contentContainerClassName="py-3">
      <OnboardingProgressBar progress={45} />

      <Header
        title="Welcome aboard"
        subtitle="Spare change from everyday spending, saved toward something you want."
        showLogo
        logoSize={72}
        showNotification={false}
        className="mb-2"
      />

      {/* How round-ups work card */}
      <Card variant="default" padding="md" className="mb-4">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-[18px] font-londrina text-primary">
            How it works
          </Text>
          <View className="px-2.5 py-0.5 rounded-full bg-sage-light border border-primary">
            <Text className="text-xs font-londrina text-primary">3 simple steps</Text>
          </View>
        </View>

        {STEPS.map((step, index) => (
          <View
            key={step.title}
            className={`flex-row items-start ${
              index < STEPS.length - 1 ? "mb-3 pb-3 border-b border-border-light" : ""
            }`}
          >
            <View className="w-8 h-8 rounded-full bg-sage-light border border-primary items-center justify-center mr-3">
              <Text className="text-sm font-londrina text-primary">{index + 1}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-londrina text-primary">
                {step.title}
              </Text>
              <Text className="text-[13px] text-text-muted font-londrina-light mt-0.5">
                {step.body}
              </Text>
            </View>
          </View>
        ))}
      </Card>

      {/* Action Buttons */}
      <View className="w-full gap-3">
        <Button
          title="Set a goal first"
          onPress={() => navigation.navigate("CreateGoal")}
          variant="primary"
          size="lg"
          rightIcon={<ArrowRight size={18} color="#ffffff" />}
        />

        <Button
          title="Tell us about your spending"
          onPress={() => navigation.navigate("SpendingEntryChoice")}
          variant="secondary"
          size="lg"
        />

        <TouchableOpacity
          onPress={handleSkip}
          activeOpacity={0.7}
          hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
          className="items-center justify-center min-h-[44px]"
          accessibilityRole="button"
          accessibilityLabel="Skip for now"
        >
          <Text className="font-londrina text-sm text-text-secondary underline">
            Skip for now and explore the app
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}
