import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { Card, ListItem, Skeleton } from "../../../components/ui";
import { Transaction } from "../../../types";
import { triggerHaptic } from "../../../utils/haptics";

interface Props {
  loading: boolean;
  transactions: Transaction[];
  onSeeAll: () => void;
  /** Open the screen where categories can be fixed and entries removed. */
  onManage: () => void;
}

export const RecentTransactionsCard = ({ loading, transactions, onSeeAll, onManage }: Props) => (
  <Card variant="default" padding="md" className="mb-6 shadow-card">
    <View className="flex-row items-center justify-between pb-2 mb-1 border-b border-border-light">
      <Text className="text-base font-bold text-text-primary font-sans">
        Recent Transactions
      </Text>
      <View className="flex-row items-center">
      <TouchableOpacity
        onPress={() => {
          triggerHaptic();
          onManage();
        }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        className="mr-4"
        accessibilityRole="button"
        accessibilityLabel="Fix categories or remove transactions"
      >
        <Text className="text-xs font-bold text-primary">Manage</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => {
          triggerHaptic();
          onSeeAll();
        }}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        className="flex-row items-center"
        accessibilityRole="button"
        accessibilityLabel="See all transactions"
      >
        <Text className="text-xs font-bold text-primary mr-0.5">
          See all
        </Text>
        <ArrowRight size={13} color="#144a32" />
      </TouchableOpacity>
      </View>
    </View>

    {loading && transactions.length === 0 ? (
      <View className="py-4">
        <Skeleton width="100%" height={44} className="mb-2" />
        <Skeleton width="100%" height={44} className="mb-2" />
        <Skeleton width="100%" height={44} />
      </View>
    ) : transactions.length === 0 ? (
      <View className="py-6 items-center justify-center">
        <Text className="text-xs text-text-muted italic text-center">
          No transactions yet. Log a purchase above to get started.
        </Text>
      </View>
    ) : (
      transactions.map((t, idx) => {
        const dateStr = t.date
          ? new Date(t.date).toLocaleDateString("en-IN", {
              month: "short",
              day: "numeric",
            })
          : "Recent";

        return (
          <ListItem
            key={t.trans_id || idx}
            title={t.merchant || t.description || "Purchase"}
            subtitle={`${t.category || "General"} • ${dateStr}${
              t.source === "bank_simulation" ? " • Simulated" : ""
            }`}
            amount={t.amount}
            isDebit={t.type !== "credit"}
            category={t.category}
            showDivider={idx < transactions.length - 1}
          />
        );
      })
    )}
  </Card>
);

export default RecentTransactionsCard;
