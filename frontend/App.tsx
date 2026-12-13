import "./global.css";
import React, { useState } from "react";
import { View, StyleSheet, Platform, ActivityIndicator } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import {
  useFonts,
  LondrinaSolid_300Light,
  LondrinaSolid_400Regular,
  LondrinaSolid_900Black,
} from "@expo-google-fonts/londrina-solid";
import { AuthProvider } from "./src/context/AuthContext";
import ErrorBoundary from "./src/components/ErrorBoundary";
import RootNavigator from "./src/navigation/RootNavigator";
import TestStyleScreen from "./src/screens/TestStyleScreen";

export default function App() {
  const [showTestScreen, setShowTestScreen] = useState(false);

  const [fontsLoaded, fontError] = useFonts({
    LondrinaSolid_300Light,
    LondrinaSolid_400Regular,
    LondrinaSolid_900Black,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#144a32" />
      </View>
    );
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={styles.safeArea}>
      <View style={styles.outerContainer}>
        <View style={styles.phoneFrame}>
          {__DEV__ && showTestScreen ? (
            <TestStyleScreen onDismiss={() => setShowTestScreen(false)} />
          ) : (
            <ErrorBoundary>
              <AuthProvider>
                <NavigationContainer>
                  <RootNavigator />
                </NavigationContainer>
              </AuthProvider>
            </ErrorBoundary>
          )}
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  outerContainer: {
    flex: 1,
    backgroundColor: Platform.OS === "web" ? "#f0ece1" : "#fbf7ee",
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  phoneFrame: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 390 : undefined,
    height: "100%",
    backgroundColor: "#fbf7ee",
    overflow: "hidden",
    position: "relative",
    ...(Platform.OS === "web"
      ? {
          shadowColor: "#144a32",
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.14,
          shadowRadius: 24,
          elevation: 16,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderColor: "#d8e3da",
        }
      : {}),
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#fbf7ee",
    alignItems: "center",
    justifyContent: "center",
  },
});
