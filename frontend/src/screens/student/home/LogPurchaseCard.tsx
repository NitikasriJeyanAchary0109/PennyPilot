import React, { useState } from "react";
import { View, Text, TouchableOpacity, TextInput } from "react-native";
import { Alert } from "../../../utils/dialogs";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../../services/api";
import { Card, Input, Button, Chip } from "../../../components/ui";
import { DEFAULT_CATEGORIES } from "../../../constants/categories";
import { triggerHaptic } from "../../../utils/haptics";

export type LoggedPurchase = Awaited<ReturnType<typeof apiService.createTransaction>>;

interface Props {
  /** Categories the student has budgeted, offered next to the defaults. */
  budgetCategories: string[];
  /** Called with the server's answer after a purchase was recorded. */
  onLogged: (response: LoggedPurchase) => Promise<void> | void;
}

/** Record a purchase; the backend computes the round-up. */
export const LogPurchaseCard = ({ budgetCategories, onLogged }: Props) => {
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [customCategory, setCustomCategory] = useState("");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [logLoading, setLogLoading] = useState(false);

  // Quick-pick categories: the defaults plus any the student has budgeted.
  const categories = Array.from(new Set([...DEFAULT_CATEGORIES, ...budgetCategories]));

  const handleLog = async () => {
    if (!desc.trim()) {
      Alert.alert("Missing description", "Please enter a store or item name.");
      return;
    }

    const numericAmount = parseFloat(amount.trim());
    if (isNaN(numericAmount) || numericAmount <= 0) {
      Alert.alert("Invalid amount", "Please enter a valid positive amount in ₹.");
      return;
    }

    setLogLoading(true);
    try {
      const response = await apiService.createTransaction({
        description: desc.trim(),
        amount: numericAmount,
        category: category,
        merchant: desc.trim(),
        type: "debit",
      });

      triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
      await onLogged(response);

      // Reset input form
      setDesc("");
      setAmount("");
    } catch (e: any) {
      Alert.alert("Couldn't log purchase", getErrorMessage(e, "Failed to log the purchase."));
    } finally {
      setLogLoading(false);
    }
  };

  return (
    <Card variant="default" padding="lg" className="mb-4 shadow-card">
      <View className="mb-3.5">
        <Text className="text-base font-bold text-text-primary font-sans">
          Log a purchase
        </Text>
        <Text className="text-xs text-text-muted mt-0.5">
          Record something you spent and Penny Pilot rounds it up toward your goal
        </Text>
      </View>

      {/* Store / Item input */}
      <Input
        label="Store / Item"
        placeholder="e.g. Campus Coffee, Bookstore, Canteen"
        value={desc}
        onChangeText={setDesc}
        autoCapitalize="sentences"
        required
      />

      {/* Amount input strictly in INR */}
      <Input
        label="Amount (₹)"
        placeholder="e.g. 185.00"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        required
                />

      {/* Dynamic Category Chips */}
      <View className="mb-4">
        <View className="mb-2">
          <Text className="text-xs font-semibold text-text-primary tracking-wide">
            Category
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {categories.map((cat) => {
            const isSelected = !isCustomCategory && category === cat;
            return (
              <Chip
                key={cat}
                label={cat}
                category={cat}
                selected={isSelected}
                onPress={() => {
                  triggerHaptic();
                  setIsCustomCategory(false);
                  setCategory(cat);
                }}
              />
            );
          })}
          <TouchableOpacity
            onPress={() => {
              triggerHaptic();
              setIsCustomCategory(true);
              if (customCategory.trim()) {
                setCategory(customCategory.trim());
              }
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Add custom category"
            className={`py-1.5 px-3 rounded-xl border flex-row items-center ${
              isCustomCategory
                ? "bg-primary border-primary"
                : "bg-surface-cream border-border"
            }`}
          >
            <Text
              className={`text-xs font-sans ${
                isCustomCategory ? "text-white font-bold" : "text-text font-medium"
              }`}
            >
              + Custom
            </Text>
          </TouchableOpacity>
        </View>

        {isCustomCategory && (
          <View className="mt-2.5 bg-surface-cream rounded-xl border border-primary/40 px-3.5 py-1">
            <TextInput
              placeholder="Type custom category (e.g. Gym, Books, Gaming)"
              placeholderTextColor="#707773"
              value={customCategory}
              onChangeText={(text) => {
                setCustomCategory(text);
                setCategory(text.trim() || "Custom");
              }}
              className="font-sans text-xs text-text py-2"
              autoFocus
            />
          </View>
        )}

      </View>

      {/* Primary CTA */}
      <Button
        title="Log purchase & round up →"
        variant="primary"
        onPress={handleLog}
        loading={logLoading}
      />
    </Card>
  );
};

export default LogPurchaseCard;
