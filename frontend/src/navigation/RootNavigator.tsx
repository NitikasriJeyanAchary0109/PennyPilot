import React from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator, BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../hooks/useAuth";
import {
  NavHomeIcon,
  NavGoalsIcon,
  NavInsightsIcon,
  NavChatIcon,
  NavProfileIcon,
} from "../components/ui/StitchIcons";

// Authentication Screens
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import ForgotPasswordScreen from "../screens/auth/ForgotPasswordScreen";

// Onboarding Screens
import CSVUploadScreen from "../screens/onboarding/CSVUploadScreen";
import OnboardingSetupScreen from "../screens/student/OnboardingSetupScreen";
import SpendingEntryChoiceScreen from "../screens/student/SpendingEntryChoiceScreen";
import ManualIncomeExpenseScreen from "../screens/student/ManualIncomeExpenseScreen";
import CreateGoalScreen from "../screens/student/CreateGoalScreen";
import SpendingAnalysisScreen from "../screens/student/SpendingAnalysisScreen";

// Student Screens
import HomeScreen from "../screens/student/HomeScreen";
import GoalsScreen from "../screens/student/GoalsScreen";
import GoalDetailScreen from "../screens/student/GoalDetailScreen";
import ChatScreen from "../screens/student/ChatScreen";
import InsightsScreen from "../screens/student/InsightsScreen";
import SubscriptionNegotiatorScreen from "../screens/student/SubscriptionNegotiatorScreen";
import RoundupTrackerScreen from "../screens/student/RoundupTrackerScreen";
import EmergencyWithdrawalScreen from "../screens/student/EmergencyWithdrawalScreen";
import ProfileScreen from "../screens/student/ProfileScreen";
import NotificationsScreen from "../screens/student/NotificationsScreen";
import BudgetsScreen from "../screens/student/BudgetsScreen";
import TransactionsScreen from "../screens/student/TransactionsScreen";
import ChangePasswordScreen from "../screens/student/ChangePasswordScreen";
import RoundupSettingsScreen from "../screens/student/RoundupSettingsScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, React.FC<{ size?: number; strokeColor?: string }>> = {
  Home: NavHomeIcon,
  Goals: NavGoalsIcon,
  Insights: NavInsightsIcon,
  Chat: NavChatIcon,
  Profile: NavProfileIcon,
};

/** Exact Stitch Home bottom navigation bar (56px, #fdf9f0 surface, no top border, #D8E4D1 active pill). */
function StitchBottomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 0);

  return (
    <View
      accessibilityRole="tablist"
      style={{
        backgroundColor: "#fdf9f0",
        paddingBottom: bottomPad,
        height: 56 + bottomPad,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-evenly",
        paddingHorizontal: 8,
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: -1 },
        shadowOpacity: 0.06,
        shadowRadius: 3,
        elevation: 4,
      }}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label =
          typeof options.tabBarLabel === "string"
            ? options.tabBarLabel
            : options.title || route.name;
        const isFocused = state.index === index;
        const IconComponent = TAB_ICONS[route.name] || NavHomeIcon;

        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            onPress={onPress}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={label}
            style={{
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 16,
              paddingHorizontal: isFocused ? 14 : 10,
              paddingVertical: 4,
              backgroundColor: isFocused ? "#d8e4d1" : "transparent",
              transform: [{ scale: 0.9 }],
            }}
          >
            <IconComponent size={28} strokeColor="#144a32" />
            <Text
              numberOfLines={1}
              style={{
                fontFamily: "LondrinaSolid_400Regular",
                fontSize: 13,
                lineHeight: 16,
                letterSpacing: 0.25,
                color: isFocused ? "#144a32" : "#496642",
              }}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function StudentTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <StitchBottomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: "Home", tabBarLabel: "Home" }} />
      <Tab.Screen name="Goals" component={GoalsScreen} options={{ title: "Goals", tabBarLabel: "Goals" }} />
      <Tab.Screen name="Insights" component={InsightsScreen} options={{ title: "Insights", tabBarLabel: "Insights" }} />
      <Tab.Screen name="Chat" component={ChatScreen} options={{ title: "AI Chat", tabBarLabel: "Chat" }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: "Profile", tabBarLabel: "Profile" }} />
    </Tab.Navigator>
  );
}

const StudentStackNavigator = createNativeStackNavigator();

function StudentStackScreen() {
  return (
    <StudentStackNavigator.Navigator screenOptions={{ headerShown: false }}>
      <StudentStackNavigator.Screen name="StudentTabs" component={StudentTabs} />
      <StudentStackNavigator.Screen name="GoalDetail" component={GoalDetailScreen} />
      <StudentStackNavigator.Screen name="GoalCreation" component={CreateGoalScreen} />
      <StudentStackNavigator.Screen name="CSVUpload" component={CSVUploadScreen} />
      <StudentStackNavigator.Screen name="SpendingAnalysis" component={SpendingAnalysisScreen} />
      <StudentStackNavigator.Screen name="SubscriptionNegotiator" component={SubscriptionNegotiatorScreen} />
      <StudentStackNavigator.Screen name="RoundupTracker" component={RoundupTrackerScreen} />
      <StudentStackNavigator.Screen name="EmergencyWithdrawal" component={EmergencyWithdrawalScreen} />
      <StudentStackNavigator.Screen name="Notifications" component={NotificationsScreen} />
      <StudentStackNavigator.Screen name="Budgets" component={BudgetsScreen} />
      <StudentStackNavigator.Screen name="Transactions" component={TransactionsScreen} />
      <StudentStackNavigator.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <StudentStackNavigator.Screen name="RoundupSettings" component={RoundupSettingsScreen} />
    </StudentStackNavigator.Navigator>
  );
}

const OnboardingStackNavigator = createNativeStackNavigator();

function OnboardingStackScreen() {
  return (
    <OnboardingStackNavigator.Navigator screenOptions={{ headerShown: false }}>
      <OnboardingStackNavigator.Screen name="OnboardingSetup" component={OnboardingSetupScreen} />
      <OnboardingStackNavigator.Screen name="SpendingEntryChoice" component={SpendingEntryChoiceScreen} />
      <OnboardingStackNavigator.Screen name="ManualIncomeExpense" component={ManualIncomeExpenseScreen} />
      <OnboardingStackNavigator.Screen name="CSVUpload" component={CSVUploadScreen} />
      <OnboardingStackNavigator.Screen name="SpendingAnalysis" component={SpendingAnalysisScreen} />
      <OnboardingStackNavigator.Screen name="CreateGoal" component={CreateGoalScreen} />
    </OnboardingStackNavigator.Navigator>
  );
}

export const RootNavigator = () => {
  const { userToken, isLoading, hasCompletedOnboarding } = useAuth();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#fbf7ee",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color="#144a32" />
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {userToken === null ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </>
      ) : hasCompletedOnboarding ? (
        <Stack.Screen name="StudentHome" component={StudentStackScreen} />
      ) : (
        <Stack.Screen name="Onboarding" component={OnboardingStackScreen} />
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;
