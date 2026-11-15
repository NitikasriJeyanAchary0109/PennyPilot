import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import { ArrowRight } from "lucide-react-native";
import { useAuth } from "../../hooks/useAuth";
import { getErrorMessage } from "../../services/api";
import { ScreenContainer } from "../../components/ui/ScreenContainer";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import {
  PennyPilotLogoIcon,
  SavingsJarIllustration,
} from "../../components/ui/SvgPlaceholders";

// What actually happens in the app, in order — no promises it doesn't keep.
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
    <ScreenContainer maxWidth={440} contentContainerClassName="py-6">
      {/* Brand Header (same as sign-in) */}
      <View className="flex-row items-center">
        <PennyPilotLogoIcon size={32} />
        <View className="ml-2.5">
          <Text className="text-xl font-bold text-primary font-sans tracking-tight">
            Penny Pilot
          </Text>
          <Text className="text-xs text-text-muted font-sans font-medium">
            Small steps. Bigger tomorrow.
          </Text>
        </View>
      </View>

      {/* Welcome */}
      <View className="items-center mt-4">
        <SavingsJarIllustration width={170} height={150} />
        <Text className="font-sans font-bold text-2xl text-text-primary text-center tracking-tight mt-2">
          Welcome aboard
        </Text>
        <Text className="mt-1.5 text-center font-sans text-sm text-text-secondary leading-relaxed max-w-[300px]">
          Spare change from everyday spending, saved toward something you want.
        </Text>
      </View>

      {/* How it works */}
      <Card variant="default" padding="md" className="shadow-card mt-5 mb-6">
        <Text className="text-xs font-bold text-text-muted uppercase tracking-wider font-sans mb-3">
          How it works
        </Text>
        {STEPS.map((step, index) => (
          <View
            key={step.title}
            className={`flex-row items-start ${index < STEPS.length - 1 ? "mb-3" : ""}`}
          >
            <View className="w-7 h-7 rounded-full bg-primary-tint items-center justify-center mr-3">
              <Text className="text-xs font-bold text-primary font-sans">{index + 1}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm font-semibold text-text-primary font-sans">
                {step.title}
              </Text>
              <Text className="text-xs text-text-secondary font-sans mt-0.5">{step.body}</Text>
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
          className="items-center justify-center min-h-[44px] mt-1"
          accessibilityRole="button"
          accessibilityLabel="Skip for now"
        >
          <Text className="font-sans font-medium text-xs text-text-secondary">
            Skip for now and explore the app
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}
