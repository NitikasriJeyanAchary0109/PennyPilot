import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Edit3, FileSpreadsheet, ChevronRight, ShieldCheck } from "lucide-react-native";
import {
  ScreenContainer,
  OnboardingProgressBar,
  Header,
  Card,
} from "../../components/ui";

interface OptionCardProps {
  icon: React.ReactNode;
  badgeBg: string;
  title: string;
  detail: string;
  onPress: () => void;
  accessibilityLabel: string;
}

function OptionCard({
  icon,
  badgeBg,
  title,
  detail,
  onPress,
  accessibilityLabel,
}: OptionCardProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className="mb-3.5"
    >
      <Card variant="default" padding="md" className="flex-row items-center">
        <View
          className={`mr-3.5 w-12 h-12 rounded-[14px] border border-primary items-center justify-center ${badgeBg}`}
        >
          {icon}
        </View>
        <View className="flex-1 pr-2">
          <Text className="font-londrina text-[19px] text-primary">
            {title}
          </Text>
          <Text className="mt-0.5 font-londrina-light text-[13px] text-text-muted leading-snug">
            {detail}
          </Text>
        </View>
        <ChevronRight size={20} color="#144a32" />
      </Card>
    </TouchableOpacity>
  );
}

export default function SpendingEntryChoiceScreen({ navigation }: { navigation: any }) {
  return (
    <ScreenContainer scrollable={true} maxWidth={390} className="py-3">
      <OnboardingProgressBar progress={60} />

      <Header
        title="Tell us about your spending"
        subtitle="Pick a quick starting point for your student budget and savings plan."
        onBack={() => navigation.goBack()}
        backLabel="Your Spending"
        showLogo
        logoSize={64}
        showNotification={false}
        className="mb-3"
      />

      <OptionCard
        icon={<Edit3 size={22} color="#144a32" />}
        badgeBg="bg-sage-light"
        title="Manual entry"
        detail="Add your monthly allowance/income and the recurring costs you already know."
        onPress={() => navigation.navigate("ManualIncomeExpense")}
        accessibilityLabel="Manual entry: Add monthly income and recurring costs"
      />

      <OptionCard
        icon={<FileSpreadsheet size={22} color="#144a32" />}
        badgeBg="bg-sage-tint"
        title="Upload CSV statement"
        detail="Upload a transaction history file to automatically import and categorize spending."
        onPress={() => navigation.navigate("CSVUpload")}
        accessibilityLabel="Upload CSV: Import transaction history file"
      />

      <Card variant="sage" padding="md" className="mt-2 flex-row items-start">
        <View className="w-9 h-9 rounded-full bg-surface border border-primary items-center justify-center mr-3">
          <ShieldCheck size={18} color="#144a32" />
        </View>
        <View className="flex-1">
          <Text className="font-londrina text-[16px] text-primary">
            Where your data goes
          </Text>
          <Text className="mt-0.5 font-londrina-light text-[13px] text-text-secondary leading-snug">
            It's stored on the Penny Pilot server. The AI assistant runs on that same server, not on
            an outside AI service, and no bank account is connected.
          </Text>
        </View>
      </Card>
    </ScreenContainer>
  );
}
