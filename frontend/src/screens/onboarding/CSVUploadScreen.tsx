import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { Alert } from "../../utils/dialogs";
import { UploadCloud, ShieldCheck, FileSpreadsheet, Info } from "lucide-react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  OnboardingProgressBar,
  Header,
  Card,
  Button,
} from "../../components/ui";

export const CSVUploadScreen = ({ navigation }: { navigation: any }) => {
  const isOnboarding = Boolean(
    navigation?.getState?.()?.routeNames?.includes?.("OnboardingSetup")
  );
  const [loading, setLoading] = useState(false);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Haptics optional on web
    }
  };

  const goNext = () => navigation.navigate("SpendingAnalysis");

  const handlePickDocument = async () => {
    triggerHaptic();
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/comma-separated-values", "text/csv", "*/*"],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const fileAsset = result.assets[0];
      setLoading(true);
      try {
        const formData = new FormData();
        formData.append("file", {
          uri: fileAsset.uri,
          name: fileAsset.name || "transactions.csv",
          type: fileAsset.mimeType || "text/csv",
        } as any);

        const summary = await apiService.uploadStatement(formData);
        const imported = String(summary.imported_count);
        const failedLines = summary.errors
          .slice(0, 3)
          .map((e) => `Row ${e.row}: ${e.error}`)
          .join("\n");

        try {
          Haptics.notificationAsync(
            summary.failed_count > 0
              ? Haptics.NotificationFeedbackType.Warning
              : Haptics.NotificationFeedbackType.Success
          );
        } catch {
          // noop
        }

        if (Number(imported) === 0) {
          Alert.alert(
            "Nothing new was imported",
            summary.duplicates_skipped > 0
              ? `All ${summary.duplicates_skipped} rows are already in your transactions, so nothing was added again.`
              : failedLines ||
                  "No valid rows were found. Check the file format and try again."
          );
          return;
        }

        const details = [
          `Imported ${imported} transaction${Number(imported) === 1 ? "" : "s"}.`,
          "This is your spending history, used for analysis only. It doesn't add anything to your savings — round-ups start with new purchases.",
          summary.duplicates_skipped > 0
            ? `${summary.duplicates_skipped} row${summary.duplicates_skipped === 1 ? " was" : "s were"} already in your transactions and skipped.`
            : null,
          summary.failed_count > 0
            ? `${summary.failed_count} row${summary.failed_count === 1 ? "" : "s"} skipped:\n${failedLines}`
            : null,
        ]
          .filter(Boolean)
          .join("\n\n");

        Alert.alert("Import complete", details, [{ text: "See my spending", onPress: goNext }]);
      } catch (apiErr: any) {
        Alert.alert(
          "Import failed",
          getErrorMessage(apiErr, "We couldn't import that file. Please try again.")
        );
      } finally {
        setLoading(false);
      }
    } catch (err) {
      console.warn("Document picking failed", err);
      Alert.alert("Couldn't open file", "Please try selecting the file again.");
    }
  };

  const showFormatHelp = () => {
    triggerHaptic();
    Alert.alert(
      "CSV Statement Format",
      "Bank statements from HDFC, ICICI, SBI and similar banks work as they are (Date, Narration, Withdrawal / Deposit columns); categories are worked out from the narration.\n\nOr use this layout. Your CSV needs a header row with these columns:\n• amount (positive number)\n• category\n• description\n\nOptional columns:\n• transaction_date (or date), e.g. 2026-07-30\n• type: debit (default) or credit for money coming in\n\nExample:\namount,category,description,date,type\n450.00,Books,Campus Bookstore,2026-07-30,debit\n10000.00,Income,Monthly Allowance,2026-07-31,credit"
    );
  };

  return (
    <ScreenContainer scrollable={true} maxWidth={390} className="py-3">
      {isOnboarding && <OnboardingProgressBar progress={70} />}

      <Header
        title="Upload statement history"
        subtitle="Import a bank CSV to map where your money goes. Round-ups apply only to new purchases."
        onBack={() => navigation.goBack()}
        backLabel="Back"
        showLogo
        logoSize={64}
        showNotification={false}
        className="mb-3"
      />

      {/* Upload Drop Zone Card */}
      <Card variant="default" padding="md" className="mb-4">
        <TouchableOpacity
          onPress={handlePickDocument}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Tap to select CSV transactions file"
          className="border-2 border-dashed border-primary rounded-[16px] py-8 items-center justify-center bg-sage-tint active:bg-sage-light"
        >
          <View className="w-16 h-16 rounded-full bg-surface border-[1.5px] border-primary items-center justify-center mb-3">
            <UploadCloud size={30} color="#144a32" />
          </View>
          <Text className="font-londrina text-[19px] text-primary text-center px-4">
            Tap to select transactions.csv
          </Text>
          <Text className="font-londrina-light text-[13px] text-text-muted mt-1 text-center px-4">
            Bank statement or amount / category / description CSV
          </Text>
        </TouchableOpacity>

        <View className="mt-3 items-center">
          <TouchableOpacity
            onPress={showFormatHelp}
            hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
            activeOpacity={0.7}
            className="flex-row items-center py-1.5 px-3.5 rounded-full bg-sage-light border border-primary"
            accessibilityRole="button"
            accessibilityLabel="View CSV sample format"
          >
            <Info size={14} color="#144a32" />
            <Text className="font-londrina text-xs text-primary ml-1.5">
              View sample format & requirements
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Trust & Insight Features */}
      <View className="flex-row gap-3 mb-4">
        <Card variant="sage" padding="md" className="flex-1">
          <ShieldCheck size={20} color="#144a32" />
          <Text className="font-londrina text-[15px] text-primary mt-1.5 mb-0.5">
            Private by design
          </Text>
          <Text className="font-londrina-light text-xs text-text-secondary leading-snug">
            Your statement stays on your Penny Pilot server and is never shared.
          </Text>
        </Card>

        <Card variant="default" padding="md" className="flex-1">
          <FileSpreadsheet size={20} color="#144a32" />
          <Text className="font-londrina text-[15px] text-primary mt-1.5 mb-0.5">
            Sorted for you
          </Text>
          <Text className="font-londrina-light text-xs text-text-muted leading-snug">
            Blank rows match by keyword (Swiggy → Food). Edit anytime later.
          </Text>
        </Card>
      </View>

      {/* Manual Fallback Action */}
      <Button
        title="Prefer Manual Entry Instead"
        onPress={() => navigation.navigate("ManualIncomeExpense")}
        variant="secondary"
        size="md"
        accessibilityLabel="Switch to manual entry"
      />

      {/* Loading Modal */}
      <Modal visible={loading} transparent animationType="fade">
        <View style={styles.modalOverlay} className="flex-1 items-center justify-center px-6">
          <Card variant="elevated" padding="lg" className="w-full max-w-sm items-center bg-surface">
            <ActivityIndicator size="large" color="#144a32" />
            <Text className="font-londrina text-[20px] text-primary text-center mt-4 mb-1">
              Importing transactions…
            </Text>
            <Text className="font-londrina-light text-sm text-text-muted text-center">
              Reading your file and saving each row. This can take a few seconds.
            </Text>
          </Card>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    backgroundColor: "rgba(20, 74, 50, 0.45)",
  },
});

export default CSVUploadScreen;
