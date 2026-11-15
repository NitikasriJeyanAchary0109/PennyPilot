import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ArrowLeft, Receipt, Trash2 } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { ALL_CATEGORIES } from "../../constants/categories";
import { Alert, confirmAction } from "../../utils/dialogs";
import {
  ScreenContainer,
  Card,
  Chip,
  Input,
  Button,
  Skeleton,
  EmptyState,
  ErrorState,
} from "../../components/ui";

interface TransactionRow {
  trans_id: number;
  amount: number;
  category: string;
  merchant: string;
  type: string;
  date: string;
  round_up_amount: number;
  is_round_up_applied: boolean;
  source: string;
}

const SOURCE_LABEL: Record<string, string> = {
  csv_import: "Imported",
  bank_simulation: "Simulated",
};

const formatINR = (val: number) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);

export const TransactionsScreen = () => {
  const navigation = useNavigation<any>();
  const [rows, setRows] = useState<TransactionRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [openId, setOpenId] = useState<number | null>(null);
  const [merchant, setMerchant] = useState("");
  const [category, setCategory] = useState("");
  const [applyToMerchant, setApplyToMerchant] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const haptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const load = useCallback(async (query: string) => {
    try {
      const data = await apiService.getTransactions({
        limit: 100,
        search: query.trim() || undefined,
      });
      setRows(data);
      setError(null);
    } catch (e: any) {
      setError(getErrorMessage(e, "Couldn't load your transactions."));
    } finally {
      setLoading(false);
    }
  }, []);

  // Re-query shortly after the user stops typing.
  useEffect(() => {
    const timer = setTimeout(() => load(search), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [search, load]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load(search);
    setRefreshing(false);
  };

  const open = (row: TransactionRow) => {
    haptic();
    if (openId === row.trans_id) {
      setOpenId(null);
      return;
    }
    setOpenId(row.trans_id);
    setMerchant(row.merchant);
    setCategory(row.category);
    setApplyToMerchant(false);
    setFormError(null);
  };

  const save = async (row: TransactionRow) => {
    const name = merchant.trim();
    if (!name) return setFormError("The merchant can't be empty.");
    const changes: { merchant?: string; category?: string } = {};
    if (name !== row.merchant) changes.merchant = name;
    if (category !== row.category) changes.category = category;
    if (!changes.merchant && !changes.category) {
      setOpenId(null);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await apiService.updateTransaction(
        row.trans_id,
        changes,
        applyToMerchant && Boolean(changes.category)
      );
      setOpenId(null);
      await load(search);
    } catch (e: any) {
      setFormError(getErrorMessage(e, "Couldn't save your changes."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: TransactionRow) => {
    haptic();
    const ok = await confirmAction(
      "Delete this transaction?",
      row.is_round_up_applied
        ? `${row.merchant} (₹${formatINR(row.amount)}) will be removed and its ₹${formatINR(
            row.round_up_amount
          )} round-up taken back out of your savings.`
        : `${row.merchant} (₹${formatINR(row.amount)}) will be removed.`,
      "Delete"
    );
    if (!ok) return;
    try {
      await apiService.deleteTransaction(row.trans_id);
      setOpenId(null);
      await load(search);
    } catch (e: any) {
      Alert.alert("Couldn't delete it", getErrorMessage(e, "Please try again."));
    }
  };

  const categoryChoices = Array.from(new Set([...ALL_CATEGORIES, category])).filter(Boolean);

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh} className="pt-2 pb-8">
      <View className="flex-row items-center mb-4">
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          className="w-10 h-10 rounded-full bg-white border border-border items-center justify-center mr-3 shadow-card"
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <ArrowLeft size={20} color="#144a32" />
        </TouchableOpacity>
        <View>
          <Text className="text-lg font-bold text-text-primary font-sans">Transactions</Text>
          <Text className="text-[11px] text-text-muted font-sans">
            Tap one to fix its category or remove it
          </Text>
        </View>
      </View>

      <Input
        value={search}
        onChangeText={setSearch}
        placeholder="Search merchant or description"
        autoCapitalize="none"
        accessibilityLabel="Search transactions"
      />

      {error ? (
        <ErrorState message={error} onRetry={() => load(search)} />
      ) : loading ? (
        <View className="py-2">
          <Skeleton width="100%" height={64} className="rounded-card mb-3" />
          <Skeleton width="100%" height={64} className="rounded-card mb-3" />
          <Skeleton width="100%" height={64} className="rounded-card" />
        </View>
      ) : rows.length === 0 ? (
        <Card variant="default" padding="lg" className="my-4 shadow-card">
          <EmptyState
            title={search ? "No matches" : "No transactions yet"}
            description={
              search
                ? "Try a different word."
                : "Log a purchase on Home or import a bank statement and it will show up here."
            }
            icon={<Receipt size={32} color="#144a32" />}
          />
        </Card>
      ) : (
        rows.map((row) => {
          const isOpen = openId === row.trans_id;
          const tag = SOURCE_LABEL[row.source];
          return (
            <Card
              key={row.trans_id}
              variant="default"
              padding="md"
              className="shadow-card mb-3"
            >
              <TouchableOpacity
                onPress={() => open(row)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`${row.merchant}, ${row.category}, ₹${formatINR(row.amount)}`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 mr-3">
                    <Text className="text-sm font-bold text-text-primary font-sans" numberOfLines={1}>
                      {row.merchant}
                    </Text>
                    <Text className="text-[11px] text-text-muted font-sans mt-0.5">
                      {new Date(row.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                      {" · "}
                      {row.category}
                      {tag ? ` · ${tag}` : ""}
                    </Text>
                  </View>
                  <Text
                    className={`text-sm font-bold font-sans ${
                      row.type === "credit" ? "text-primary" : "text-text-primary"
                    }`}
                  >
                    {row.type === "credit" ? "+" : "−"}₹{formatINR(row.amount)}
                  </Text>
                </View>
              </TouchableOpacity>

              {isOpen && (
                <View className="mt-3 pt-3 border-t border-border/50">
                  <Input label="Merchant" value={merchant} onChangeText={setMerchant} maxLength={100} />
                  <Text className="text-xs font-semibold text-text-primary mb-2 ml-0.5">Category</Text>
                  <View className="flex-row flex-wrap mb-3">
                    {categoryChoices.map((name) => (
                      <Chip
                        key={name}
                        label={name}
                        selected={category === name}
                        onPress={() => setCategory(name)}
                        className="mr-2 mb-2"
                      />
                    ))}
                  </View>
                  {category !== row.category && (
                    <TouchableOpacity
                      onPress={() => setApplyToMerchant((v) => !v)}
                      activeOpacity={0.8}
                      className="flex-row items-center mb-3"
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: applyToMerchant }}
                      accessibilityLabel={`Also change every other ${row.merchant} transaction`}
                    >
                      <View
                        className={`w-5 h-5 rounded border mr-2 items-center justify-center ${
                          applyToMerchant ? "bg-primary border-primary" : "bg-white border-border"
                        }`}
                      >
                        {applyToMerchant && <Text className="text-white text-[11px] font-bold">✓</Text>}
                      </View>
                      <Text className="text-xs text-text-secondary font-sans flex-1">
                        Also change every other “{row.merchant}” transaction
                      </Text>
                    </TouchableOpacity>
                  )}
                  {formError && (
                    <Text className="text-xs text-danger font-sans mb-3" accessibilityRole="alert">
                      {formError}
                    </Text>
                  )}
                  <Button title="Save" onPress={() => save(row)} loading={saving} />
                  <TouchableOpacity
                    onPress={() => remove(row)}
                    activeOpacity={0.8}
                    className="flex-row items-center justify-center mt-3 py-2"
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${row.merchant} transaction`}
                  >
                    <Trash2 size={14} color="#b3261e" />
                    <Text className="text-xs font-bold text-danger font-sans ml-1.5">
                      Delete transaction
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </Card>
          );
        })
      )}
    </ScreenContainer>
  );
};

export default TransactionsScreen;
