import React, { useState, useEffect, useCallback, useRef } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { Receipt, Trash2, Plus, Search } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { ALL_CATEGORIES } from "../../constants/categories";
import { Alert, confirmAction } from "../../utils/dialogs";
import {
  ScreenContainer,
  Header,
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

// Restrict free-text fields (Source, Merchant, Search) to string characters only (no digits/special symbols).
const NON_TEXT_CHAR_RE = /[^A-Za-z\u00C0-\u024F\s'.&-]/g;
const HAS_LETTER_RE = /[A-Za-z\u00C0-\u024F]/;

const sanitizeTextOnly = (raw: string) => {
  const value = raw.replace(NON_TEXT_CHAR_RE, "");
  return { value, hadInvalidChars: value !== raw };
};

const sanitizeAmountInput = (raw: string) => {
  const digitsAndDots = raw.replace(/[^0-9.]/g, "");
  const dotIdx = digitsAndDots.indexOf(".");
  let value = digitsAndDots;
  if (dotIdx !== -1) {
    const intPart = digitsAndDots.slice(0, dotIdx);
    const decPart = digitsAndDots.slice(dotIdx + 1).replace(/\./g, "").slice(0, 2);
    value = `${intPart}.${decPart}`;
  }
  return { value, hadInvalidChars: value !== raw };
};

const formatINR = (val: number) =>
  new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);

export const TransactionsScreen = () => {
  const navigation = useNavigation<any>();
  const PAGE_SIZE = 50;
  const [rows, setRows] = useState<TransactionRow[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [incomeOpen, setIncomeOpen] = useState(false);
  const [incomeSource, setIncomeSource] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("");
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [merchantError, setMerchantError] = useState<string | null>(null);
  const [savingIncome, setSavingIncome] = useState(false);
  const [incomeError, setIncomeError] = useState<string | null>(null);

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

  const latestRequest = useRef(0);

  const load = useCallback(async (query: string, cat: string, offset = 0, append = false) => {
    const requestId = ++latestRequest.current;
    const isStale = () => requestId !== latestRequest.current;
    try {
      const data = await apiService.getTransactions({
        limit: PAGE_SIZE,
        offset,
        search: query.trim() || undefined,
        category: cat !== "All" ? cat : undefined,
      });
      if (isStale()) return;
      setRows((prev) => (append ? [...prev, ...data] : data));
      setHasMore(data.length === PAGE_SIZE);
      setError(null);
    } catch (e: any) {
      if (isStale()) return;
      setError(getErrorMessage(e, "Couldn't load your transactions."));
    } finally {
      if (!isStale()) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(
      () => load(search, selectedCategory, 0, false),
      search ? 350 : 0
    );
    return () => clearTimeout(timer);
  }, [search, selectedCategory, load]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await load(search, selectedCategory, 0, false);
    setRefreshing(false);
  };

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    await load(search, selectedCategory, rows.length, true);
  };

  const handleLogIncome = async () => {
    const sourceText = incomeSource.trim();
    const numericAmount = parseFloat(incomeAmount.trim());
    if (!sourceText || !HAS_LETTER_RE.test(sourceText)) {
      setSourceError("Enter a valid income source using letters only (e.g. Allowance, Internship).");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setAmountError("Enter a valid amount greater than ₹0.");
      return;
    }
    setSourceError(null);
    setAmountError(null);
    setIncomeError(null);
    setSavingIncome(true);
    try {
      await apiService.createTransaction({
        amount: numericAmount,
        category: "Income",
        merchant: sourceText,
        description: sourceText,
        type: "credit",
        applyRoundup: false,
      });
      haptic();
      setIncomeSource("");
      setIncomeAmount("");
      setSourceError(null);
      setAmountError(null);
      setIncomeOpen(false);
      await load(search, selectedCategory, 0, false);
    } catch (e: any) {
      setIncomeError(getErrorMessage(e, "Couldn't record income."));
    } finally {
      setSavingIncome(false);
    }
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
    setMerchantError(null);
    setFormError(null);
  };

  const save = async (row: TransactionRow) => {
    const name = merchant.trim();
    if (!name) {
      setMerchantError("The merchant can't be empty.");
      return;
    }
    if (name !== row.merchant && !HAS_LETTER_RE.test(name)) {
      setMerchantError("Merchant name accepts letters and spaces only.");
      return;
    }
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
      await load(search, selectedCategory, 0, false);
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
      await load(search, selectedCategory, 0, false);
    } catch (e: any) {
      Alert.alert("Couldn't delete it", getErrorMessage(e, "Please try again."));
    }
  };

  const categoryChoices = Array.from(new Set([...ALL_CATEGORIES, category])).filter(Boolean);
  const filterCategories = ["All", "Income", ...ALL_CATEGORIES];

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh} className="pt-2">
      <Header
        title="Transactions"
        subtitle="Tap a row to fix category or remove"
        onBack={() => navigation.goBack()}
        backLabel="Back"
        showLogo
        logoSize={60}
        showNotification={false}
        rightAction={
          <TouchableOpacity
            onPress={() => {
              haptic();
              setIncomeError(null);
              setIncomeOpen((v) => !v);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            className="flex-row items-center px-3 py-2 rounded-full bg-primary"
            accessibilityRole="button"
            accessibilityLabel="Log income"
          >
            <Plus size={14} color="#ffffff" />
            <Text className="text-xs font-londrina text-white ml-1">Income</Text>
          </TouchableOpacity>
        }
        className="mb-2"
      />

      {incomeOpen && (
        <Card variant="default" padding="md" className="mb-3">
          <Text className="text-[18px] font-londrina text-primary mb-2">
            Log income / credit
          </Text>
          <Input
            label="Source"
            value={incomeSource}
            onChangeText={(val) => {
              const { value, hadInvalidChars } = sanitizeTextOnly(val);
              setIncomeSource(value);
              setSourceError(
                hadInvalidChars ? "Source accepts letters and spaces only (no numbers or symbols)." : null
              );
              if (incomeError) setIncomeError(null);
            }}
            placeholder="e.g. Monthly Allowance, Internship"
            error={sourceError}
            inputMode="text"
            maxLength={80}
            required
          />
          <Input
            label="Amount (₹)"
            value={incomeAmount}
            onChangeText={(val) => {
              const { value, hadInvalidChars } = sanitizeAmountInput(val);
              setIncomeAmount(value);
              setAmountError(
                hadInvalidChars ? "Enter a valid number in ₹ (digits and decimal only)." : null
              );
              if (incomeError) setIncomeError(null);
            }}
            placeholder="e.g. 5000"
            leftIcon={<Text className="font-londrina text-base text-primary">₹</Text>}
            error={amountError}
            keyboardType="decimal-pad"
            inputMode="decimal"
            required
          />
          {incomeError && (
            <Text className="text-xs text-danger font-londrina mb-2" accessibilityRole="alert">
              {incomeError}
            </Text>
          )}
          <View className="flex-row gap-2">
            <Button
              title="Record income"
              onPress={handleLogIncome}
              loading={savingIncome}
              className="flex-1"
            />
            <Button
              title="Cancel"
              variant="ghost"
              fullWidth={false}
              onPress={() => {
                setIncomeOpen(false);
                setSourceError(null);
                setAmountError(null);
                setIncomeError(null);
              }}
              disabled={savingIncome}
            />
          </View>
        </Card>
      )}

      <Input
        value={search}
        onChangeText={(val) => {
          const { value, hadInvalidChars } = sanitizeTextOnly(val);
          setSearch(value);
          setSearchError(
            hadInvalidChars ? "Search accepts letters and spaces only (no numbers or symbols)." : null
          );
        }}
        placeholder="Search merchant or description"
        leftIcon={<Search size={16} color="#496642" />}
        error={searchError}
        autoCapitalize="none"
        inputMode="text"
        accessibilityLabel="Search transactions"
        containerClassName="mb-2.5"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mb-3"
        contentContainerStyle={{ gap: 8 }}
      >
        {filterCategories.map((cat) => (
          <Chip
            key={cat}
            label={cat}
            selected={selectedCategory === cat}
            onPress={() => {
              haptic();
              setSelectedCategory(cat);
            }}
          />
        ))}
      </ScrollView>

      {error ? (
        <ErrorState message={error} onRetry={() => load(search, selectedCategory, 0, false)} />
      ) : loading ? (
        <View className="py-2 gap-2.5">
          <Skeleton width="100%" height={64} className="rounded-[18px]" />
          <Skeleton width="100%" height={64} className="rounded-[18px]" />
          <Skeleton width="100%" height={64} className="rounded-[18px]" />
        </View>
      ) : rows.length === 0 ? (
        <Card variant="default" padding="lg" className="my-3">
          <EmptyState
            title={search || selectedCategory !== "All" ? "No matches" : "No transactions yet"}
            description={
              search || selectedCategory !== "All"
                ? "Try a different keyword or category."
                : "Log a purchase on Home or import a bank statement and it will show up here."
            }
            icon={<Receipt size={30} color="#144a32" />}
          />
        </Card>
      ) : (
        <View className="gap-2.5">
          {rows.map((row) => {
            const isOpen = openId === row.trans_id;
            const tag = SOURCE_LABEL[row.source];
            return (
              <Card key={row.trans_id} variant="default" padding="md">
                <TouchableOpacity
                  onPress={() => open(row)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${row.merchant}, ${row.category}, ₹${formatINR(row.amount)}`}
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 mr-3">
                      <Text className="text-[16px] font-londrina text-primary" numberOfLines={1}>
                        {row.merchant}
                      </Text>
                      <Text className="text-xs text-text-muted font-londrina-light mt-0.5">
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
                      className={`text-[16px] font-londrina ${
                        row.type === "credit" ? "text-success" : "text-primary"
                      }`}
                    >
                      {row.type === "credit" ? "+" : "−"}₹{formatINR(row.amount)}
                    </Text>
                  </View>
                </TouchableOpacity>

                {isOpen && (
                  <View className="mt-3 pt-3 border-t border-border-light">
                    <Input
                      label="Merchant"
                      value={merchant}
                      onChangeText={(val) => {
                        const { value, hadInvalidChars } = sanitizeTextOnly(val);
                        setMerchant(value);
                        setMerchantError(
                          hadInvalidChars
                            ? "Merchant name accepts letters and spaces only (no numbers or symbols)."
                            : null
                        );
                        if (formError) setFormError(null);
                      }}
                      error={merchantError}
                      inputMode="text"
                      maxLength={100}
                    />
                    <Text className="text-xs font-londrina-light text-text-muted mb-2 ml-0.5">
                      Category
                    </Text>
                    <View className="flex-row flex-wrap gap-2 mb-3">
                      {categoryChoices.map((name) => (
                        <Chip
                          key={name}
                          label={name}
                          selected={category === name}
                          onPress={() => setCategory(name)}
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
                          className={`w-5 h-5 rounded border-[1.5px] mr-2 items-center justify-center ${
                            applyToMerchant ? "bg-primary border-primary" : "bg-surface border-primary"
                          }`}
                        >
                          {applyToMerchant && <Text className="text-white text-xs font-londrina">✓</Text>}
                        </View>
                        <Text className="text-xs text-text-secondary font-londrina-light flex-1">
                          Also change every other “{row.merchant}” transaction
                        </Text>
                      </TouchableOpacity>
                    )}
                    {formError && (
                      <Text className="text-xs text-danger font-londrina mb-2" accessibilityRole="alert">
                        {formError}
                      </Text>
                    )}
                    <Button title="Save" onPress={() => save(row)} loading={saving} />
                    <TouchableOpacity
                      onPress={() => remove(row)}
                      activeOpacity={0.8}
                      className="flex-row items-center justify-center mt-2.5 py-2"
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${row.merchant} transaction`}
                    >
                      <Trash2 size={14} color="#ba1a1a" />
                      <Text className="text-xs font-londrina text-danger ml-1.5">
                        Delete transaction
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      )}
      {hasMore && !loading && (
        <Button
          title={loadingMore ? "Loading…" : "Load more transactions"}
          variant="secondary"
          onPress={handleLoadMore}
          loading={loadingMore}
          className="mt-3"
        />
      )}
    </ScreenContainer>
  );
};

export default TransactionsScreen;
