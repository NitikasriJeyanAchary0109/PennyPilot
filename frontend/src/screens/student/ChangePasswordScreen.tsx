import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import { apiService, getErrorMessage } from "../../services/api";
import { Alert } from "../../utils/dialogs";
import { ScreenContainer, Card, Input, Button } from "../../components/ui";

const MIN_PASSWORD_LENGTH = 8;

export const ChangePasswordScreen = () => {
  const navigation = useNavigation<any>();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!current) return setError("Enter your current password.");
    if (next.length < MIN_PASSWORD_LENGTH) {
      return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.`);
    }
    if (next !== again) return setError("The two new passwords don't match.");
    setError(null);
    setLoading(true);
    try {
      await apiService.changePassword(current, next);
      Alert.alert(
        "Password changed",
        "Your other devices have been signed out.",
        [{ text: "OK", onPress: () => navigation.goBack() }]
      );
    } catch (e: any) {
      setError(getErrorMessage(e, "Couldn't change your password."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer maxWidth={440} className="pt-2 pb-8">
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
        <Text className="text-lg font-bold text-text-primary font-sans">Change password</Text>
      </View>

      <Card variant="default" padding="lg" className="shadow-card">
        {error && <Text className="text-xs text-danger mb-3" accessibilityRole="alert">{error}</Text>}
        <Input label="Current password" value={current} onChangeText={setCurrent} isPassword required />
        <Input
          label="New password"
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          value={next}
          onChangeText={setNext}
          isPassword
          required
        />
        <Input label="New password again" value={again} onChangeText={setAgain} isPassword required />
        <Button title="Change password" onPress={submit} loading={loading} />
      </Card>
    </ScreenContainer>
  );
};

export default ChangePasswordScreen;
