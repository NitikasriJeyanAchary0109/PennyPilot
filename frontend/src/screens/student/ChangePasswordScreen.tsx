import React, { useState } from "react";
import { Text } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { apiService, getErrorMessage } from "../../services/api";
import { Alert } from "../../utils/dialogs";
import { ScreenContainer, Header, Card, Input, Button } from "../../components/ui";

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
    <ScreenContainer maxWidth={390} className="pt-2">
      <Header
        title="Change password"
        subtitle="Keep your student account secure"
        onBack={() => navigation.goBack()}
        backLabel="Back"
        showLogo
        logoSize={60}
        showNotification={false}
        className="mb-3"
      />

      <Card variant="default" padding="lg">
        {error && (
          <Text className="text-xs font-londrina text-danger mb-3" accessibilityRole="alert">
            {error}
          </Text>
        )}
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
        <Button title="Change password" onPress={submit} loading={loading} size="lg" />
      </Card>
    </ScreenContainer>
  );
};

export default ChangePasswordScreen;
