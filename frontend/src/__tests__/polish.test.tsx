import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: { Success: "success" },
}));

let mockOnboarded = true;
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ hasCompletedOnboarding: mockOnboarded, logout: jest.fn() }),
}));

jest.mock("../utils/dialogs", () => ({
  Alert: { alert: jest.fn() },
  confirmAction: jest.fn(),
}));

jest.mock("../services/api", () => ({
  getErrorMessage: (_e: any, fallback: string) => fallback,
  apiService: {
    getSpendingAnalysis: jest.fn(),
    createBudget: jest.fn(),
    chatWithCoach: jest.fn(),
    askAdvisor: jest.fn(),
    getCoachHistory: jest.fn(),
  },
}));

import { apiService } from "../services/api";
import SpendingAnalysisScreen from "../screens/student/SpendingAnalysisScreen";
import ChatScreen from "../screens/student/ChatScreen";

const api = apiService as jest.Mocked<typeof apiService>;

const analysis = (over: Partial<any> = {}) => ({
  has_data: true,
  months_covered: 3,
  transaction_count: 81,
  total_income: "36000.00",
  total_spend: "30147.00",
  average_monthly_income: "12000.00",
  average_monthly_spend: "10049.00",
  average_monthly_net: "1951.00",
  spend_to_income_percent: "83.7",
  top_categories: [
    { category: "Food", monthly_average: "6205.00", share_percent: "61.7", suggested_budget: "6250.00" },
    { category: "Transport", monthly_average: "1264.67", share_percent: "12.6", suggested_budget: "1300.00" },
  ],
  recurring_merchants: [],
  weekend_spend_percent: "28.9",
  estimated_monthly_roundup: "157.67",
  largest_purchase: null,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockOnboarded = true;
});

describe("SpendingAnalysisScreen", () => {
  it("lines amounts up with two decimals and says when the current month is left out", async () => {
    api.getSpendingAnalysis.mockResolvedValue(analysis({ current_month_excluded: true }) as any);
    render(<SpendingAnalysisScreen navigation={{ goBack: jest.fn(), popToTop: jest.fn(), navigate: jest.fn() }} />);

    expect(await screen.findByText(/This month isn't counted until it's over/)).toBeTruthy();
    expect(screen.getByText(/₹6,205\.00\/mo/)).toBeTruthy();
    expect(screen.getByText(/₹1,264\.67\/mo/)).toBeTruthy();
  });

  it("does not mention the current month when nothing was left out", async () => {
    api.getSpendingAnalysis.mockResolvedValue(analysis() as any);
    render(<SpendingAnalysisScreen navigation={{ goBack: jest.fn(), popToTop: jest.fn(), navigate: jest.fn() }} />);
    await screen.findByText(/months of data|month of data/);
    expect(screen.queryByText(/isn't counted until it's over/)).toBeNull();
  });

  it("the final button says Done for a signed-in student and Continue during onboarding", async () => {
    api.getSpendingAnalysis.mockResolvedValue(analysis() as any);
    const navigation = { goBack: jest.fn(), popToTop: jest.fn(), navigate: jest.fn() };

    const { unmount } = render(<SpendingAnalysisScreen navigation={navigation} />);
    fireEvent.press(await screen.findByText("Done"));
    expect(navigation.popToTop).toHaveBeenCalled();
    unmount();

    mockOnboarded = false;
    render(<SpendingAnalysisScreen navigation={navigation} />);
    fireEvent.press(await screen.findByText("Continue"));
    expect(navigation.navigate).toHaveBeenCalledWith("CreateGoal");
  });
});

describe("ChatScreen", () => {
  it("has a titled header, and a send button that stays visible when disabled", async () => {
    api.getCoachHistory.mockResolvedValue([] as any);
    render(<ChatScreen />);
    expect(await screen.findByText("Ask Penny Pilot")).toBeTruthy();
    expect(screen.getByLabelText("Send message")).toBeTruthy();
    // The icon is rendered (grey while empty, white once there is text).
    expect(screen.getByTestId("icon-Send")).toBeTruthy();
  });

  it("offers suggested questions on an empty conversation", async () => {
    api.getCoachHistory.mockResolvedValue([] as any);
    render(<ChatScreen />);
    expect(await screen.findByText(/How much have I saved so far/)).toBeTruthy();
  });
});
