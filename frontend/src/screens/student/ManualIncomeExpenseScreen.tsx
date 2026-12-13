import React, { useRef, useState } from "react";
import { View, Text, TouchableOpacity, TextInput } from "react-native";
import { Alert } from "../../utils/dialogs";
import {
  Home,
  GraduationCap,
  Utensils,
  Zap,
  Bus,
  Check,
  Info,
} from "lucide-react-native";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  OnboardingProgressBar,
  Header,
  Card,
  Button,
} from "../../components/ui";

interface ExpenseItem {
  id: string;
  name: string;
  icon: React.ComponentType<{ size: number; color: string }>;
}

const PRESET_EXPENSES: ExpenseItem[] = [
  { id: "rent", name: "Rent & Housing", icon: Home },
  { id: "tuition", name: "Tuition & Books", icon: GraduationCap },
  { id: "food", name: "Food & Groceries", icon: Utensils },
  { id: "utilities", name: "Utilities & Wifi", icon: Zap },
  { id: "transport", name: "Transport & Transit", icon: Bus },
];

export default function ManualIncomeExpenseScreen({ navigation }: { navigation: any }) {
  const [income, setIncome] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const savedKeys = useRef<Set<string>>(new Set());

  const toggleExpense = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleContinue = async () => {
    const monthlyIncome = Number(income.replace(/,/g, ""));
    if (!Number.isFinite(monthlyIncome) || monthlyIncome <= 0) {
      Alert.alert(
        "Monthly Income Required",
        "Please enter your expected monthly allowance or income greater than ₹0."
      );
      return;
    }

    const selectedExpenses = PRESET_EXPENSES.filter((item) => selectedIds.includes(item.id));
    for (const item of selectedExpenses) {
      const value = Number((amounts[item.id] || "").replace(/,/g, ""));
      if (!Number.isFinite(value) || value <= 0) {
        Alert.alert("Amount needed", `Enter a monthly amount for ${item.name}, or untick it.`);
        return;
      }
    }

    setSaving(true);
    try {
      if (!savedKeys.current.has("income")) {
        await apiService.createTransaction({
          amount: monthlyIncome,
          category: "Income",
          merchant: "Monthly Income / Allowance",
          type: "credit",
          description: "Initial baseline added during onboarding",
          applyRoundup: false,
        });
        savedKeys.current.add("income");
      }

      for (const item of selectedExpenses) {
        if (savedKeys.current.has(item.id)) continue;
        await apiService.createTransaction({
          amount: Number((amounts[item.id] || "").replace(/,/g, "")),
          category: item.name,
          merchant: item.name,
          type: "debit",
          description: "Recurring monthly cost added during onboarding",
          applyRoundup: false,
        });
        savedKeys.current.add(item.id);
      }

      navigation.navigate("CreateGoal");
    } catch (error: any) {
      Alert.alert(
        "Could Not Save Setup",
        getErrorMessage(error, "An error occurred while saving. Please try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer scrollable={true} maxWidth={390} className="py-3">
      <OnboardingProgressBar progress={70} />

      <Header
        title="Income & expenses"
        subtitle="Set your monthly baseline so budgets feel realistic."
        onBack={() => navigation.goBack()}
        backLabel="Back"
        showLogo
        logoSize={64}
        showNotification={false}
        className="mb-3"
      />

      {/* Income Card */}
      <Card variant="default" padding="md" className="mb-3.5">
        <Text className="font-londrina text-[18px] text-primary mb-0.5">
          Monthly Income / Allowance
        </Text>
        <Text className="font-londrina-light text-[13px] text-text-muted mb-3">
          How much money comes into your student account each month?
        </Text>

        <View className="flex-row items-center bg-cream rounded-[14px] border-[1.5px] border-primary px-3.5 py-2">
          <Text className="font-londrina text-[26px] text-primary mr-2">₹</Text>
          <TextInput
            value={income}
            onChangeText={(val) => setIncome(val.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            placeholder="Enter amount"
            placeholderTextColor="#6b726c"
            className="flex-1 font-londrina text-[22px] text-primary py-1"
            accessibilityLabel="Monthly income input in Rupees"
          />
        </View>
      </Card>

      {/* Recurring Expenses Card */}
      <Card variant="default" padding="md" className="mb-4">
        <View className="flex-row items-center justify-between mb-1">
          <Text className="font-londrina text-[18px] text-primary">
            Recurring Expenses
          </Text>
          <View className="flex-row items-center bg-sage-light border border-primary px-2.5 py-0.5 rounded-full">
            <Info size={12} color="#144a32" />
            <Text className="font-londrina text-xs text-primary ml-1">
              Tap to select
            </Text>
          </View>
        </View>
        <Text className="font-londrina-light text-[13px] text-text-muted mb-3">
          Tick the monthly costs you have and enter what you pay for each.
        </Text>

        <View className="gap-2.5">
          {PRESET_EXPENSES.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const Icon = item.icon;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => toggleExpense(item.id)}
                activeOpacity={0.8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={item.name}
                className={`flex-row items-center justify-between p-3 rounded-[14px] border-[1.5px] ${
                  isSelected
                    ? "bg-sage-light border-primary"
                    : "bg-surface border-primary/40 active:bg-sage-tint"
                }`}
              >
                <View className="flex-row items-center flex-1 pr-2">
                  <View
                    className={`w-9 h-9 rounded-[12px] items-center justify-center mr-3 border border-primary ${
                      isSelected ? "bg-primary" : "bg-sage-tint"
                    }`}
                  >
                    <Icon size={17} color={isSelected ? "#ffffff" : "#144a32"} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-londrina text-[16px] text-primary">
                      {item.name}
                    </Text>
                    {isSelected ? (
                      <View className="flex-row items-center">
                        <Text className="font-londrina text-sm text-text-secondary mr-1">₹</Text>
                        <TextInput
                          value={amounts[item.id] || ""}
                          onChangeText={(val) =>
                            setAmounts((prev) => ({
                              ...prev,
                              [item.id]: val.replace(/[^0-9]/g, ""),
                            }))
                          }
                          keyboardType="number-pad"
                          placeholder="per month"
                          placeholderTextColor="#6b726c"
                          className="font-londrina text-[15px] text-primary min-w-[90px] py-0.5"
                          accessibilityLabel={`Monthly amount for ${item.name}`}
                        />
                      </View>
                    ) : (
                      <Text className="font-londrina-light text-xs text-text-muted">
                        Tap to add
                      </Text>
                    )}
                  </View>
                </View>

                <View
                  className={`w-6 h-6 rounded-full items-center justify-center border-[1.5px] ${
                    isSelected ? "bg-primary border-primary" : "border-primary bg-surface"
                  }`}
                >
                  {isSelected && <Check size={14} color="#ffffff" strokeWidth={3} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      <Button
        title={saving ? "Saving Setup…" : "Continue to Your Goal"}
        onPress={handleContinue}
        loading={saving}
        disabled={saving}
        variant="primary"
        size="lg"
        accessibilityLabel="Continue to Your Goal"
      />
    </ScreenContainer>
  );
}
