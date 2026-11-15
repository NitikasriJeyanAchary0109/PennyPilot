import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
  useIsFocused: () => true,
}));

jest.mock("../hooks/useAuth", () => ({ useAuth: () => ({ logout: jest.fn() }) }));

const mockAlert = jest.fn();
jest.mock("../utils/dialogs", () => ({
  Alert: { alert: (...args: any[]) => mockAlert(...args) },
  confirmAction: jest.fn(),
}));

jest.mock("../services/api", () => ({
  getErrorMessage: (_e: any, fallback: string) => fallback,
  apiService: {
    getCurrentUser: jest.fn(),
    getRoundupStats: jest.fn(),
    getGoals: jest.fn(),
    getTransactions: jest.fn(),
    getBudgets: jest.fn(),
    getNotifications: jest.fn(),
    createTransaction: jest.fn(),
    explainRoundup: jest.fn(),
    simulateBankTransaction: jest.fn(),
  },
}));

import { apiService } from "../services/api";
import { LogPurchaseCard } from "../screens/student/home/LogPurchaseCard";
import { RecentTransactionsCard } from "../screens/student/home/RecentTransactionsCard";
import { BankSandboxCard } from "../screens/student/home/BankSandboxCard";
import HomeScreen from "../screens/student/HomeScreen";

const api = apiService as jest.Mocked<typeof apiService>;

beforeEach(() => jest.clearAllMocks());

describe("LogPurchaseCard", () => {
  it("refuses an empty store name and a bad amount without calling the server", () => {
    render(<LogPurchaseCard budgetCategories={[]} onLogged={jest.fn()} />);
    fireEvent.press(screen.getByText("Log purchase & round up →"));
    expect(mockAlert).toHaveBeenCalledWith("Missing description", expect.any(String));

    fireEvent.changeText(screen.getByPlaceholderText(/Campus Coffee/), "Canteen");
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 185.00"), "abc");
    fireEvent.press(screen.getByText("Log purchase & round up →"));
    expect(mockAlert).toHaveBeenLastCalledWith("Invalid amount", expect.any(String));
    expect(api.createTransaction).not.toHaveBeenCalled();
  });

  it("sends the purchase with the chosen category, hands the answer to the parent and clears the form", async () => {
    const answer = { roundup_applied: true, trans_id: 5, roundup_details: { success: true } };
    api.createTransaction.mockResolvedValue(answer as any);
    const onLogged = jest.fn();

    render(<LogPurchaseCard budgetCategories={["Gym"]} onLogged={onLogged} />);
    fireEvent.changeText(screen.getByPlaceholderText(/Campus Coffee/), "Canteen");
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 185.00"), "127.60");
    fireEvent.press(screen.getByText("Gym")); // budgeted categories are offered too
    fireEvent.press(screen.getByText("Log purchase & round up →"));

    await waitFor(() =>
      expect(api.createTransaction).toHaveBeenCalledWith({
        description: "Canteen",
        amount: 127.6,
        category: "Gym",
        merchant: "Canteen",
        type: "debit",
      })
    );
    await waitFor(() => expect(onLogged).toHaveBeenCalledWith(answer));
    await waitFor(() =>
      expect(screen.getByPlaceholderText(/Campus Coffee/).props.value).toBe("")
    );
  });

  it("keeps what was typed when the server rejects the purchase", async () => {
    api.createTransaction.mockRejectedValue(new Error("down"));
    render(<LogPurchaseCard budgetCategories={[]} onLogged={jest.fn()} />);
    fireEvent.changeText(screen.getByPlaceholderText(/Campus Coffee/), "Canteen");
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 185.00"), "50");
    fireEvent.press(screen.getByText("Log purchase & round up →"));
    await waitFor(() =>
      expect(mockAlert).toHaveBeenCalledWith("Couldn't log purchase", "Failed to log the purchase.")
    );
    expect(screen.getByPlaceholderText(/Campus Coffee/).props.value).toBe("Canteen");
  });
});

describe("RecentTransactionsCard", () => {
  const rows: any[] = [
    {
      trans_id: 1,
      merchant: "Chai Point",
      category: "Food",
      amount: 40,
      type: "debit",
      date: "2026-10-01T10:00:00Z",
      source: "bank_simulation",
    },
  ];

  it("labels simulated rows and routes the two links", () => {
    const onSeeAll = jest.fn();
    const onManage = jest.fn();
    render(
      <RecentTransactionsCard
        loading={false}
        transactions={rows}
        onSeeAll={onSeeAll}
        onManage={onManage}
      />
    );
    expect(screen.getByText(/Simulated/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Fix categories or remove transactions"));
    fireEvent.press(screen.getByLabelText("See all transactions"));
    expect(onManage).toHaveBeenCalled();
    expect(onSeeAll).toHaveBeenCalled();
  });

  it("says so when there is nothing yet", () => {
    render(
      <RecentTransactionsCard loading={false} transactions={[]} onSeeAll={jest.fn()} onManage={jest.fn()} />
    );
    expect(screen.getByText(/No transactions yet/)).toBeTruthy();
  });
});

describe("BankSandboxCard", () => {
  it("is honest about having no real bank and triggers the simulation", () => {
    const onSimulate = jest.fn();
    render(<BankSandboxCard navigation={{ navigate: jest.fn() }} simulating={false} onSimulate={onSimulate} />);
    expect(screen.getByText(/Not connected to a real bank/)).toBeTruthy();
    fireEvent.press(screen.getByText("Simulate a payment"));
    expect(onSimulate).toHaveBeenCalled();
  });
});

describe("HomeScreen", () => {
  it("assembles the dashboard from the backend's numbers and shows the three cards", async () => {
    api.getCurrentUser.mockResolvedValue({ full_name: "Kai Tester" });
    api.getRoundupStats.mockResolvedValue({ total_saved: "12.50", roundup_transactions_count: 3 } as any);
    api.getGoals.mockResolvedValue([] as any);
    api.getTransactions.mockResolvedValue([] as any);
    api.getBudgets.mockResolvedValue([] as any);
    api.getNotifications.mockResolvedValue([] as any);

    render(<HomeScreen navigation={{ navigate: jest.fn() }} />);
    expect(await screen.findByText("Bank sandbox")).toBeTruthy();
    expect(screen.getByText("Log a purchase")).toBeTruthy();
    expect(screen.getByText("Recent Transactions")).toBeTruthy();
    expect(await screen.findByText(/12\.50/)).toBeTruthy();
  });
});
