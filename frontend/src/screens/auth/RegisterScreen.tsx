import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import * as Haptics from "expo-haptics";
import { useAuth } from "../../hooks/useAuth";
import {
  ScreenContainer,
  OnboardingProgressBar,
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
    if (loading) return;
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

    try {
      await login(normalisedEmail, password);
    } catch {
      setLoading(false);
      navigation.navigate("Login");
    }
  };

  return (
    <ScreenContainer maxWidth={390} contentContainerClassName="justify-center py-4">
      <OnboardingProgressBar progress={25} />

      {/* Stitch Brand Header */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-1 pr-2">
          <Text className="text-[28px] leading-[32px] text-primary font-londrina">
            Create your account
          </Text>
          <Text className="text-[14px] text-text-muted font-londrina-light mt-0.5">
            Student micro-savings into your goals.
          </Text>
        </View>
        <PennyPilotLogoIcon size={68} />
      </View>

      <Card variant="default" padding="lg">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-[18px] font-londrina text-primary">
            Student Profile
          </Text>
          <View className="px-3 py-0.5 rounded-full bg-sage-light border border-primary">
            <Text className="text-xs font-londrina text-primary">Student Account</Text>
          </View>
        </View>

        {errorMsg && (
          <View
            className="bg-danger-light/40 border border-danger p-3 rounded-[14px] mb-3"
            accessibilityRole="alert"
          >
            <Text className="text-danger text-xs font-londrina text-center">{errorMsg}</Text>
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
          helperText={`Use ${MIN_PASSWORD_LENGTH} characters or more – something you'll remember.`}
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
          size="lg"
          className="mt-1"
        />

        <View className="flex-row justify-center items-center mt-4 pt-3 border-t border-border-light">
          <Text className="text-[15px] font-londrina-light text-text-secondary">
            Already have an account?{" "}
          </Text>
          <TouchableOpacity
            onPress={() => {
              triggerHaptic();
              navigation.navigate("Login");
            }}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Sign in"
          >
            <Text className="text-[15px] font-londrina text-primary underline">Sign in</Text>
          </TouchableOpacity>
        </View>
      </Card>

      <Text className="text-xs font-londrina-light text-text-muted text-center mt-3 px-4">
        Penny Pilot isn't connected to a bank and never moves real money.
      </Text>
    </ScreenContainer>
  );
};

export default RegisterScreen;
