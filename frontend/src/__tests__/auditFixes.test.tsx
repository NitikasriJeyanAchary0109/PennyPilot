import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { BudgetsScreen } from "../screens/student/BudgetsScreen";
import { ProfileScreen } from "../screens/student/ProfileScreen";
import { LogPurchaseCard } from "../screens/student/home/LogPurchaseCard";
import { apiService } from "../services/api";

jest.mock("@react-navigation/native", () => {
  const ReactActual = require("react");
  return {
    useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
    useFocusEffect: (cb: any) => {
      ReactActual.useEffect(() => {
        const cleanup = cb();
        return cleanup;
      }, [cb]);
    },
  };
});

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: { Success: "success" },
}));

jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({
    logout: jest.fn(),
    userRole: "student",
  }),
}));

jest.mock("../services/api", () => ({
  apiService: {
    getBudgetsStatus: jest.fn(),
    createBudget: jest.fn(),
    updateBudget: jest.fn(),
    deleteBudget: jest.fn(),
    getCurrentUser: jest.fn(),
    logoutEverywhere: jest.fn(),
    createTransaction: jest.fn(),
  },
  getErrorMessage: (_e: any, fallback: string) => fallback,
}));

describe("Audit UI and Zero-Arithmetic fixes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("BudgetsScreen renders server-computed Near Limit status and progress bar", async () => {
    (apiService.getBudgetsStatus as jest.Mock).mockResolvedValue({
      total_budgeted: 1000,
      total_spent: 750,
      remaining: 250,
      budgets: [
        {
          id: 1,
          category: "Food",
          limit_amount: 1000,
          spent_amount: 750,
          remaining_amount: 250,
          is_over_limit: false,
          status: "warning",
          progress_percentage: 75,
          period: "monthly",
        },
      ],
    });

    const { findByText, getByRole } = render(<BudgetsScreen />);
    expect(await findByText("Near Limit")).toBeTruthy();
    const bar = getByRole("progressbar");
    expect(bar.props.accessibilityValue.now).toBe(75);
  });

  test("ProfileScreen hides Change Password for Google OAuth accounts without password", async () => {
    (apiService.getCurrentUser as jest.Mock).mockResolvedValue({
      full_name: "OAuth Student",
      email: "oauth@college.edu",
      role: "student",
      has_password: false,
    });

    const { findByText, queryByText } = render(<ProfileScreen />);
    expect(await findByText("OAuth Student")).toBeTruthy();
    expect(queryByText("Change Password")).toBeNull();
  });

  test("LogPurchaseCard sends entered custom category and rejects empty custom category", async () => {
    (apiService.createTransaction as jest.Mock).mockResolvedValue({
      trans_id: 99,
      roundup_applied: false,
    });
    const onLogged = jest.fn();
    const { getByText, getByPlaceholderText } = render(
      <LogPurchaseCard budgetCategories={[]} onLogged={onLogged} />
    );

    fireEvent.changeText(getByPlaceholderText("e.g. Campus Coffee, Bookstore, Canteen"), "Gold's Gym");
    fireEvent.changeText(getByPlaceholderText("e.g. 185.00"), "500");
    fireEvent.press(getByText("+ Custom"));
    fireEvent.press(getByText("Log purchase & round up →"));

    // Should NOT submit default "Food" when + Custom is active and blank
    expect(apiService.createTransaction).not.toHaveBeenCalled();

    fireEvent.changeText(
      getByPlaceholderText("Type custom category (e.g. Gym, Books, Gaming)"),
      "Gym"
    );
    fireEvent.press(getByText("Log purchase & round up →"));

    await waitFor(() => {
      expect(apiService.createTransaction).toHaveBeenCalledWith(
        expect.objectContaining({ category: "Gym", amount: 500 })
      );
    });
  });
});
