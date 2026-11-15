import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { apiService, getErrorMessage } from "../../services/api";
import { ScreenContainer, Card, Input, Button } from "../../components/ui";

type Step = "email" | "code" | "done";

const MIN_PASSWORD_LENGTH = 8;

export const ForgotPasswordScreen = ({ navigation }: { navigation: any }) => {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestCode = async () => {
    if (!email.trim()) return setError("Enter the email address you signed up with.");
    setError(null);
    setLoading(true);
    try {
      await apiService.forgotPassword(email.trim().toLowerCase());
      setStep("code");
    } catch (e: any) {
      setError(getErrorMessage(e, "Couldn't send the code. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const submitNewPassword = async () => {
    if (!code.trim()) return setError("Enter the code from the email.");
    if (password.length < MIN_PASSWORD_LENGTH) {
      return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.`);
    }
    setError(null);
    setLoading(true);
    try {
      await apiService.resetPassword(code.trim(), password);
      setStep("done");
    } catch (e: any) {
      setError(getErrorMessage(e, "That code didn't work. Check it or ask for a new one."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer maxWidth={440} contentContainerClassName="justify-center py-6">
      <TouchableOpacity
        onPress={() => navigation.goBack()}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        className="w-10 h-10 rounded-full bg-white border border-border items-center justify-center mb-4 shadow-card"
        accessibilityRole="button"
        accessibilityLabel="Back to sign in"
      >
        <ArrowLeft size={20} color="#144a32" />
      </TouchableOpacity>

      <Card variant="default" padding="lg" className="shadow-card-elevated">
        {step === "email" && (
          <>
            <Text className="text-lg font-bold text-text-primary font-sans">Forgot your password?</Text>
            <Text className="text-xs text-text-secondary mt-0.5 mb-4">
              Enter your email and we'll send a one-time code.
            </Text>
            {error && <Text className="text-xs text-danger mb-3" accessibilityRole="alert">{error}</Text>}
            <Input
              label="Email address"
              placeholder="name@college.edu"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              required
            />
            <Button title="Send code" onPress={requestCode} loading={loading} />
          </>
        )}

        {step === "code" && (
          <>
            <Text className="text-lg font-bold text-text-primary font-sans">Check your email</Text>
            <Text className="text-xs text-text-secondary mt-0.5 mb-4">
              If that address has an account, a code is on its way. It works once and expires in 30 minutes.
            </Text>
            {error && <Text className="text-xs text-danger mb-3" accessibilityRole="alert">{error}</Text>}
            <Input
              label="Code from the email"
              value={code}
              onChangeText={setCode}
              autoCapitalize="none"
              autoCorrect={false}
              required
            />
            <Input
              label="New password"
              placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
              value={password}
              onChangeText={setPassword}
              isPassword
              required
            />
            <Button title="Set new password" onPress={submitNewPassword} loading={loading} />
            <Button
              title="Use a different email"
              variant="ghost"
              onPress={() => {
                setStep("email");
                setError(null);
              }}
              className="mt-2"
            />
          </>
        )}

        {step === "done" && (
          <>
            <Text className="text-lg font-bold text-text-primary font-sans">Password updated</Text>
            <Text className="text-xs text-text-secondary mt-0.5 mb-4">
              You've been signed out everywhere. Sign in with your new password.
            </Text>
            <Button title="Back to sign in" onPress={() => navigation.navigate("Login")} />
          </>
        )}
      </Card>
    </ScreenContainer>
  );
};

export default ForgotPasswordScreen;
