import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
  TextInput,
} from "react-native";
import { Alert } from "../../utils/dialogs";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import {
  Plus,
  Edit3,
  Trash2,
  PieChart,
  Coffee,
  Utensils,
  BookOpen,
  ShoppingBag,
  Film,
  Tag,
  X,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { DEFAULT_CATEGORIES } from "../../constants/categories";
import {
  ScreenContainer,
  Header,
  Card,
  Chip,
  ProgressBar,
  Button,
  Skeleton,
  EmptyState,
} from "../../components/ui";

export const BudgetsScreen = () => {
  const navigation = useNavigation<any>();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [budgets, setBudgets] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    total_budgeted: 0,
    total_spent: 0,
    remaining: 0,
  });

  const [modalVisible, setModalVisible] = useState(false);
  const [editingBudget, setEditingBudget] = useState<any>(null);
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [limitAmount, setLimitAmount] = useState("");
  const [period, setPeriod] = useState<"monthly" | "weekly">("monthly");
  const [loadError, setLoadError] = useState<string | null>(null);

  const categories = DEFAULT_CATEGORIES;

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const loadBudgetData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiService.getBudgetsStatus();
      if (res) {
        setBudgets(res.budgets || []);
        setSummary({
          total_budgeted: Number(res.total_budgeted) || 0,
          total_spent: Number(res.total_spent) || 0,
          remaining: Number(res.remaining) || 0,
        });
        setLoadError(null);
      }
    } catch (e: any) {
      console.warn("Failed to load budgets:", e?.message);
      setLoadError(getErrorMessage(e, "Couldn't load your budgets."));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBudgetData();
    }, [loadBudgetData])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadBudgetData();
    setRefreshing(false);
  };

  const formatINR = (val: number): string => {
    return new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const handleOpenCreate = () => {
    triggerHaptic();
    setEditingBudget(null);
    setCategory(DEFAULT_CATEGORIES[0]);
    setCustomCategory("");
    setLimitAmount("");
    setPeriod("monthly");
    setModalVisible(true);
  };

  const handleOpenEdit = (budget: any) => {
    triggerHaptic();
    setEditingBudget(budget);
    setCategory(budget.category);
    setCustomCategory("");
    setLimitAmount(String(budget.limit_amount));
    setPeriod(budget.period === "weekly" ? "weekly" : "monthly");
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    const amountVal = parseFloat(limitAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      Alert.alert("Invalid Limit", "Please enter a budget limit amount greater than ₹0.");
      return;
    }

    const chosenCategory = customCategory.trim() || category;

    triggerHaptic();
    setLoading(true);
    setModalVisible(false);

    try {
      if (editingBudget) {
        await apiService.updateBudget(editingBudget.id, {
          limit_amount: amountVal,
          period,
        });
      } else {
        await apiService.createBudget({
          category: chosenCategory,
          limit_amount: amountVal,
          period,
        });
      }
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Ignore on web
      }
      await loadBudgetData();
    } catch (e: any) {
      Alert.alert(
        "Action Failed",
        getErrorMessage(e, "Failed to save budget changes. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (budget: any) => {
    triggerHaptic();
    Alert.alert(
      "Delete Budget",
      `Are you sure you want to remove the ${budget.category} budget limit?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            try {
              await apiService.deleteBudget(budget.id);
              await loadBudgetData();
            } catch (e: any) {
              Alert.alert("Error", getErrorMessage(e, "Failed to delete budget."));
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const getCategoryIcon = (catName: string) => {
    const c = (catName || "").toLowerCase();
    if (c === "coffee") return <Coffee size={16} color="#144a32" />;
    if (c === "dining" || c === "food") return <Utensils size={16} color="#144a32" />;
    if (c === "textbooks" || c === "education") return <BookOpen size={16} color="#144a32" />;
    if (c === "entertainment") return <Film size={16} color="#144a32" />;
    if (c === "shopping") return <ShoppingBag size={16} color="#144a32" />;
    return <Tag size={16} color="#144a32" />;
  };

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      className="pt-2"
    >
      <Header
        title="Budgets & Limits"
        subtitle="Stay comfortably within your student cycle"
        onBack={() => {
          triggerHaptic();
          navigation.goBack();
        }}
        backLabel="Back"
        showLogo
        logoSize={60}
        showNotification={false}
        rightAction={
          <TouchableOpacity
            onPress={handleOpenCreate}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="flex-row items-center px-3 py-2 rounded-full bg-primary"
            accessibilityRole="button"
            accessibilityLabel="Add new budget boundary"
          >
            <Plus size={14} color="#ffffff" />
            <Text className="text-xs font-londrina text-white ml-1">New Budget</Text>
          </TouchableOpacity>
        }
        className="mb-2"
      />

      {/* Summary Card (October Summary Style) */}
      <Card variant="default" padding="md" className="mb-3.5">
        <View className="flex-row items-baseline justify-between mb-3">
          <Text className="text-sm font-londrina-light text-text-muted">
            Budget Summary
          </Text>
          <View className="flex-row items-baseline">
            <Text className="text-[28px] font-londrina text-primary">
              ₹{formatINR(summary.total_budgeted)}
            </Text>
            <Text className="text-xs text-text-muted font-londrina-light ml-1.5">
              allocated
            </Text>
          </View>
        </View>

        <View className="flex-row gap-2.5 pt-2.5 border-t border-border-light">
          <View className="flex-1 bg-sage-tint border border-primary/30 rounded-[14px] p-2.5">
            <Text className="text-xs font-londrina-light text-text-muted">Total Spent</Text>
            <Text className="text-[18px] font-londrina text-primary mt-0.5">
              ₹{formatINR(summary.total_spent)}
            </Text>
          </View>
          <View className="flex-1 bg-sage-light border border-primary/40 rounded-[14px] p-2.5">
            <Text className="text-xs font-londrina-light text-text-secondary">Remaining</Text>
            <Text className="text-[18px] font-londrina text-primary mt-0.5">
              ₹{formatINR(summary.remaining)}
            </Text>
          </View>
        </View>
      </Card>

      {loadError && (
        <Card variant="sage" padding="md" className="mb-3">
          <Text className="text-xs text-primary font-londrina">{loadError}</Text>
        </Card>
      )}

      <View className="mb-2">
        <Text className="text-[17px] font-londrina text-primary mb-2.5">
          Category Limits
        </Text>

        {loading && budgets.length === 0 ? (
          <View className="gap-3 py-2">
            <Skeleton width="100%" height={90} className="rounded-[18px]" />
            <Skeleton width="100%" height={90} className="rounded-[18px]" />
            <Skeleton width="100%" height={90} className="rounded-[18px]" />
          </View>
        ) : budgets.length === 0 && !loadError ? (
          <Card variant="default" padding="lg" className="items-center my-3">
            <EmptyState
              title="No budgets set yet"
              description="Establish category spending limits (e.g. Coffee, Dining) to receive smart micro-savings suggestions."
              actionTitle="+ Set first budget"
              onAction={handleOpenCreate}
              icon={<PieChart size={30} color="#144a32" />}
            />
          </Card>
        ) : (
          <View className="gap-3">
            {budgets.map((b) => {
              const limit = Number(b.limit_amount) || 0;
              const spent = Number(b.spent_amount) || 0;
              const remaining = Number(b.remaining_amount) || 0;
              const isOver = Boolean(b.is_over_limit);
              const budgetStatus: "safe" | "warning" | "exceeded" =
                b.status || (isOver ? "exceeded" : "safe");
              const progressPct =
                typeof b.progress_percentage === "number"
                  ? b.progress_percentage
                  : isOver
                  ? 100
                  : 0;

              return (
                <Card
                  key={b.id}
                  variant="default"
                  padding="md"
                  className={budgetStatus === "exceeded" ? "border-danger" : ""}
                >
                  <View className="flex-row justify-between items-center mb-2.5">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View className="w-9 h-9 rounded-full bg-sage-light border border-primary items-center justify-center mr-2.5">
                        {getCategoryIcon(b.category)}
                      </View>
                      <View className="flex-1">
                        <Text
                          className="text-[17px] font-londrina text-primary"
                          numberOfLines={1}
                        >
                          {b.category}
                        </Text>
                        <Text className="text-xs text-text-muted font-londrina-light capitalize">
                          {b.period || "monthly"} cycle
                        </Text>
                      </View>
                    </View>

                    {budgetStatus === "exceeded" ? (
                      <Chip
                        label="Exceeded"
                        variant="danger"
                        icon={<AlertTriangle size={12} color="#ba1a1a" />}
                      />
                    ) : budgetStatus === "warning" ? (
                      <Chip
                        label="Near Limit"
                        variant="warning"
                        icon={<AlertTriangle size={12} color="#355f4d" />}
                      />
                    ) : (
                      <Chip
                        label="Within Limit"
                        variant="success"
                        icon={<CheckCircle2 size={12} color="#144a32" />}
                      />
                    )}
                  </View>

                  <ProgressBar
                    progress={progressPct}
                    height={8}
                    fillColor={
                      budgetStatus === "exceeded"
                        ? "bg-danger"
                        : budgetStatus === "warning"
                        ? "bg-sage"
                        : "bg-primary"
                    }
                    className="mb-2"
                  />

                  <View className="flex-row justify-between items-center py-0.5">
                    <Text className="text-xs text-text-secondary font-londrina-light">
                      Spent: <Text className="font-londrina text-primary">₹{formatINR(spent)}</Text>
                    </Text>
                    <Text className="text-xs text-text-secondary font-londrina-light">
                      Limit: <Text className="font-londrina text-primary">₹{formatINR(limit)}</Text>
                    </Text>
                  </View>

                  <View className="flex-row justify-between items-center mt-1.5 pt-2 border-t border-border-light">
                    <Text className="text-xs text-text-muted font-londrina-light">
                      Remaining balance:
                    </Text>
                    <Text
                      className={`text-sm font-londrina ${
                        isOver ? "text-danger" : "text-primary"
                      }`}
                    >
                      ₹{formatINR(remaining)}
                    </Text>
                  </View>

                  <View className="flex-row justify-end gap-2 mt-2.5 pt-2 border-t border-border-light">
                    <TouchableOpacity
                      onPress={() => handleOpenEdit(b)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      className="px-3 py-1.5 rounded-full bg-sage-light border border-primary flex-row items-center"
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${b.category} budget`}
                    >
                      <Edit3 size={12} color="#144a32" />
                      <Text className="text-xs font-londrina text-primary ml-1">Edit</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => handleDelete(b)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      className="px-3 py-1.5 rounded-full bg-danger-light border border-danger flex-row items-center"
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${b.category} budget`}
                    >
                      <Trash2 size={12} color="#ba1a1a" />
                      <Text className="text-xs font-londrina text-danger ml-1">Delete</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </View>

      {/* Modal Dialog */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-center px-5 bg-black/40"
        >
          <View className="bg-surface rounded-[22px] p-5 border-[1.5px] border-primary">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-[20px] font-londrina text-primary">
                {editingBudget ? "Edit Budget Limit" : "New Spending Limit"}
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                className="w-8 h-8 rounded-full bg-cream border border-primary items-center justify-center"
              >
                <X size={16} color="#144a32" />
              </TouchableOpacity>
            </View>

            {!editingBudget ? (
              <View className="mb-3.5">
                <Text className="text-xs font-londrina-light text-text-muted mb-2">
                  Category
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {categories.map((cat) => {
                    const isSelected = !customCategory.trim() && category === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => {
                          triggerHaptic();
                          setCustomCategory("");
                          setCategory(cat);
                        }}
                        className={`px-3 py-1.5 rounded-full border-[1.5px] ${
                          isSelected
                            ? "bg-primary border-primary"
                            : "bg-sage-tint border-primary"
                        }`}
                      >
                        <Text
                          className={`text-xs font-londrina ${
                            isSelected ? "text-white" : "text-primary"
                          }`}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={customCategory}
                  onChangeText={setCustomCategory}
                  placeholder="Or type your own category (e.g. Gym)"
                  placeholderTextColor="#6b726c"
                  maxLength={50}
                  className="mt-2.5 bg-cream border-[1.5px] border-primary rounded-[14px] px-3.5 py-2.5 text-sm text-primary font-londrina min-h-[44px]"
                  accessibilityLabel="Custom budget category"
                />
              </View>
            ) : (
              <View className="mb-3.5">
                <Text className="text-xs font-londrina-light text-text-muted mb-0.5">
                  Category
                </Text>
                <Text className="text-[18px] font-londrina text-primary">
                  {editingBudget.category}
                </Text>
              </View>
            )}

            <View className="mb-3.5">
              <Text className="text-xs font-londrina-light text-text-muted mb-2">
                Cycle
              </Text>
              <View className="flex-row gap-2">
                {(["monthly", "weekly"] as const).map((p) => {
                  const active = period === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      onPress={() => {
                        triggerHaptic();
                        setPeriod(p);
                      }}
                      className={`flex-1 py-2.5 rounded-[14px] border-[1.5px] items-center ${
                        active ? "bg-primary border-primary" : "bg-cream border-primary"
                      }`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        className={`text-sm font-londrina capitalize ${
                          active ? "text-white" : "text-primary"
                        }`}
                      >
                        {p}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View className="mb-4">
              <Text className="text-xs font-londrina-light text-text-muted mb-1.5">
                {period === "weekly" ? "Weekly" : "Monthly"} Limit Amount (₹)
              </Text>
              <TextInput
                value={limitAmount}
                onChangeText={(val) => setLimitAmount(val.replace(/[^0-9.]/g, ""))}
                placeholder="e.g. 5000"
                placeholderTextColor="#6b726c"
                keyboardType="decimal-pad"
                className="bg-cream border-[1.5px] border-primary rounded-[14px] px-3.5 py-2.5 text-base text-primary font-londrina min-h-[46px]"
              />
            </View>

            <Button
              title={editingBudget ? "Save Changes" : "Create Budget"}
              variant="primary"
              size="lg"
              onPress={handleSubmit}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
};

export default BudgetsScreen;
