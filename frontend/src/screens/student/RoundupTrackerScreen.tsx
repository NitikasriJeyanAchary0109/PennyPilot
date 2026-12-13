import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import {
  ShoppingBag,
  Coffee,
  Car,
  Utensils,
  Receipt,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  Header,
  Card,
  Skeleton,
  EmptyState,
  CoinJarDuotone,
} from "../../components/ui";

interface TransactionActivity {
  id: string;
  merchant: string;
  time: string;
  category: string;
  amount: number;
  roundup: number;
  simulated: boolean;
}

const FILTERS: { label: string; sinceDays?: number }[] = [
  { label: "All Time" },
  { label: "Last 30 Days", sinceDays: 30 },
  { label: "Past 7 Days", sinceDays: 7 },
];

export const RoundupTrackerScreen = ({ navigation }: { navigation: any }) => {
  const [selectedFilter, setSelectedFilter] = useState(FILTERS[0]);
  const [activities, setActivities] = useState<TransactionActivity[]>([]);
  const [totalSaved, setTotalSaved] = useState<number>(0);
  const [roundupCount, setRoundupCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const latestRequest = useRef(0);

  const loadData = useCallback(async () => {
    const requestId = ++latestRequest.current;
    const isStale = () => requestId !== latestRequest.current;
    try {
      setLoading(true);
      const { sinceDays } = selectedFilter;

      const [stats, txs] = await Promise.all([
        apiService.getRoundupStats(sinceDays),
        apiService.getTransactions({ hasRoundup: true, sinceDays, limit: 100 }),
      ]);
      if (isStale()) return;

      setTotalSaved(Number(stats.total_saved) || 0);
      setRoundupCount(Number(stats.roundup_transactions_count) || 0);
      setActivities(
        txs.map((t: any) => ({
          id: String(t.trans_id),
          merchant: t.merchant || "Purchase",
          time: new Date(t.date).toLocaleDateString("en-IN", {
            month: "short",
            day: "numeric",
          }),
          category: t.category || "General",
          amount: Number(t.amount) || 0,
          roundup: Number(t.round_up_amount) || 0,
          simulated: t.source === "bank_simulation",
        }))
      );
      setError(null);
    } catch (e: any) {
      if (isStale()) return;
      console.warn("Failed to load roundups activity:", e?.message);
      setError(getErrorMessage(e, "Couldn't load your round-ups."));
    } finally {
      if (!isStale()) setLoading(false);
    }
  }, [selectedFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const formatINR = (val: number): string => {
    return new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const getCategoryIcon = (category: string) => {
    const cat = (category || "").toLowerCase();
    if (cat.includes("coffee") || cat.includes("cafe")) {
      return <Coffee size={16} color="#144a32" />;
    }
    if (cat.includes("food") || cat.includes("dining") || cat.includes("swiggy")) {
      return <Utensils size={16} color="#144a32" />;
    }
    if (cat.includes("transport") || cat.includes("uber") || cat.includes("ola") || cat.includes("travel")) {
      return <Car size={16} color="#144a32" />;
    }
    if (cat.includes("shop") || cat.includes("store")) {
      return <ShoppingBag size={16} color="#144a32" />;
    }
    return <Receipt size={16} color="#144a32" />;
  };

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      className="pt-2"
    >
      <Header
        title="Round-ups"
        subtitle="Automatic spare change into your active jar"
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

      {/* Stitch Auto-Saved Summary Card */}
      <Card variant="default" padding="md" className="mb-3">
        <View className="flex-row gap-2 mb-3">
          {FILTERS.map((filter) => {
            const isSelected = selectedFilter.label === filter.label;
            return (
              <TouchableOpacity
                key={filter.label}
                onPress={() => {
                  triggerHaptic();
                  setSelectedFilter(filter);
                }}
                activeOpacity={0.8}
                className={`flex-1 py-1.5 px-2 rounded-full border items-center justify-center ${
                  isSelected
                    ? "bg-primary border-primary"
                    : "bg-sage-tint border-primary"
                }`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <Text
                  className={`text-xs font-londrina ${
                    isSelected ? "text-white" : "text-primary"
                  }`}
                  numberOfLines={1}
                >
                  {filter.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-[32px] leading-[36px] font-londrina text-primary">
              ₹{formatINR(totalSaved)}
            </Text>
            <View className="flex-row items-center mt-0.5">
              <Text className="text-xs text-text-secondary font-londrina-light">
                total auto-saved ·{" "}
              </Text>
              <Text className="text-xs font-londrina text-primary">
                {roundupCount} round-up{roundupCount === 1 ? "" : "s"}
              </Text>
            </View>
          </View>
          <View className="w-14 h-14 rounded-full bg-sage-light border border-primary items-center justify-center">
            <CoinJarDuotone size={36} strokeColor="#144a32" />
          </View>
        </View>
      </Card>

      <TouchableOpacity
        onPress={() => {
          triggerHaptic();
          navigation.navigate("RoundupSettings");
        }}
        className="self-start min-h-[40px] justify-center mb-2.5 px-3.5 py-1.5 rounded-full bg-sage-light border border-primary"
        accessibilityRole="button"
        accessibilityLabel="Change how purchases round up"
      >
        <Text className="text-xs font-londrina text-primary">
          Change how purchases round up →
        </Text>
      </TouchableOpacity>

      <View className="mb-2">
        <Text className="text-[18px] font-londrina text-primary mb-2">
          Activity
        </Text>

        {error && (
          <Card variant="sage" padding="md" className="mb-3">
            <Text className="text-xs text-primary font-londrina">{error}</Text>
          </Card>
        )}

        {loading && activities.length === 0 ? (
          <View className="gap-2.5 py-2">
            <Skeleton width="100%" height={66} className="rounded-[18px]" />
            <Skeleton width="100%" height={66} className="rounded-[18px]" />
            <Skeleton width="100%" height={66} className="rounded-[18px]" />
          </View>
        ) : activities.length === 0 && !error ? (
          <Card variant="default" padding="lg" className="items-center my-3">
            <EmptyState
              title="No round-ups in this period"
              description="Log a purchase from the Home screen (with an active savings goal) to see round-up micro-deposits here."
              actionTitle="Go to Home →"
              onAction={() => navigation.navigate("Home")}
              icon={<CoinJarDuotone size={30} strokeColor="#144a32" />}
            />
          </Card>
        ) : activities.length === 0 ? null : (
          <Card variant="default" padding="none">
            {activities.map((item, idx) => (
              <View
                key={item.id}
                className={`px-3.5 py-2.5 flex-row items-center justify-between ${
                  idx < activities.length - 1 ? "border-b border-border-light" : ""
                }`}
              >
                <View className="flex-row items-center flex-1 mr-2">
                  <View className="w-9 h-9 rounded-full bg-sage-tint border border-primary items-center justify-center mr-3">
                    {getCategoryIcon(item.category)}
                  </View>
                  <View className="flex-1">
                    <Text className="text-[16px] font-londrina text-primary" numberOfLines={1}>
                      {item.merchant}
                    </Text>
                    <Text className="text-xs text-text-muted font-londrina-light">
                      {item.category} • {item.time}
                      {item.simulated ? " • Simulated" : ""}
                    </Text>
                  </View>
                </View>

                <View className="items-end">
                  <View className="px-2.5 py-0.5 rounded-full bg-sage-light border border-primary">
                    <Text className="text-xs font-londrina text-primary">
                      {item.roundup > 0 ? `+₹${formatINR(item.roundup)}` : "₹0.00"}
                    </Text>
                  </View>
                  <Text className="text-xs text-text-muted font-londrina-light mt-0.5">
                    spent ₹{formatINR(item.amount)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        )}
      </View>
    </ScreenContainer>
  );
};

export default RoundupTrackerScreen;
