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
  budgetCategories: string[];
  onLogged: (response: LoggedPurchase) => Promise<void> | void;
}

export const LogPurchaseCard = ({ budgetCategories, onLogged }: Props) => {
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [customCategory, setCustomCategory] = useState("");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [logLoading, setLogLoading] = useState(false);

  const categories = Array.from(new Set([...DEFAULT_CATEGORIES, ...budgetCategories]));

  const handleLog = async () => {
    if (!desc.trim()) {
      Alert.alert("Missing description", "Please enter a store or item name.");
      return;
    }

    const chosenCategory = (isCustomCategory ? customCategory : category).trim();
    if (!chosenCategory) {
      Alert.alert("Missing category", "Please select or enter a category.");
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
        category: chosenCategory,
        merchant: desc.trim(),
        type: "debit",
      });

      triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
      await onLogged(response);

      setDesc("");
      setAmount("");
      if (isCustomCategory) {
        setCustomCategory("");
        setIsCustomCategory(false);
        setCategory("Food");
      }
    } catch (e: any) {
      Alert.alert("Couldn't log purchase", getErrorMessage(e, "Failed to log the purchase."));
    } finally {
      setLogLoading(false);
    }
  };

  return (
    <Card variant="default" padding="md" className="mb-3.5">
      <View className="mb-3">
        <Text className="text-[20px] font-londrina text-primary">
          Log a purchase
        </Text>
        <Text className="text-[13px] font-londrina-light text-text-muted mt-0.5">
          See the round-up and watch your goal grow automatically.
        </Text>
      </View>

      <Input
        label="Store / Item"
        placeholder="e.g. Campus Coffee, Bookstore, Canteen"
        value={desc}
        onChangeText={setDesc}
        autoCapitalize="sentences"
        required
      />

      <Input
        label="Amount (₹)"
        placeholder="e.g. 185.00"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        leftIcon={<Text className="font-londrina text-base text-primary">₹</Text>}
        required
      />

      <View className="mb-3.5">
        <Text className="text-[15px] font-londrina-light text-text-secondary mb-2">
          Category
        </Text>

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
              setCategory(customCategory.trim());
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Add custom category"
            className={`py-1.5 px-3 rounded-full border-[1.5px] flex-row items-center ${
              isCustomCategory
                ? "bg-primary border-primary"
                : "bg-sage-tint border-primary"
            }`}
          >
            <Text
              className={`text-xs font-londrina ${
                isCustomCategory ? "text-white" : "text-primary"
              }`}
            >
              + Custom
            </Text>
          </TouchableOpacity>
        </View>

        {isCustomCategory && (
          <View className="mt-2.5 bg-sage-tint rounded-[14px] border-[1.5px] border-primary px-3.5 py-1">
            <TextInput
              placeholder="Type custom category (e.g. Gym, Books, Gaming)"
              placeholderTextColor="#6b726c"
              value={customCategory}
              onChangeText={(text) => {
                setCustomCategory(text);
                setCategory(text.trim());
              }}
              className="font-londrina text-sm text-primary py-2"
              autoFocus
            />
          </View>
        )}
      </View>

      <Button
        title="Log purchase & round up →"
        variant="primary"
        size="lg"
        onPress={handleLog}
        loading={logLoading}
      />
    </Card>
  );
};

export default LogPurchaseCard;
