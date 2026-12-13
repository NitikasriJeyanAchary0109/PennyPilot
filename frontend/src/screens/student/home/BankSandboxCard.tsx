import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Card, Button } from "../../../components/ui";

interface Props {
  navigation: any;
  simulating: boolean;
  onSimulate: () => void;
}

export const BankSandboxCard = ({ navigation, simulating, onSimulate }: Props) => (
  <Card variant="default" padding="md" className="mb-3.5">
    <Text className="text-[19px] font-londrina text-primary">
      Bank sandbox
    </Text>
    <Text className="text-[13px] font-londrina-light text-text-muted mt-0.5 mb-3">
      Not connected to a real bank. Import a statement, then simulate a payment to see a round-up happen. Simulated payments are labelled and left out of your spending analysis.
    </Text>
    <View className="flex-row gap-2.5">
      <View className="flex-1">
        <Button
          title="Import statement"
          variant="secondary"
          size="sm"
          onPress={() => navigation.navigate("CSVUpload")}
        />
      </View>
      <View className="flex-1">
        <Button
          title="Simulate a payment"
          variant="primary"
          size="sm"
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
      <Text className="text-sm font-londrina text-primary underline">
        See my spending habits →
      </Text>
    </TouchableOpacity>
  </Card>
);

export default BankSandboxCard;
