import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert } from "../../utils/dialogs";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useAuth } from "../../hooks/useAuth";
import {
  ScreenContainer,
  Card,
  Input,
  Button,
  PennyPilotLogoIcon,
  GoogleGDuotone,
} from "../../components/ui";
import { API_URL } from "../../config";

WebBrowser.maybeCompleteAuthSession();

export const LoginScreen = ({ navigation }: { navigation: any }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login, loginWithRefreshToken } = useAuth();

  useEffect(() => {
    const handleDeepLink = (event: { url: string }) => {
      parseAndLoginFromUrl(event.url);
    };

    const subscription = Linking.addEventListener("url", handleDeepLink);

    Linking.getInitialURL().then((url) => {
      if (url) parseAndLoginFromUrl(url);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const parseAndLoginFromUrl = async (url: string) => {
    try {
      const parsed = Linking.parse(url);
      const refreshToken = parsed.queryParams?.refresh_token as string;

      if (refreshToken) {
        WebBrowser.dismissBrowser();
        await loginWithRefreshToken(refreshToken);
      }
    } catch (e: any) {
      console.error("Deep link sign-in failed", e);
      setErrorMsg(e?.message || "Google sign-in could not be completed.");
    }
  };

  const handleLogin = async () => {
    if (loading) return;
    if (!email || !password) {
      setErrorMsg("Please enter both email and password.");
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (e: any) {
      setErrorMsg(e.message || "Invalid credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const redirectUrl = Linking.createURL("oauth");
      const authUrl = `${API_URL}/auth/google/login?redirect_uri=${encodeURIComponent(
        redirectUrl
      )}`;

      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);

      if (result.type === "success" && result.url) {
        parseAndLoginFromUrl(result.url);
      }
    } catch (e: any) {
      Alert.alert("Google Login Error", e.message || "Could not complete Google OAuth.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer
      maxWidth={390}
      contentContainerClassName="justify-center py-4"
    >
      {/* Stitch Brand Header */}
      <View className="flex-row items-center mb-3">
        <PennyPilotLogoIcon size={68} />
        <View className="ml-2.5 flex-1">
          <Text className="text-[32px] leading-[34px] text-primary font-londrina tracking-wide">
            Penny Pilot
          </Text>
          <Text className="text-[14px] text-text-muted font-londrina-light">
            Small steps. Bigger tomorrow.
          </Text>
        </View>
      </View>

      {/* Welcome Copy */}
      <View className="mb-3 px-1">
        <Text className="text-[26px] leading-[30px] text-primary font-londrina">
          Welcome back
        </Text>
        <Text className="text-[15px] text-text-muted font-londrina-light mt-0.5">
          Sign in to see what your round-ups have grown.
        </Text>
      </View>

      {/* Stitch Card Form */}
      <Card variant="default" padding="lg">
        {errorMsg && (
          <View className="bg-danger-light/40 border border-danger p-3 rounded-[14px] mb-3">
            <Text className="text-danger text-xs font-londrina text-center">
              {errorMsg}
            </Text>
          </View>
        )}

        <Input
          label="Email address"
          placeholder="name@college.edu"
          value={email}
          onChangeText={(val) => {
            setEmail(val);
            if (errorMsg) setErrorMsg(null);
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          required
        />

        <Input
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={(val) => {
            setPassword(val);
            if (errorMsg) setErrorMsg(null);
          }}
          isPassword
          required
          returnKeyType="go"
          onSubmitEditing={handleLogin}
          containerClassName="mb-1.5"
        />

        <TouchableOpacity
          onPress={() => navigation.navigate("ForgotPassword")}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          className="self-end mb-3"
          accessibilityRole="button"
          accessibilityLabel="Forgot your password?"
        >
          <Text className="text-[14px] font-londrina text-primary">
            Forgot password?
          </Text>
        </TouchableOpacity>

        <Button
          title="Sign in →"
          variant="primary"
          size="lg"
          onPress={handleLogin}
          loading={loading}
        />

        {/* Divider */}
        <View className="flex-row items-center my-3.5">
          <View className="flex-1 h-[1px] bg-primary/20" />
          <Text className="text-text-muted text-xs font-londrina-light px-3">
            or
          </Text>
          <View className="flex-1 h-[1px] bg-primary/20" />
        </View>

        {/* Continue with Google */}
        <Button
          title="Continue with Google"
          variant="nudge"
          size="md"
          leftIcon={<GoogleGDuotone size={18} strokeColor="#144a32" />}
          onPress={handleGoogleLogin}
          disabled={loading}
        />

        <Text className="text-xs font-londrina-light text-text-muted text-center mt-2">
          We never post to your socials.
        </Text>

        {/* Register footer */}
        <View className="flex-row justify-center items-center mt-4 pt-3 border-t border-border-light">
          <Text className="text-[15px] font-londrina-light text-text-secondary">
            Don't have an account?{" "}
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate("Register")}
            hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel="Register now"
          >
            <Text className="text-[15px] font-londrina text-primary underline">
              Register now
            </Text>
          </TouchableOpacity>
        </View>
      </Card>
    </ScreenContainer>
  );
};

export default LoginScreen;
