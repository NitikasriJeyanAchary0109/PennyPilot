import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success" },
}));

const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
    // Run the focus callback once, like a screen coming into view.
    useFocusEffect: (callback: () => void) => useEffect(callback, [callback]),
  };
});

const mockRegister = jest.fn();
const mockLogin = jest.fn();
const mockCompleteOnboarding = jest.fn();
let mockOnboarded = false;
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({
    register: mockRegister,
    login: mockLogin,
    completeOnboarding: mockCompleteOnboarding,
    hasCompletedOnboarding: mockOnboarded,
  }),
}));

jest.mock("../utils/dialogs", () => ({
  Alert: { alert: jest.fn() },
  confirmAction: jest.fn(),
}));

jest.mock("../services/api", () => ({
  getErrorMessage: (_e: any, fallback: string) => fallback,
  apiService: {
    getGoals: jest.fn(),
    createGoal: jest.fn(),
  },
}));

import { apiService } from "../services/api";
import { Input } from "../components/ui/Input";
import RegisterScreen from "../screens/auth/RegisterScreen";
import CreateGoalScreen from "../screens/student/CreateGoalScreen";
import GoalsScreen from "../screens/student/GoalsScreen";
import OnboardingSetupScreen from "../screens/student/OnboardingSetupScreen";
import { Alert } from "../utils/dialogs";

const api = apiService as jest.Mocked<typeof apiService>;

beforeEach(() => {
  jest.clearAllMocks();
  mockOnboarded = false;
});

describe("Input", () => {
  it("hides a password given with the React Native prop name, and offers a show toggle", () => {
    render(<Input label="Password" value="secret123" onChangeText={jest.fn()} secureTextEntry />);
    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);

    fireEvent.press(screen.getByLabelText("Show password"));
    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(false);
  });
});

describe("RegisterScreen", () => {
  const fillAndSubmit = () => {
    fireEvent.changeText(screen.getByLabelText("Full name"), "  Asha Rao ");
    fireEvent.changeText(screen.getByLabelText("Email address"), " Asha@College.EDU ");
    fireEvent.changeText(screen.getByLabelText("Password"), "longenough1");
    fireEvent.press(screen.getByText("Create account →"));
  };

  it("keeps the password hidden", () => {
    render(<RegisterScreen navigation={{ navigate: mockNavigate }} />);
    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);
  });

  it("signs the new student straight in after creating the account", async () => {
    mockRegister.mockResolvedValue(undefined);
    mockLogin.mockResolvedValue(undefined);
    render(<RegisterScreen navigation={{ navigate: mockNavigate }} />);

    fillAndSubmit();

    await waitFor(() =>
      expect(mockLogin).toHaveBeenCalledWith("asha@college.edu", "longenough1")
    );
    expect(mockRegister).toHaveBeenCalledWith("Asha Rao", "asha@college.edu", "longenough1");
    expect(mockNavigate).not.toHaveBeenCalledWith("Login");
  });

  it("shows the server's reason and does not sign in when registration fails", async () => {
    mockRegister.mockRejectedValue(new Error("A user with this email address already exists."));
    render(<RegisterScreen navigation={{ navigate: mockNavigate }} />);

    fillAndSubmit();

    expect(await screen.findByText(/already exists/)).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });
});

describe("CreateGoalScreen", () => {
  it("fills only goal name on quick pick without auto-entering target amount", async () => {
    api.createGoal.mockResolvedValue({} as any);
    mockCompleteOnboarding.mockResolvedValue(undefined);
    render(<CreateGoalScreen navigation={{ goBack: jest.fn() }} />);

    fireEvent.press(screen.getByLabelText(/^New laptop/));
    const goalNameInput = screen.getByLabelText("Goal name");
    const targetInput = screen.getByLabelText("Target amount in Rupees");
    expect(goalNameInput.props.value).toBe("New laptop");
    expect(targetInput.props.value).toBe("");

    fireEvent.changeText(targetInput, "50000");
    fireEvent.press(screen.getByText("Create goal and finish setup"));

    await waitFor(() =>
      expect(api.createGoal).toHaveBeenCalledWith({ goal_name: "New laptop", target: 50000 })
    );
    expect(mockCompleteOnboarding).toHaveBeenCalled();
  });
});

describe("GoalsScreen", () => {
  it("marks the goal that receives round-ups and the ones already reached", async () => {
    api.getGoals.mockResolvedValue([
      { goal_id: 1, goal_name: "Old phone", saved: 8000, target: 8000, status: "completed", progress_percentage: 100 },
      { goal_id: 2, goal_name: "New laptop", saved: 2.3, target: 45000, status: "active", progress_percentage: 0 },
      { goal_id: 3, goal_name: "Trip", saved: 0, target: 20000, status: "active", progress_percentage: 0 },
    ] as any);
    render(<GoalsScreen />);

    expect(await screen.findByText("Receiving round-ups")).toBeTruthy();
    expect(screen.getAllByText("Receiving round-ups")).toHaveLength(1);
    expect(screen.getByText("Reached")).toBeTruthy();
    expect(screen.getByText("Goals")).toBeTruthy();
  });
});

describe("OnboardingSetupScreen", () => {
  it.each([
    ["Set a goal first", "CreateGoal"],
    ["Tell us about your spending", "SpendingEntryChoice"],
  ])("'%s' opens %s", (button, route) => {
    const navigate = jest.fn();
    render(<OnboardingSetupScreen navigation={{ navigate }} />);

    fireEvent.press(screen.getByText(button));

    expect(navigate).toHaveBeenCalledWith(route);
    expect(mockCompleteOnboarding).not.toHaveBeenCalled();
  });

  it("skipping finishes onboarding on the server", async () => {
    mockCompleteOnboarding.mockResolvedValue(undefined);
    render(<OnboardingSetupScreen navigation={{ navigate: jest.fn() }} />);

    fireEvent.press(screen.getByLabelText("Skip for now"));

    await waitFor(() => expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1));
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it("explains instead of failing silently when skipping is refused", async () => {
    mockCompleteOnboarding.mockRejectedValue(new Error("offline"));
    render(<OnboardingSetupScreen navigation={{ navigate: jest.fn() }} />);

    fireEvent.press(screen.getByLabelText("Skip for now"));

    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith("Couldn't continue", "Please try again.")
    );
  });
});
