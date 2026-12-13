import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Alert, confirmAction } from "../../utils/dialogs";
import { User, ChevronRight } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { useAuth } from "../../hooks/useAuth";
import { apiService, getErrorMessage } from "../../services/api";
import {
  ScreenContainer,
  Header,
  Card,
  Button,
  BellDuotone,
  PieChartDuotone,
  ClockDuotone,
  ReceiptDuotone,
  KeyDuotone,
  DeviceDuotone,
} from "../../components/ui";

export const ProfileScreen = () => {
  const { logout } = useAuth();
  const navigation = useNavigation<any>();

  const [userProfile, setUserProfile] = useState<{
    full_name?: string;
    email?: string;
    role?: string;
    has_password?: boolean;
  } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const loadProfile = useCallback(async () => {
    try {
      const data = await apiService.getCurrentUser();
      if (data) {
        setUserProfile(data);
      }
    } catch (e) {
      console.warn("Failed to load user profile:", e);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  };

  const handleLogout = () => {
    triggerHaptic();
    Alert.alert("Logout", "Are you sure you want to log out of Penny Pilot?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } catch {
            // Ignore on web
          }
          await logout();
        },
      },
    ]);
  };

  const handleLogoutEverywhere = async () => {
    triggerHaptic();
    const ok = await confirmAction(
      "Sign out of all devices?",
      "You'll be signed out here too and will need to sign in again on every device.",
      "Sign out everywhere"
    );
    if (!ok) return;
    try {
      await apiService.logoutEverywhere();
    } catch (e: any) {
      Alert.alert("Couldn't sign out everywhere", getErrorMessage(e, "Please try again."));
      return;
    }
    await logout();
  };

  const displayName = userProfile?.full_name || "Penny Pilot User";
  const displayEmail = userProfile?.email || "Student Account";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      className="pt-2 pb-4"
    >
      <Header
        title="Profile"
        subtitle="Account, preferences & privacy"
        showLogo
        logoSize={68}
        showNotification={false}
        className="mb-2"
      />

      {/* Compact Stitch Student Identity Card */}
      <Card variant="default" padding="md" className="mb-3">
        <View className="flex-row items-center">
          <View className="w-14 h-14 rounded-full bg-sage-light border-[1.5px] border-primary items-center justify-center mr-3.5">
            <Text className="text-[22px] font-londrina text-primary">
              {initials || <User size={26} color="#144a32" />}
            </Text>
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-[20px] font-londrina text-primary" numberOfLines={1}>
              {displayName}
            </Text>
            <Text className="text-[13px] text-text-muted font-londrina-light" numberOfLines={1}>
              {displayEmail}
            </Text>
            <View className="self-start mt-1.5 px-3 py-0.5 rounded-full bg-sage-light border border-primary">
              <Text className="text-xs font-londrina text-primary">Student Account</Text>
            </View>
          </View>
        </View>
      </Card>

      {/* App & Savings Settings Card */}
      <Card variant="default" padding="none" className="mb-3">
        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            navigation.navigate("RoundupSettings");
          }}
          activeOpacity={0.75}
          className="flex-row items-center justify-between px-4 py-3 border-b border-border-light"
          accessibilityRole="button"
          accessibilityLabel="Round-up rule"
        >
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-full bg-sage-tint border border-primary items-center justify-center mr-3">
              <ClockDuotone size={18} strokeColor="#144a32" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-londrina text-primary">Round-up Rule</Text>
              <Text className="text-xs font-londrina-light text-text-muted">
                Auto spare-change rounding
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color="#355f4d" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            navigation.navigate("Transactions");
          }}
          activeOpacity={0.75}
          className="flex-row items-center justify-between px-4 py-3 border-b border-border-light"
          accessibilityRole="button"
          accessibilityLabel="Transactions, fix categories or remove entries"
        >
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-full bg-sage-tint border border-primary items-center justify-center mr-3">
              <ReceiptDuotone size={18} strokeColor="#144a32" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-londrina text-primary">
                Transactions & Statement Import
              </Text>
              <Text className="text-xs font-londrina-light text-text-muted">
                Fix categories or sync CSV statements
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color="#355f4d" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            navigation.navigate("Budgets");
          }}
          activeOpacity={0.75}
          className="flex-row items-center justify-between px-4 py-3 border-b border-border-light"
          accessibilityRole="button"
          accessibilityLabel="Budgets and Spending Limits"
        >
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-full bg-sage-tint border border-primary items-center justify-center mr-3">
              <PieChartDuotone size={18} strokeColor="#144a32" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-londrina text-primary">Budgets & Limits</Text>
              <Text className="text-xs font-londrina-light text-text-muted">
                Manage monthly & weekly caps
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color="#355f4d" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            navigation.navigate("Notifications");
          }}
          activeOpacity={0.75}
          className="flex-row items-center justify-between px-4 py-3"
          accessibilityRole="button"
          accessibilityLabel="Notifications"
        >
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-full bg-sage-tint border border-primary items-center justify-center mr-3">
              <BellDuotone size={18} strokeColor="#144a32" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-londrina text-primary">Notifications</Text>
              <Text className="text-xs font-londrina-light text-text-muted">
                Budget & milestone alerts
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color="#355f4d" />
        </TouchableOpacity>
      </Card>

      {/* Account Security Card */}
      <Card variant="default" padding="none" className="mb-3.5">
        {userProfile?.has_password !== false && (
          <TouchableOpacity
            onPress={() => {
              triggerHaptic();
              navigation.navigate("ChangePassword");
            }}
            activeOpacity={0.75}
            className="flex-row items-center justify-between px-4 py-3 border-b border-border-light"
            accessibilityRole="button"
            accessibilityLabel="Change password"
          >
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-full bg-sage-tint border border-primary items-center justify-center mr-3">
                <KeyDuotone size={18} strokeColor="#144a32" />
              </View>
              <View className="flex-1">
                <Text className="text-[16px] font-londrina text-primary">
                  Change Password
                </Text>
                <Text className="text-xs font-londrina-light text-text-muted">
                  Update your login credentials
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color="#355f4d" />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={handleLogoutEverywhere}
          activeOpacity={0.75}
          className="flex-row items-center justify-between px-4 py-3"
          accessibilityRole="button"
          accessibilityLabel="Sign out of all devices"
        >
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-full bg-sage-tint border border-primary items-center justify-center mr-3">
              <DeviceDuotone size={18} strokeColor="#144a32" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-londrina text-primary">
                Sign out of all devices
              </Text>
              <Text className="text-xs font-londrina-light text-text-muted">
                Revoke active sessions & tokens
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color="#355f4d" />
        </TouchableOpacity>
      </Card>

      {/* Primary Log Out CTA + Privacy Footer */}
      <Button
        title="Log Out"
        variant="primary"
        size="lg"
        onPress={handleLogout}
        accessibilityLabel="Log out of Penny Pilot"
      />
      <Text className="text-xs font-londrina-light text-text-muted text-center mt-2">
        Your balances & savings stay private on your account.
      </Text>
    </ScreenContainer>
  );
};

export default ProfileScreen;
