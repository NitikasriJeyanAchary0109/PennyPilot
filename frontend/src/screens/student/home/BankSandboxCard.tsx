import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Card, Button } from "../../../components/ui";

interface Props {
  navigation: any;
  simulating: boolean;
  onSimulate: () => void;
}

/** Import a statement / simulate a payment (there is no real bank connection). */
export const BankSandboxCard = ({ navigation, simulating, onSimulate }: Props) => (
  <Card variant="default" padding="md" className="mb-4 shadow-card">
    <Text className="text-base font-bold text-text-primary font-sans">
      Bank sandbox
    </Text>
    <Text className="text-xs text-text-muted mt-0.5 mb-3">
      Not connected to a real bank. Import a statement, then simulate a payment to see a round-up happen. Simulated payments are labelled and left out of your spending analysis.
    </Text>
    <View className="flex-row gap-2">
      <View className="flex-1 mr-1">
        <Button
          title="Import statement"
          variant="secondary"
          onPress={() => navigation.navigate("CSVUpload")}
        />
      </View>
      <View className="flex-1 ml-1">
        <Button
          title="Simulate a payment"
          variant="primary"
          onPress={onSimulate}
          loading={simulating}
        />
      </View>
    </View>
    <TouchableOpacity
      onPress={() => navigation.navigate("SpendingAnalysis")}
      className="mt-3 self-start"
      accessibilityRole="button"
      accessibilityLabel="See my spending habits"
    >
      <Text className="text-xs font-bold text-primary font-sans">
        See my spending habits →
      </Text>
    </TouchableOpacity>
  </Card>
);

export default BankSandboxCard;
