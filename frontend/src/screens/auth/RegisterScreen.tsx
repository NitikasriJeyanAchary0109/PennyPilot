import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import * as Haptics from "expo-haptics";
import { useAuth } from "../../hooks/useAuth";
import {
  ScreenContainer,
  Card,
  Input,
  Button,
  PennyPilotLogoIcon,
} from "../../components/ui";

const MIN_PASSWORD_LENGTH = 8;

export const RegisterScreen = ({ navigation }: { navigation: any }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { register, login } = useAuth();

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const clearError = () => {
    if (errorMsg) setErrorMsg(null);
  };

  const handleRegister = async () => {
    if (loading) return; // Enter and the button can both fire
    if (!name.trim() || !email.trim() || !password) {
      setErrorMsg("Please complete all fields to create your account.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMsg(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }

    triggerHaptic();
    setErrorMsg(null);
    setLoading(true);

    const normalisedEmail = email.trim().toLowerCase();
    try {
      await register(name.trim(), normalisedEmail, password);
    } catch (e: any) {
      setErrorMsg(e?.message || "Registration failed. Please try again.");
      setLoading(false);
      return;
    }

    // Sign straight in: the navigator then moves on to onboarding, so a new
    // student doesn't have to type the same details twice.
    try {
      await login(normalisedEmail, password);
    } catch {
      setLoading(false);
      navigation.navigate("Login");
    }
  };

  return (
    <ScreenContainer maxWidth={440} contentContainerClassName="justify-center py-6">
      {/* Brand Header (same as sign-in) */}
      <View className="flex-row items-center mb-6">
        <PennyPilotLogoIcon size={32} />
        <View className="ml-2.5">
          <Text className="text-xl font-bold text-primary font-sans tracking-tight">
            Penny Pilot
          </Text>
          <Text className="text-xs text-text-muted font-sans font-medium">
            Small steps. Bigger tomorrow.
          </Text>
        </View>
      </View>

      <Card variant="default" padding="lg" className="shadow-card-elevated">
        <View className="mb-4">
          <Text className="text-lg font-bold text-text-primary font-sans">
            Create your account
          </Text>
          <Text className="text-xs text-text-secondary mt-0.5">
            Round up everyday spending into savings goals
          </Text>
        </View>

        {errorMsg && (
          <View
            className="bg-danger-light/30 border border-danger/40 p-3 rounded-card-sm mb-4"
            accessibilityRole="alert"
          >
            <Text className="text-danger text-xs font-medium text-center">{errorMsg}</Text>
          </View>
        )}

        <Input
          label="Full name"
          value={name}
          onChangeText={(val) => {
            setName(val);
            clearError();
          }}
          placeholder="e.g. Priya Sharma"
          autoCapitalize="words"
          autoComplete="name"
          required
        />

        <Input
          label="Email address"
          value={email}
          onChangeText={(val) => {
            setEmail(val);
            clearError();
          }}
          placeholder="name@college.edu"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          required
        />

        <Input
          label="Password"
          value={password}
          onChangeText={(val) => {
            setPassword(val);
            clearError();
          }}
          placeholder="Choose a password"
          helperText={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          isPassword
          autoComplete="new-password"
          required
          returnKeyType="go"
          onSubmitEditing={handleRegister}
        />

        <Button
          title="Create account →"
          onPress={handleRegister}
          loading={loading}
          variant="primary"
          className="mt-1"
        />

        <View className="flex-row justify-center items-center mt-5">
          <Text className="text-xs text-text-secondary">Already have an account? </Text>
          <TouchableOpacity
            onPress={() => {
              triggerHaptic();
              navigation.navigate("Login");
            }}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Sign in"
          >
            <Text className="text-xs font-bold text-primary">Sign in</Text>
          </TouchableOpacity>
        </View>
      </Card>

      <Text className="text-[11px] text-text-muted text-center mt-4 px-6 leading-relaxed">
        Penny Pilot isn't connected to a bank and never moves real money.
      </Text>
    </ScreenContainer>
  );
};

export default RegisterScreen;
