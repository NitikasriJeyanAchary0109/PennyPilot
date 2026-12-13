import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity, TextInput } from "react-native";
import { Alert } from "../../utils/dialogs";
import {
  Sparkles,
  Clock,
  Check,
  ShieldCheck,
  RefreshCw,
  Music,
  Tv,
  ShoppingBag,
  Zap,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { DEFAULT_CATEGORIES } from "../../constants/categories";
import {
  ScreenContainer,
  Header,
  Card,
  Chip,
  Button,
  Skeleton,
} from "../../components/ui";

const CATEGORIES = Array.from(new Set([...DEFAULT_CATEGORIES, "Electronics"]));

const getSubscriptionIcon = (subName: string) => {
  const norm = subName.toLowerCase();
  if (norm.includes("spotify") || norm.includes("music")) {
    return (
      <View className="w-9 h-9 rounded-full bg-sage-light items-center justify-center mr-3 border border-primary">
        <Music size={17} color="#144a32" />
      </View>
    );
  }
  if (norm.includes("amazon") || norm.includes("prime") || norm.includes("shop")) {
    return (
      <View className="w-9 h-9 rounded-full bg-sage-tint items-center justify-center mr-3 border border-primary">
        <ShoppingBag size={17} color="#144a32" />
      </View>
    );
  }
  if (norm.includes("netflix") || norm.includes("tv") || norm.includes("stream")) {
    return (
      <View className="w-9 h-9 rounded-full bg-sage-light items-center justify-center mr-3 border border-primary">
        <Tv size={17} color="#144a32" />
      </View>
    );
  }
  return (
    <View className="w-9 h-9 rounded-full bg-sage-tint items-center justify-center mr-3 border border-primary">
      <Zap size={17} color="#144a32" />
    </View>
  );
};

export const SubscriptionNegotiatorScreen = ({
  navigation,
}: {
  navigation: any;
}) => {
  const [activeTab, setActiveTab] = useState<"subscriptions" | "custom">("subscriptions");
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [selectedSub, setSelectedSub] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);
  const [subsError, setSubsError] = useState<string | null>(null);

  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [category, setCategory] = useState("Coffee");
  const [customCategory, setCustomCategory] = useState("");
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  const [evalLoading, setEvalLoading] = useState(false);
  const [evalResult, setEvalResult] = useState<any>(null);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const fetchSubscriptions = useCallback(async () => {
    try {
      setLoadingSubs(true);
      const res = await apiService.getNegotiatorSubscriptions();
      const list = Array.isArray(res) ? res : [];
      setSubscriptions(list);
      setSelectedSub(list.length > 0 ? list[0] : null);
      setSubsError(null);
    } catch (e: any) {
      console.warn("Failed to fetch subscriptions:", e?.message);
      setSubsError(getErrorMessage(e, "Couldn't load your subscriptions."));
    } finally {
      setLoadingSubs(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  const handleSyncSubscriptions = async () => {
    try {
      triggerHaptic();
      setSyncing(true);
      const res = await apiService.syncSubscriptions();
      const list = Array.isArray(res?.subscriptions) ? res.subscriptions : [];
      setSubscriptions(list);
      setSelectedSub(list.length > 0 ? list[0] : null);
      setSubsError(null);
      Alert.alert("Rescan complete", res?.message);
    } catch (e: any) {
      Alert.alert("Rescan failed", getErrorMessage(e, "Couldn't rescan your transactions."));
    } finally {
      setSyncing(false);
    }
  };

  const formatINR = (val: number | string | null | undefined): string => {
    const num = typeof val === "number" ? val : parseFloat(String(val || 0));
    return new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(isNaN(num) ? 0 : num);
  };

  const handleEvaluate = async () => {
    triggerHaptic();
    setEvalResult(null);

    let priceNum = 0;
    let cat = "";
    let desc = "";

    if (activeTab === "subscriptions") {
      if (!selectedSub) {
        Alert.alert("Selection Required", "Please select a recurring subscription to evaluate.");
        return;
      }
      priceNum = Number(selectedSub.amount) || 0;
      cat = selectedSub.category || "Subscriptions";
      desc = selectedSub.name;
    } else {
      if (!itemName.trim() || !itemPrice.trim()) {
        Alert.alert("Input Required", "Please enter both an item name and expected price.");
        return;
      }
      priceNum = parseFloat(itemPrice);
      if (isNaN(priceNum) || priceNum <= 0) {
        Alert.alert("Invalid Price", "Please enter a valid price amount greater than ₹0.");
        return;
      }
      cat = isCustomCategory ? (customCategory.trim() || "Custom") : category;
      desc = itemName.trim();
    }

    try {
      setEvalLoading(true);
      const res = await apiService.evaluatePurchase({
        price: priceNum,
        category: cat,
        description: desc,
        kind: activeTab === "subscriptions" ? "pause" : "purchase",
      });
      setEvalResult(res);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // Ignore on web
      }
    } catch (e: any) {
      Alert.alert("Couldn't evaluate", getErrorMessage(e, "Failed to run the evaluation."));
    } finally {
      setEvalLoading(false);
    }
  };

  const handleHowToPause = () => {
    triggerHaptic();
    Alert.alert(
      `Pausing ${selectedSub?.name}`,
      `Penny Pilot can't pause subscriptions for you. Open ${
        selectedSub?.merchant || "the provider's"
      } app or website and pause or cancel it there. Once you've kept the ₹${formatINR(
        selectedSub?.amount
      )}, record it from a goal using a manual deposit.`
    );
  };

  return (
    <ScreenContainer className="pt-2">
      <Header
        title="Purchase Check"
        subtitle="See budget & goal impact before spending"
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

      {/* Mode Switcher Tabs */}
      <View className="flex-row bg-sage-tint p-1 rounded-[16px] border-[1.5px] border-primary mb-3.5">
        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            setActiveTab("subscriptions");
            setEvalResult(null);
          }}
          activeOpacity={0.8}
          className={`flex-1 py-2 px-3 rounded-[12px] items-center flex-row justify-center min-h-[42px] ${
            activeTab === "subscriptions" ? "bg-primary" : ""
          }`}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "subscriptions" }}
        >
          <ShieldCheck
            size={14}
            color={activeTab === "subscriptions" ? "#ffffff" : "#355f4d"}
          />
          <Text
            className={`text-sm ml-1.5 font-londrina ${
              activeTab === "subscriptions" ? "text-white" : "text-text-secondary"
            }`}
          >
            Subscription Pause
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            setActiveTab("custom");
            setEvalResult(null);
          }}
          activeOpacity={0.8}
          className={`flex-1 py-2 px-3 rounded-[12px] items-center flex-row justify-center min-h-[42px] ${
            activeTab === "custom" ? "bg-primary" : ""
          }`}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === "custom" }}
        >
          <Sparkles
            size={14}
            color={activeTab === "custom" ? "#ffffff" : "#355f4d"}
          />
          <Text
            className={`text-sm ml-1.5 font-londrina ${
              activeTab === "custom" ? "text-white" : "text-text-secondary"
            }`}
          >
            Custom Purchase
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === "subscriptions" ? (
        <Card variant="default" padding="md" className="mb-3.5">
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-[19px] font-londrina text-primary">
              Recurring Subscriptions
            </Text>
            <View className="bg-sage-light border border-primary px-2.5 py-0.5 rounded-full">
              <Text className="text-xs font-londrina text-primary">
                From your transactions
              </Text>
            </View>
          </View>

          <Text className="text-xs text-text-muted font-londrina-light mb-3">
            Select a subscription to see how much sooner you'd reach your goal if you saved that money instead.
          </Text>

          <View className="flex-row items-center justify-between bg-sage-tint p-2.5 rounded-[14px] border border-primary/40 mb-3">
            <View className="flex-1 pr-2">
              <Text className="text-xs font-londrina text-primary">
                Detected from payments you've logged or imported
              </Text>
              <Text className="text-xs text-text-muted font-londrina-light">
                Penny Pilot isn't connected to your bank or UPI
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleSyncSubscriptions}
              disabled={syncing}
              className="py-1.5 px-3 rounded-full bg-surface border-[1.5px] border-primary flex-row items-center"
            >
              <RefreshCw size={12} color="#144a32" />
              <Text className="text-xs font-londrina text-primary ml-1.5">
                {syncing ? "Scanning..." : "Rescan"}
              </Text>
            </TouchableOpacity>
          </View>

          {loadingSubs ? (
            <View className="gap-2 py-2">
              <Skeleton width="100%" height={60} className="rounded-[14px]" />
              <Skeleton width="100%" height={60} className="rounded-[14px]" />
              <Skeleton width="100%" height={60} className="rounded-[14px]" />
            </View>
          ) : subsError ? (
            <Text className="text-xs text-danger text-center py-3 font-londrina">
              {subsError}
            </Text>
          ) : subscriptions.length === 0 ? (
            <Text className="text-xs text-text-muted text-center py-3 font-londrina-light">
              No subscriptions found in your transactions yet. Log or import a payment (for example Netflix or Spotify) and tap Rescan.
            </Text>
          ) : (
            <View className="gap-2 mb-3">
              {subscriptions.map((sub) => {
                const isSelected = selectedSub?.id === sub.id;
                return (
                  <TouchableOpacity
                    key={sub.id}
                    onPress={() => {
                      triggerHaptic();
                      setSelectedSub(sub);
                      setEvalResult(null);
                    }}
                    activeOpacity={0.8}
                    className={`p-3 rounded-[14px] border-[1.5px] ${
                      isSelected
                        ? "bg-sage-light border-primary"
                        : "bg-cream border-primary/40"
                    }`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center flex-1 pr-2">
                        {getSubscriptionIcon(sub.name)}
                        <View className="flex-1">
                          <View className="flex-row items-center flex-wrap">
                            <Text className="text-[16px] font-londrina text-primary">
                              {sub.name}
                            </Text>
                            {sub.auto_tracked && (
                              <View className="ml-1.5 bg-surface border border-primary/50 px-2 py-0.5 rounded-full">
                                <Text className="text-xs font-londrina text-primary">
                                  Tracked
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text className="text-xs text-text-muted font-londrina-light mt-0.5">
                            {sub.billing_date ? `Last charged ${sub.billing_date}` : "Monthly billing"} • ≈ ₹{formatINR(sub.annual_cost)}/yr
                          </Text>
                        </View>
                      </View>

                      <View className="items-end pl-1">
                        <Text className="text-[15px] font-londrina text-primary">
                          ₹{formatINR(sub.amount)}
                          <Text className="text-xs text-text-muted font-londrina-light">
                            /mo
                          </Text>
                        </Text>
                        <View
                          className={`w-5 h-5 rounded-full items-center justify-center mt-1 ${
                            isSelected ? "bg-primary" : "border border-primary bg-surface"
                          }`}
                        >
                          {isSelected && <Check size={11} color="#ffffff" />}
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Button
            title={evalLoading ? "Analyzing..." : "See Pause Impact →"}
            variant="primary"
            size="lg"
            onPress={handleEvaluate}
            loading={evalLoading}
            disabled={evalLoading || !selectedSub}
          />
        </Card>
      ) : (
        <Card variant="default" padding="md" className="mb-3.5">
          <Text className="text-[19px] font-londrina text-primary mb-0.5">
            Evaluate a Desired Purchase
          </Text>
          <Text className="text-xs text-text-muted font-londrina-light mb-3">
            Thinking of buying something non-essential? Penny Pilot checks it against your budget and goal pace.
          </Text>

          <View className="mb-3">
            <Text className="text-xs font-londrina-light text-text-secondary mb-1 ml-0.5">
              Item Name
            </Text>
            <TextInput
              value={itemName}
              onChangeText={setItemName}
              placeholder="e.g. Wireless Noise-Cancelling Headphones"
              placeholderTextColor="#6b726c"
              className="bg-cream border-[1.5px] border-primary rounded-[14px] px-3.5 py-2.5 text-sm text-primary font-londrina min-h-[44px]"
            />
          </View>

          <View className="mb-3">
            <Text className="text-xs font-londrina-light text-text-secondary mb-1 ml-0.5">
              Estimated Price (₹)
            </Text>
            <TextInput
              value={itemPrice}
              onChangeText={(val) => setItemPrice(val.replace(/[^0-9.]/g, ""))}
              placeholder="e.g. 2499"
              placeholderTextColor="#6b726c"
              keyboardType="decimal-pad"
              className="bg-cream border-[1.5px] border-primary rounded-[14px] px-3.5 py-2.5 text-sm text-primary font-londrina min-h-[44px]"
            />
          </View>

          <View className="mb-3.5">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-xs font-londrina-light text-text-secondary">
                Category
              </Text>
              <View className="bg-sage-tint border border-primary/40 px-2.5 py-0.5 rounded-full">
                <Text className="text-xs font-londrina text-primary">
                  Or type custom category
                </Text>
              </View>
            </View>

            <View className="flex-row flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const isSelected = !isCustomCategory && category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => {
                      triggerHaptic();
                      setIsCustomCategory(false);
                      setCategory(cat);
                    }}
                    className={`px-3 py-1.5 rounded-full border-[1.5px] ${
                      isSelected ? "bg-primary border-primary" : "bg-surface border-primary"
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
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic();
                  setIsCustomCategory(true);
                  if (customCategory.trim()) {
                    setCategory(customCategory.trim());
                  }
                }}
                className={`px-3 py-1.5 rounded-full border-[1.5px] ${
                  isCustomCategory ? "bg-primary border-primary" : "bg-sage-tint border-primary"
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
              <View className="mt-2 bg-cream rounded-[14px] border-[1.5px] border-primary px-3.5 py-1">
                <TextInput
                  placeholder="Type custom category (e.g. Subscriptions, Streaming)"
                  placeholderTextColor="#6b726c"
                  value={customCategory}
                  onChangeText={(val) => {
                    setCustomCategory(val);
                    setCategory(val.trim() || "Other");
                  }}
                  className="font-londrina text-sm text-primary py-2"
                  autoFocus
                />
              </View>
            )}
          </View>

          <Button
            title={evalLoading ? "Analyzing..." : "Should I Buy This?"}
            variant="primary"
            size="lg"
            onPress={handleEvaluate}
            loading={evalLoading}
            disabled={evalLoading || !itemName || !itemPrice}
          />
        </Card>
      )}

      {evalResult && (
        <Card variant="sage" padding="md" className="mb-3">
          <View className="flex-row items-center justify-between mb-2 pb-2 border-b border-primary/20">
            <View className="flex-row items-center">
              <Sparkles size={15} color="#144a32" />
              <Text className="text-[16px] font-londrina text-primary ml-1.5">
                AI Recommendation
              </Text>
            </View>

            <Chip
              label={
                evalResult.budget_status === "exceeded"
                  ? "Over budget"
                  : evalResult.budget_status === "warning"
                  ? "Near budget limit"
                  : evalResult.budget_status === "no_budget"
                  ? "No budget set"
                  : "Within budget"
              }
              variant={
                evalResult.budget_status === "exceeded"
                  ? "danger"
                  : evalResult.budget_status === "warning"
                  ? "warning"
                  : evalResult.budget_status === "no_budget"
                  ? "default"
                  : "success"
              }
            />
          </View>

          <Text className="text-sm text-primary font-londrina-light leading-snug mb-3">
            "{evalResult.advice}"
          </Text>

          {evalResult.goal_impact && (
            <View className="bg-surface p-3 rounded-[14px] border border-primary mb-3">
              <View className="flex-row items-center mb-1">
                <Clock size={13} color="#144a32" />
                <Text className="text-xs font-londrina text-primary ml-1.5">
                  Goal Timeline Impact
                </Text>
              </View>
              <Text className="text-xs text-text-secondary font-londrina-light leading-snug">
                {evalResult.goal_impact}
              </Text>
            </View>
          )}

          {activeTab === "subscriptions" && selectedSub && (
            <Button
              title={`How to pause ${selectedSub.name}`}
              variant="secondary"
              size="md"
              onPress={handleHowToPause}
            />
          )}
        </Card>
      )}
    </ScreenContainer>
  );
};

export default SubscriptionNegotiatorScreen;
