import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success", Warning: "warning" },
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));

jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));

jest.mock("../utils/dialogs", () => ({
  Alert: { alert: jest.fn() },
  confirmAction: jest.fn(),
}));

jest.mock("../services/api", () => ({
  getErrorMessage: (e: any, fallback: string) => e?.response?.data?.detail ?? fallback,
  apiService: {
    createTransaction: jest.fn(),
    uploadStatement: jest.fn(),
    getNegotiatorSubscriptions: jest.fn(),
    syncSubscriptions: jest.fn(),
    evaluatePurchase: jest.fn(),
  },
}));

import * as DocumentPicker from "expo-document-picker";
import { apiService } from "../services/api";
import { Alert } from "../utils/dialogs";
import SpendingEntryChoiceScreen from "../screens/student/SpendingEntryChoiceScreen";
import ManualIncomeExpenseScreen from "../screens/student/ManualIncomeExpenseScreen";
import CSVUploadScreen from "../screens/onboarding/CSVUploadScreen";
import SubscriptionNegotiatorScreen from "../screens/student/SubscriptionNegotiatorScreen";

const api = apiService as jest.Mocked<typeof apiService>;
const alert = Alert.alert as jest.Mock;
const pick = DocumentPicker.getDocumentAsync as jest.Mock;
const nav = () => ({ navigate: jest.fn(), goBack: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
});

// ------------------------------------------------------- spending entry choice
describe("SpendingEntryChoiceScreen", () => {
  it("offers manual entry and statement upload", () => {
    const navigation = nav();
    render(<SpendingEntryChoiceScreen navigation={navigation} />);

    fireEvent.press(screen.getByLabelText(/^Manual entry/));
    fireEvent.press(screen.getByLabelText(/^Upload CSV/));

    expect(navigation.navigate).toHaveBeenNthCalledWith(1, "ManualIncomeExpense");
    expect(navigation.navigate).toHaveBeenNthCalledWith(2, "CSVUpload");
  });
});

// ------------------------------------------------------------- manual entry
describe("ManualIncomeExpenseScreen", () => {
  const enterIncome = (value: string) =>
    fireEvent.changeText(screen.getByLabelText("Monthly income input in Rupees"), value);
  const submit = () => fireEvent.press(screen.getByLabelText("Continue to Your Goal"));

  it("needs a monthly income before saving anything", () => {
    render(<ManualIncomeExpenseScreen navigation={nav()} />);

    submit();

    expect(alert).toHaveBeenCalledWith("Monthly Income Required", expect.any(String));
    expect(api.createTransaction).not.toHaveBeenCalled();
  });

  it("needs an amount for every ticked cost", () => {
    render(<ManualIncomeExpenseScreen navigation={nav()} />);
    enterIncome("12000");
    fireEvent.press(screen.getByLabelText("Rent & Housing"));

    submit();

    expect(alert).toHaveBeenCalledWith("Amount needed", expect.stringContaining("Rent & Housing"));
    expect(api.createTransaction).not.toHaveBeenCalled();
  });

  it("records income and costs as baseline entries that never round up", async () => {
    api.createTransaction.mockResolvedValue({} as any);
    const navigation = nav();
    render(<ManualIncomeExpenseScreen navigation={navigation} />);
    enterIncome("12,000");
    fireEvent.press(screen.getByLabelText("Rent & Housing"));
    fireEvent.changeText(screen.getByLabelText("Monthly amount for Rent & Housing"), "6000");

    submit();

    await waitFor(() => expect(navigation.navigate).toHaveBeenCalledWith("CreateGoal"));
    expect(api.createTransaction).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ amount: 12000, type: "credit", applyRoundup: false })
    );
    expect(api.createTransaction).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ amount: 6000, type: "debit", applyRoundup: false })
    );
  });

  it("does not record the income twice when a retry follows a partial failure", async () => {
    api.createTransaction
      .mockResolvedValueOnce({} as any) // income saved
      .mockRejectedValueOnce(new Error("timeout")) // rent failed
      .mockResolvedValue({} as any);
    const navigation = nav();
    render(<ManualIncomeExpenseScreen navigation={navigation} />);
    enterIncome("12000");
    fireEvent.press(screen.getByLabelText("Rent & Housing"));
    fireEvent.changeText(screen.getByLabelText("Monthly amount for Rent & Housing"), "6000");

    submit();
    await waitFor(() => expect(alert).toHaveBeenCalledWith("Could Not Save Setup", expect.any(String)));
    submit();

    await waitFor(() => expect(navigation.navigate).toHaveBeenCalledWith("CreateGoal"));
    const credits = api.createTransaction.mock.calls.filter(([tx]) => tx.type === "credit");
    expect(credits).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- CSV upload
describe("CSVUploadScreen", () => {
  const file = { canceled: false, assets: [{ uri: "file://s.csv", name: "s.csv", mimeType: "text/csv" }] };
  const summary = (over: Partial<any> = {}) => ({
    imported_count: 81,
    failed_count: 0,
    duplicates_skipped: 0,
    errors: [],
    ...over,
  });
  const choose = () => fireEvent.press(screen.getByLabelText("Tap to select CSV transactions file"));

  it("does nothing when the student cancels the file picker", async () => {
    pick.mockResolvedValue({ canceled: true, assets: null });
    render(<CSVUploadScreen navigation={nav()} />);

    choose();

    await waitFor(() => expect(pick).toHaveBeenCalled());
    expect(api.uploadStatement).not.toHaveBeenCalled();
  });

  it("says an import is history only, then opens the spending analysis", async () => {
    pick.mockResolvedValue(file);
    api.uploadStatement.mockResolvedValue(summary() as any);
    const navigation = nav();
    render(<CSVUploadScreen navigation={navigation} />);

    choose();

    await waitFor(() => expect(alert).toHaveBeenCalled());
    const [title, details, buttons] = alert.mock.calls[0];
    expect(title).toBe("Import complete");
    expect(details).toMatch(/Imported 81 transactions/);
    expect(details).toMatch(/doesn't add anything to your savings/);
    buttons[0].onPress();
    expect(navigation.navigate).toHaveBeenCalledWith("SpendingAnalysis");
  });

  it("explains a re-import that added nothing", async () => {
    pick.mockResolvedValue(file);
    api.uploadStatement.mockResolvedValue(summary({ imported_count: 0, duplicates_skipped: 81 }) as any);
    render(<CSVUploadScreen navigation={nav()} />);

    choose();

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        "Nothing new was imported",
        expect.stringContaining("All 81 rows are already in your transactions")
      )
    );
  });

  it("lists the first rows it had to skip", async () => {
    pick.mockResolvedValue(file);
    api.uploadStatement.mockResolvedValue(
      summary({
        imported_count: 2,
        failed_count: 1,
        errors: [{ row: 4, column: "amount", error: "Amount must be positive" }],
      }) as any
    );
    render(<CSVUploadScreen navigation={nav()} />);

    choose();

    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(alert.mock.calls[0][1]).toMatch(/Row 4: Amount must be positive/);
  });

  it("shows the server's reason when the import is refused", async () => {
    pick.mockResolvedValue(file);
    api.uploadStatement.mockRejectedValue({ response: { data: { detail: "CSV file is too large (max 2 MB)." } } });
    render(<CSVUploadScreen navigation={nav()} />);

    choose();

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith("Import failed", "CSV file is too large (max 2 MB).")
    );
  });
});

// ---------------------------------------------------------------- negotiator
const netflix = {
  id: "sub-netflix",
  name: "Netflix",
  merchant: "Netflix",
  amount: "499.00",
  category: "Subscriptions",
  billing_date: "around the 5th of each month",
  annual_cost: "5988.00",
  auto_tracked: true,
};

// The button stays disabled until the subscription has loaded and is selected;
// pressing it earlier does nothing, so wait for it to be enabled.
const pressPauseImpactOnceEnabled = async () => {
  await waitFor(() =>
    expect(screen.getByLabelText("See Pause Impact →").props.accessibilityState?.disabled).toBe(
      false
    )
  );
  fireEvent.press(screen.getByText("See Pause Impact →"));
};

describe("SubscriptionNegotiatorScreen", () => {
  it("evaluates pausing the detected subscription", async () => {
    api.getNegotiatorSubscriptions.mockResolvedValue([netflix] as any);
    api.evaluatePurchase.mockResolvedValue({
      advice: "Pausing for a month is an easy win.",
      budget_status: "no_budget",
      goal_impact: "reaches 'Laptop' goal about 12 days sooner",
    } as any);
    render(<SubscriptionNegotiatorScreen navigation={nav()} />);

    await pressPauseImpactOnceEnabled();

    await waitFor(() =>
      expect(api.evaluatePurchase).toHaveBeenCalledWith({
        price: 499,
        category: "Subscriptions",
        description: "Netflix",
        kind: "pause",
      })
    );
    expect(await screen.findByText(/12 days sooner/)).toBeTruthy();
    expect(screen.getByText("No budget set")).toBeTruthy();
  });

  it("checks a one-off purchase and shows the budget verdict", async () => {
    api.getNegotiatorSubscriptions.mockResolvedValue([] as any);
    api.evaluatePurchase.mockResolvedValue({
      advice: "Maybe wait a week.",
      budget_status: "warning",
      goal_impact: "delays 'Laptop' goal by ~3 days",
    } as any);
    render(<SubscriptionNegotiatorScreen navigation={nav()} />);

    fireEvent.press(await screen.findByText("Custom Purchase"));
    fireEvent.changeText(screen.getByPlaceholderText(/Noise-Cancelling Headphones/), "Earbuds");
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 2499"), "1999");
    fireEvent.press(screen.getByText("Should I Buy This?"));

    await waitFor(() =>
      expect(api.evaluatePurchase).toHaveBeenCalledWith(
        expect.objectContaining({ price: 1999, description: "Earbuds", kind: "purchase" })
      )
    );
    expect(await screen.findByText("Near budget limit")).toBeTruthy();
    expect(screen.getByText(/~3 days/)).toBeTruthy();
  });

  it("sends nothing until a name and a price are entered", async () => {
    api.getNegotiatorSubscriptions.mockResolvedValue([] as any);
    render(<SubscriptionNegotiatorScreen navigation={nav()} />);

    fireEvent.press(await screen.findByText("Custom Purchase"));
    fireEvent.press(screen.getByText("Should I Buy This?"));

    expect(api.evaluatePurchase).not.toHaveBeenCalled();
  });

  it("refuses a zero price without calling the server", async () => {
    api.getNegotiatorSubscriptions.mockResolvedValue([] as any);
    render(<SubscriptionNegotiatorScreen navigation={nav()} />);

    fireEvent.press(await screen.findByText("Custom Purchase"));
    fireEvent.changeText(screen.getByPlaceholderText(/Noise-Cancelling Headphones/), "Earbuds");
    fireEvent.changeText(screen.getByPlaceholderText("e.g. 2499"), "0");
    fireEvent.press(screen.getByText("Should I Buy This?"));

    expect(alert).toHaveBeenCalledWith("Invalid Price", expect.any(String));
    expect(api.evaluatePurchase).not.toHaveBeenCalled();
  });

  it("says when subscriptions can't be loaded", async () => {
    api.getNegotiatorSubscriptions.mockRejectedValue(new Error("down"));
    render(<SubscriptionNegotiatorScreen navigation={nav()} />);

    expect(await screen.findByText("Couldn't load your subscriptions.")).toBeTruthy();
  });

  it("reports the AI being unavailable instead of showing advice", async () => {
    api.getNegotiatorSubscriptions.mockResolvedValue([netflix] as any);
    api.evaluatePurchase.mockRejectedValue({
      response: { data: { detail: "The AI negotiator is temporarily unavailable." } },
    });
    render(<SubscriptionNegotiatorScreen navigation={nav()} />);

    await pressPauseImpactOnceEnabled();

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(
        "Couldn't evaluate",
        "The AI negotiator is temporarily unavailable."
      )
    );
    expect(screen.queryByText("No budget set")).toBeNull();
  });
});
