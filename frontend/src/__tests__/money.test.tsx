import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import { RefreshControl } from "react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success" },
}));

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

jest.mock("../utils/dialogs", () => ({
  Alert: { alert: jest.fn() },
  confirmAction: jest.fn(),
}));

jest.mock("../services/api", () => ({
  getErrorMessage: (_e: any, fallback = "Something went wrong.") => fallback,
  apiService: {
    getCurrentUser: jest.fn(),
    getStressMeter: jest.fn(),
    narrateWellness: jest.fn(),
    getSavingsTrend: jest.fn(),
    getBudgetsStatus: jest.fn(),
    createBudget: jest.fn(),
    updateBudget: jest.fn(),
    deleteBudget: jest.fn(),
    getGoalById: jest.fn(),
    getGoals: jest.fn(),
    withdrawGoal: jest.fn(),
  },
}));

import { apiService } from "../services/api";
import { Alert } from "../utils/dialogs";
import InsightsScreen from "../screens/student/InsightsScreen";
import BudgetsScreen from "../screens/student/BudgetsScreen";
import EmergencyWithdrawalScreen from "../screens/student/EmergencyWithdrawalScreen";

const api = apiService as jest.Mocked<typeof apiService>;
const alert = Alert.alert as jest.Mock;
const navigation = () => ({ navigate: jest.fn(), goBack: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
});

// ------------------------------------------------------------------ Insights
const report = (over: Partial<any> = {}) => ({
  report_id: 7,
  health_score: 64,
  stress_score: 36,
  ai_summary: "Your financial wellness score is 64/100. No income was recorded.",
  summary_source: "factual",
  created_at: "2026-11-01T10:00:00Z",
  ...over,
});

const trend = { weeks: [{ week_start: "2026-10-26", saved: "0.40" }], total: "0.40" };

describe("InsightsScreen", () => {
  beforeEach(() => {
    api.getCurrentUser.mockResolvedValue({ full_name: "Asha Rao" } as any);
    api.getSavingsTrend.mockResolvedValue(trend as any);
  });

  it("shows the computed score straight away, then swaps in the AI wording", async () => {
    api.getStressMeter.mockResolvedValue(report() as any);
    api.narrateWellness.mockResolvedValue(
      report({ ai_summary: "You're steady — small savings are adding up.", summary_source: "ai" }) as any
    );
    render(<InsightsScreen navigation={navigation()} />);

    expect(await screen.findByText("64")).toBeTruthy();
    expect(await screen.findByText(/small savings are adding up/)).toBeTruthy();
    expect(screen.getByText(/written by the AI coach/)).toBeTruthy();
    expect(api.narrateWellness).toHaveBeenCalledWith(7, 30);
  });

  it("keeps the plain summary when the AI wording isn't available", async () => {
    api.getStressMeter.mockResolvedValue(report() as any);
    api.narrateWellness.mockRejectedValue(new Error("503"));
    render(<InsightsScreen navigation={navigation()} />);

    expect(await screen.findByText(/No income was recorded/)).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Plain summary of the figures above.")).toBeTruthy());
  });

  it("does not ask for narration again when the report already has it", async () => {
    api.getStressMeter.mockResolvedValue(report({ summary_source: "ai" }) as any);
    render(<InsightsScreen navigation={navigation()} />);

    await screen.findByText("64");
    expect(api.narrateWellness).not.toHaveBeenCalled();
  });

  it("ignores AI wording for an older report once the scores have been refreshed", async () => {
    let finishOld: (v: any) => void = () => {};
    api.getStressMeter
      .mockResolvedValueOnce(report() as any)
      .mockResolvedValueOnce(
        report({
          report_id: 8,
          health_score: 70,
          stress_score: 30,
          ai_summary: "Your financial wellness score is 70/100.",
        }) as any
      );
    api.narrateWellness.mockImplementation(((id: number) =>
      id === 7 ? new Promise((resolve) => (finishOld = resolve)) : new Promise(() => {})) as any);
    render(<InsightsScreen navigation={navigation()} />);
    await screen.findByText("64");

    await act(async () => {
      await screen.UNSAFE_getByType(RefreshControl).props.onRefresh();
    });
    expect(await screen.findByText("70")).toBeTruthy();

    await act(async () =>
      finishOld(report({ ai_summary: "Your score of 64 is holding steady.", summary_source: "ai" }))
    );

    expect(screen.queryByText(/score of 64/)).toBeNull();
    expect(screen.getByText(/wellness score is 70/)).toBeTruthy();
  });

  it("shows no score, only a retry, when the score can't be loaded", async () => {
    api.getStressMeter.mockRejectedValueOnce(new Error("down")).mockResolvedValue(report() as any);
    render(<InsightsScreen navigation={navigation()} />);

    expect(await screen.findByText("Couldn't load your wellness score.")).toBeTruthy();
    expect(screen.queryByText("64")).toBeNull();

    fireEvent.press(screen.getByLabelText("Retry loading wellness score"));
    expect(await screen.findByText("64")).toBeTruthy();
  });
});

// ------------------------------------------------------------------- Budgets
const budgetStatus = {
  total_budgeted: "4000.00",
  total_spent: "4300.00",
  remaining: "-300.00",
  budgets: [
    { id: 1, category: "Food", limit_amount: "3000.00", spent_amount: "3800.00", is_over_limit: true },
    { id: 2, category: "Transport", limit_amount: "1000.00", spent_amount: "500.00", is_over_limit: false },
  ],
};

describe("BudgetsScreen", () => {
  it("marks each budget as within or over its limit, using the server's verdict", async () => {
    api.getBudgetsStatus.mockResolvedValue(budgetStatus as any);
    render(<BudgetsScreen />);

    expect(await screen.findByText("Food")).toBeTruthy();
    expect(screen.getAllByText("Exceeded")).toHaveLength(1);
    expect(screen.getAllByText("Within Limit")).toHaveLength(1);
  });

  it("creates a monthly budget for a category the student types in", async () => {
    api.getBudgetsStatus.mockResolvedValue({ ...budgetStatus, budgets: [] } as any);
    api.createBudget.mockResolvedValue({} as any);
    render(<BudgetsScreen />);

    fireEvent.press(await screen.findByLabelText("Add new budget boundary"));
    fireEvent.changeText(screen.getByLabelText("Custom budget category"), "  Gym ");
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 5000"), "1500");
    fireEvent.press(screen.getByText("Create Budget"));

    await waitFor(() =>
      expect(api.createBudget).toHaveBeenCalledWith({
        category: "Gym",
        limit_amount: 1500,
        period: "monthly",
      })
    );
    expect(api.getBudgetsStatus).toHaveBeenCalledTimes(2); // reloaded after saving
  });

  it("refuses a zero limit without calling the server", async () => {
    api.getBudgetsStatus.mockResolvedValue({ ...budgetStatus, budgets: [] } as any);
    render(<BudgetsScreen />);

    fireEvent.press(await screen.findByLabelText("Add new budget boundary"));
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 5000"), "0");
    fireEvent.press(screen.getByText("Create Budget"));

    expect(alert).toHaveBeenCalledWith("Invalid Limit", expect.any(String));
    expect(api.createBudget).not.toHaveBeenCalled();
  });

  it("deletes a budget only after the student confirms", async () => {
    api.getBudgetsStatus.mockResolvedValue(budgetStatus as any);
    api.deleteBudget.mockResolvedValue(undefined as any);
    render(<BudgetsScreen />);

    fireEvent.press(await screen.findByLabelText("Delete Food budget"));
    expect(api.deleteBudget).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2];
    await buttons.find((b: any) => b.text === "Delete").onPress();
    expect(api.deleteBudget).toHaveBeenCalledWith(1);
  });

  it("says so when budgets can't be loaded, instead of showing an empty list", async () => {
    api.getBudgetsStatus.mockRejectedValue(new Error("down"));
    render(<BudgetsScreen />);

    expect(await screen.findByText("Couldn't load your budgets.")).toBeTruthy();
    expect(screen.queryByText("No budgets set yet")).toBeNull();
  });
});

// ----------------------------------------------------------------- Withdrawal
const goal = { goal_id: 3, goal_name: "New laptop", saved: 2.3, target: 45000 };

describe("EmergencyWithdrawalScreen", () => {
  const open = (params: any = { goalId: 3 }) => {
    const nav = navigation();
    render(<EmergencyWithdrawalScreen route={{ params }} navigation={nav} />);
    return nav;
  };

  it("only offers preset amounts that are actually available", async () => {
    api.getGoalById.mockResolvedValue({ ...goal, saved: 750 } as any);
    open();

    expect(await screen.findByText("₹500")).toBeTruthy();
    expect(screen.queryByText("₹1,000")).toBeNull();
    expect(screen.getByText("All (₹750.00)")).toBeTruthy();
  });

  it("fills in the whole balance with two decimals", async () => {
    api.getGoalById.mockResolvedValue(goal as any);
    open();

    fireEvent.press(await screen.findByText("All (₹2.30)"));
    expect(screen.getByDisplayValue("2.30")).toBeTruthy();
  });

  it("records a withdrawal with the chosen reason and goes back when done", async () => {
    api.getGoalById.mockResolvedValue({ ...goal, saved: 750 } as any);
    api.withdrawGoal.mockResolvedValue({ message: "Recorded. No bank money was moved." } as any);
    const nav = open();

    fireEvent.press(await screen.findByText("₹500"));
    fireEvent.press(screen.getByLabelText(/^Reason:/));
    fireEvent.press(screen.getByText("Medical Emergency"));
    fireEvent.press(screen.getByText("Record Emergency Withdrawal"));

    await waitFor(() =>
      expect(api.withdrawGoal).toHaveBeenCalledWith(3, { amount: 500, reason: "medical" })
    );
    const [title, message, buttons] = alert.mock.calls.at(-1);
    expect(title).toBe("Withdrawal recorded");
    expect(message).toMatch(/No bank money was moved/);
    buttons[0].onPress();
    expect(nav.goBack).toHaveBeenCalled();
  });

  it("asks for a reason before recording anything", async () => {
    api.getGoalById.mockResolvedValue({ ...goal, saved: 750 } as any);
    open();

    fireEvent.press(await screen.findByText("₹500"));
    fireEvent.press(screen.getByText("Record Emergency Withdrawal"));

    expect(alert).toHaveBeenCalledWith("Reason Required", expect.any(String));
    expect(api.withdrawGoal).not.toHaveBeenCalled();
  });

  it("picks the first goal that has money when opened without one", async () => {
    api.getGoals.mockResolvedValue([
      { ...goal, goal_id: 1, goal_name: "Empty goal", saved: 0 },
      { ...goal, goal_id: 2, goal_name: "Trip", saved: 120 },
    ] as any);
    open({});

    expect(await screen.findByText("Trip")).toBeTruthy();
    expect(api.getGoalById).not.toHaveBeenCalled();
  });
});
