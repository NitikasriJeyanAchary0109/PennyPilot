import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success" },
}));

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate }),
}));

jest.mock("../utils/dialogs", () => ({
  Alert: { alert: jest.fn() },
  confirmAction: jest.fn(),
}));

jest.mock("../services/api", () => ({
  getErrorMessage: (_e: any, fallback: string) => fallback,
  apiService: {
    getTransactions: jest.fn(),
    createTransaction: jest.fn(),
    updateTransaction: jest.fn(),
    deleteTransaction: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: jest.fn(),
    changePassword: jest.fn(),
    getGoalById: jest.fn(),
    getGoalForecast: jest.fn(),
    getGoalFeasibility: jest.fn(),
    updateGoal: jest.fn(),
    deleteGoal: jest.fn(),
    getNotifications: jest.fn(),
    deleteNotification: jest.fn(),
    clearNotifications: jest.fn(),
    markNotificationRead: jest.fn(),
    markAllNotificationsRead: jest.fn(),
  },
}));

import { apiService } from "../services/api";
import { confirmAction } from "../utils/dialogs";
import TransactionsScreen from "../screens/student/TransactionsScreen";
import ForgotPasswordScreen from "../screens/auth/ForgotPasswordScreen";
import ChangePasswordScreen from "../screens/student/ChangePasswordScreen";
import NotificationsScreen from "../screens/student/NotificationsScreen";
import GoalDetailScreen from "../screens/student/GoalDetailScreen";

const api = apiService as jest.Mocked<typeof apiService>;

const tx = (over: Partial<any> = {}) => ({
  trans_id: 1,
  amount: 250,
  category: "Shopping",
  merchant: "Chai Point",
  type: "debit",
  date: "2026-10-01T10:00:00Z",
  round_up_amount: 0,
  is_round_up_applied: false,
  source: "csv_import",
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe("TransactionsScreen", () => {
  it("shows the latest search's results even when an earlier search answers last", async () => {
    let finishEarlier: (rows: any) => void = () => {};
    api.getTransactions.mockImplementation(((params: any) => {
      if (params?.search === "sw") return new Promise((resolve) => (finishEarlier = resolve));
      if (params?.search === "swiggy")
        return Promise.resolve([tx({ trans_id: 2, merchant: "Swiggy" })]);
      return Promise.resolve([tx()]);
    }) as any);
    render(<TransactionsScreen />);
    await screen.findByText("Chai Point");
    const box = screen.getByPlaceholderText("Search merchant or description");

    fireEvent.changeText(box, "sw");
    await waitFor(() =>
      expect(api.getTransactions).toHaveBeenCalledWith(expect.objectContaining({ search: "sw" }))
    );
    fireEvent.changeText(box, "swiggy");
    expect(await screen.findByText("Swiggy")).toBeTruthy();

    await act(async () => finishEarlier([tx({ trans_id: 3, merchant: "Swiss Cafe" })]));

    expect(screen.getByText("Swiggy")).toBeTruthy();
    expect(screen.queryByText("Swiss Cafe")).toBeNull();
  });

  it("lists transactions with their source and lets the category be corrected for every row of that merchant", async () => {
    api.getTransactions.mockResolvedValue([tx(), tx({ trans_id: 2, merchant: "Bookshop" })] as any);
    api.updateTransaction.mockResolvedValue(tx({ category: "Food" }) as any);

    render(<TransactionsScreen />);
    await screen.findByText("Chai Point");
    expect(screen.getAllByText(/Imported/).length).toBeGreaterThan(0);

    fireEvent.press(screen.getByLabelText(/Chai Point, Shopping/));
    const foodChips = await screen.findAllByText("Food");
    fireEvent.press(foodChips[foodChips.length - 1]);
    fireEvent.press(screen.getByLabelText(/Also change every other Chai Point/));
    fireEvent.press(screen.getByText("Save"));

    await waitFor(() =>
      expect(api.updateTransaction).toHaveBeenCalledWith(1, { category: "Food" }, true)
    );
  });

  it("only changes the one transaction when the checkbox is left alone", async () => {
    api.getTransactions.mockResolvedValue([tx()] as any);
    api.updateTransaction.mockResolvedValue(tx({ category: "Food" }) as any);

    render(<TransactionsScreen />);
    fireEvent.press(await screen.findByLabelText(/Chai Point, Shopping/));
    const foodChips = await screen.findAllByText("Food");
    fireEvent.press(foodChips[foodChips.length - 1]);
    fireEvent.press(screen.getByText("Save"));

    await waitFor(() =>
      expect(api.updateTransaction).toHaveBeenCalledWith(1, { category: "Food" }, false)
    );
  });

  it("restricts Source and Search merchant to letters/strings and validates Amount (₹)", async () => {
    api.getTransactions.mockResolvedValue([] as any);
    api.createTransaction.mockResolvedValue(tx({ trans_id: 9, merchant: "Internship", type: "credit", category: "Income", amount: 5000 }) as any);

    render(<TransactionsScreen />);
    await screen.findByText("No transactions yet");

    const searchBox = screen.getByPlaceholderText("Search merchant or description");
    fireEvent.changeText(searchBox, "Tea123!");
    expect(searchBox.props.value).toBe("Tea");
    expect(screen.getByText("Search accepts letters and spaces only (no numbers or symbols).")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("Log income"));
    const sourceBox = screen.getByPlaceholderText("e.g. Monthly Allowance, Internship");
    const amountBox = screen.getByPlaceholderText("e.g. 5000");

    fireEvent.changeText(sourceBox, "Internship 2026!");
    expect(sourceBox.props.value).toBe("Internship ");
    expect(screen.getByText("Source accepts letters and spaces only (no numbers or symbols).")).toBeTruthy();

    fireEvent.changeText(amountBox, "500.5.9abc");
    expect(amountBox.props.value).toBe("500.59");
    expect(screen.getByText("Enter a valid number in ₹ (digits and decimal only).")).toBeTruthy();

    fireEvent.changeText(sourceBox, "Internship");
    fireEvent.changeText(amountBox, "5000");
    fireEvent.press(screen.getByText("Record income"));

    await waitFor(() =>
      expect(api.createTransaction).toHaveBeenCalledWith({
        amount: 5000,
        category: "Income",
        merchant: "Internship",
        description: "Internship",
        type: "credit",
        applyRoundup: false,
      })
    );
  });

  it("deletes only after the user confirms", async () => {
    api.getTransactions.mockResolvedValue([tx()] as any);
    api.deleteTransaction.mockResolvedValue({} as any);

    render(<TransactionsScreen />);
    fireEvent.press(await screen.findByLabelText(/Chai Point, Shopping/));

    (confirmAction as jest.Mock).mockResolvedValueOnce(false);
    fireEvent.press(screen.getByLabelText(/Delete Chai Point transaction/));
    await waitFor(() => expect(confirmAction).toHaveBeenCalled());
    expect(api.deleteTransaction).not.toHaveBeenCalled();

    (confirmAction as jest.Mock).mockResolvedValueOnce(true);
    fireEvent.press(screen.getByLabelText(/Delete Chai Point transaction/));
    await waitFor(() => expect(api.deleteTransaction).toHaveBeenCalledWith(1));
  });

  it("shows a retryable error instead of an empty list when loading fails", async () => {
    api.getTransactions.mockRejectedValue(new Error("down"));
    render(<TransactionsScreen />);
    expect(await screen.findByText("Couldn't load your transactions.")).toBeTruthy();
  });
});

describe("ForgotPasswordScreen", () => {
  it("walks through email -> code -> new password -> done", async () => {
    api.forgotPassword.mockResolvedValue(undefined as any);
    api.resetPassword.mockResolvedValue(undefined as any);

    render(<ForgotPasswordScreen navigation={{ goBack: jest.fn(), navigate: mockNavigate }} />);
    fireEvent.changeText(screen.getByPlaceholderText("name@college.edu"), "Kai@Test.com");
    fireEvent.press(screen.getByText("Send code"));
    await waitFor(() => expect(api.forgotPassword).toHaveBeenCalledWith("kai@test.com"));

    await screen.findByText("Check your email");
    fireEvent.changeText(screen.getByLabelText("Code from the email"), "ABC123XYZ");
    fireEvent.changeText(screen.getByPlaceholderText(/At least 8/), "brandnewpass9");
    fireEvent.press(screen.getByText("Set new password"));
    await waitFor(() =>
      expect(api.resetPassword).toHaveBeenCalledWith("ABC123XYZ", "brandnewpass9")
    );
    expect(await screen.findByText("Password updated")).toBeTruthy();
  });

  it("rejects a too-short new password before calling the server", async () => {
    api.forgotPassword.mockResolvedValue(undefined as any);
    render(<ForgotPasswordScreen navigation={{ goBack: jest.fn(), navigate: mockNavigate }} />);
    fireEvent.changeText(screen.getByPlaceholderText("name@college.edu"), "a@b.com");
    fireEvent.press(screen.getByText("Send code"));
    await screen.findByText("Check your email");
    fireEvent.changeText(screen.getByLabelText("Code from the email"), "ABC123XYZ");
    fireEvent.changeText(screen.getByPlaceholderText(/At least 8/), "short");
    fireEvent.press(screen.getByText("Set new password"));
    expect(await screen.findByText(/at least 8 characters/i)).toBeTruthy();
    expect(api.resetPassword).not.toHaveBeenCalled();
  });
});

describe("ChangePasswordScreen", () => {
  it("checks the two new passwords match before calling the server", async () => {
    render(<ChangePasswordScreen />);
    fireEvent.changeText(screen.getByLabelText("Current password"), "oldpassword1");
    fireEvent.changeText(screen.getByPlaceholderText(/At least 8/), "brandnewpass9");
    fireEvent.changeText(screen.getByLabelText("New password again"), "different-pass-9");
    // The title and the button share the text; the button comes last.
    const matches = screen.getAllByText("Change password");
    fireEvent.press(matches[matches.length - 1]);
    expect(await screen.findByText("The two new passwords don't match.")).toBeTruthy();
    expect(api.changePassword).not.toHaveBeenCalled();
  });
});

describe("NotificationsScreen", () => {
  const note = (id: number, status = "unread") => ({
    notif_id: id,
    title: `Note ${id}`,
    message: "Something happened",
    status,
    created_at: "2026-10-01T10:00:00Z",
  });

  it("removes one notification and can clear them all after confirming", async () => {
    api.getNotifications.mockResolvedValue([note(1), note(2)] as any);
    api.deleteNotification.mockResolvedValue(undefined as any);
    api.clearNotifications.mockResolvedValue({ removed: 1 } as any);

    render(<NotificationsScreen />);
    await screen.findByText("Note 1");

    fireEvent.press(screen.getByLabelText("Remove notification: Note 1"));
    await waitFor(() => expect(api.deleteNotification).toHaveBeenCalledWith(1));
    expect(screen.queryByText("Note 1")).toBeNull();

    (confirmAction as jest.Mock).mockResolvedValueOnce(true);
    fireEvent.press(screen.getByLabelText("Clear all notifications"));
    await waitFor(() => expect(api.clearNotifications).toHaveBeenCalled());
    expect(await screen.findByText("All caught up!")).toBeTruthy();
  });

  it("puts a notification back if removing it fails", async () => {
    api.getNotifications.mockResolvedValue([note(1)] as any);
    api.deleteNotification.mockRejectedValue(new Error("nope"));

    render(<NotificationsScreen />);
    await screen.findByText("Note 1");
    fireEvent.press(screen.getByLabelText("Remove notification: Note 1"));
    await waitFor(() => expect(api.deleteNotification).toHaveBeenCalled());
    expect(await screen.findByText("Note 1")).toBeTruthy();
  });
});


describe("GoalDetailScreen", () => {
  const goal = {
    goal_id: 7,
    goal_name: "New laptop",
    saved: 1200,
    target: 40000,
    deadline: "2099-01-01T00:00:00Z",
    progress_percentage: 3,
  };
  const navigation = { goBack: jest.fn(), navigate: jest.fn() };

  beforeEach(() => {
    api.getGoalById.mockResolvedValue(goal as any);
    api.getGoalForecast.mockRejectedValue(new Error("no ai"));
    api.getGoalFeasibility.mockResolvedValue({
      goal_id: 7,
      status: "behind",
      required_weekly_savings: "120.00",
      remaining_amount: "38800.00",
      current_weekly_savings_rate: "50.00",
    });
  });

  it("edits the goal with validation and then saves it", async () => {
    api.updateGoal.mockResolvedValue({ ...goal, goal_name: "Better laptop", target: 50000 } as any);
    render(<GoalDetailScreen route={{ params: { goal } }} navigation={navigation} />);

    fireEvent.press(await screen.findByLabelText("Edit this goal"));
    fireEvent.changeText(screen.getByLabelText("Goal name"), "Better laptop");
    fireEvent.changeText(screen.getByLabelText("Target amount (₹)"), "0");
    fireEvent.press(screen.getByText("Save changes"));
    expect(await screen.findByText("The target must be more than ₹0.")).toBeTruthy();
    expect(api.updateGoal).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByLabelText("Target amount (₹)"), "50000");
    fireEvent.press(screen.getByText("Save changes"));
    await waitFor(() =>
      expect(api.updateGoal).toHaveBeenCalledWith(7, {
        goal_name: "Better laptop",
        target: 50000,
        deadline: "2099-01-01",
      })
    );
  });

  it("deleting a goal with savings warns about the money and moves it back (force)", async () => {
    api.deleteGoal.mockResolvedValue(undefined as any);
    (confirmAction as jest.Mock).mockResolvedValueOnce(true);
    render(<GoalDetailScreen route={{ params: { goal } }} navigation={navigation} />);

    fireEvent.press(await screen.findByLabelText("Delete this goal"));
    await waitFor(() => expect(api.deleteGoal).toHaveBeenCalledWith(7, true));
    expect((confirmAction as jest.Mock).mock.calls[0][1]).toContain("1,200.00");
    expect(navigation.navigate).toHaveBeenCalledWith("Goals");
  });

  it("shows the weekly amount needed from the server (no client-side maths)", async () => {
    render(<GoalDetailScreen route={{ params: { goal } }} navigation={navigation} />);
    expect(await screen.findByText(/₹120.00/)).toBeTruthy();
    expect(screen.getByText(/behind/i)).toBeTruthy();
  });
});
