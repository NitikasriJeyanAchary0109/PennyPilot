import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success" },
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
}));

const mockLogout = jest.fn();
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ logout: mockLogout, userRole: "student" }),
}));

jest.mock("../utils/dialogs", () => ({
  Alert: { alert: jest.fn() },
  confirmAction: jest.fn(),
}));

jest.mock("../services/api", () => ({
  getErrorMessage: (e: any, fallback = "Something went wrong.") =>
    e?.response?.data?.detail ?? fallback,
  apiService: {
    getCurrentUser: jest.fn(),
    logoutEverywhere: jest.fn(),
    getRoundupStats: jest.fn(),
    getTransactions: jest.fn(),
    getRoundupSetting: jest.fn(),
    previewRoundupSetting: jest.fn(),
    updateRoundupSetting: jest.fn(),
  },
}));

import { apiService } from "../services/api";
import { Alert, confirmAction } from "../utils/dialogs";
import ProfileScreen from "../screens/student/ProfileScreen";
import RoundupTrackerScreen from "../screens/student/RoundupTrackerScreen";
import RoundupSettingsScreen from "../screens/student/RoundupSettingsScreen";

const api = apiService as jest.Mocked<typeof apiService>;
const alert = Alert.alert as jest.Mock;
const confirm = confirmAction as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

// ------------------------------------------------------------------- Profile
describe("ProfileScreen", () => {
  beforeEach(() => {
    api.getCurrentUser.mockResolvedValue({
      full_name: "Asha Rao",
      email: "asha@example.com",
      role: "student",
    } as any);
  });

  it("shows the signed-in student's name, e-mail and initials", async () => {
    render(<ProfileScreen />);

    expect(await screen.findByText("Asha Rao")).toBeTruthy();
    expect(screen.getByText("asha@example.com")).toBeTruthy();
    expect(screen.getByText("AR")).toBeTruthy();
  });

  it("still renders with placeholders when the profile can't be loaded", async () => {
    api.getCurrentUser.mockRejectedValue(new Error("offline"));
    render(<ProfileScreen />);

    await waitFor(() => expect(api.getCurrentUser).toHaveBeenCalled());
    expect(screen.getByText("Penny Pilot User")).toBeTruthy();
    expect(screen.getByText("PP")).toBeTruthy();
  });

  it.each([
    ["Notifications", "Notifications"],
    ["Budgets and Spending Limits", "Budgets"],
    ["Transactions, fix categories or remove entries", "Transactions"],
    ["Change password", "ChangePassword"],
    ["Round-up rule", "RoundupSettings"],
  ])("the %s row opens the %s screen", async (label, route) => {
    render(<ProfileScreen />);
    await screen.findByText("Asha Rao");

    fireEvent.press(screen.getByLabelText(label));

    expect(mockNavigate).toHaveBeenCalledWith(route);
  });

  it("asks before signing out and only signs out once confirmed", async () => {
    render(<ProfileScreen />);
    await screen.findByText("Asha Rao");

    fireEvent.press(screen.getByLabelText("Log out of Penny Pilot"));

    expect(mockLogout).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0][2];
    await act(async () => {
      await buttons.find((b: any) => b.text === "Log Out").onPress();
    });
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it("does nothing when 'sign out of all devices' is cancelled", async () => {
    confirm.mockResolvedValue(false);
    render(<ProfileScreen />);
    await screen.findByText("Asha Rao");

    fireEvent.press(screen.getByLabelText("Sign out of all devices"));

    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(api.logoutEverywhere).not.toHaveBeenCalled();
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it("revokes every session on the server, then signs out here", async () => {
    confirm.mockResolvedValue(true);
    api.logoutEverywhere.mockResolvedValue(undefined);
    render(<ProfileScreen />);
    await screen.findByText("Asha Rao");

    fireEvent.press(screen.getByLabelText("Sign out of all devices"));

    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
    expect(api.logoutEverywhere).toHaveBeenCalledTimes(1);
  });

  it("stays signed in and explains when the server can't sign out everywhere", async () => {
    confirm.mockResolvedValue(true);
    api.logoutEverywhere.mockRejectedValue({
      response: { data: { detail: "Too many requests." } },
    });
    render(<ProfileScreen />);
    await screen.findByText("Asha Rao");

    fireEvent.press(screen.getByLabelText("Sign out of all devices"));

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith("Couldn't sign out everywhere", "Too many requests.")
    );
    expect(mockLogout).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------- Round-up tracker
const stats = (total: string, count: number) => ({
  total_saved: total,
  roundup_transactions_count: count,
  currency: "INR",
});

const tx = (over: Partial<any> = {}) => ({
  trans_id: 1,
  merchant: "Chai Point",
  category: "Food",
  date: "2026-11-10T09:00:00Z",
  amount: "49.50",
  round_up_amount: "0.50",
  source: "manual",
  ...over,
});

const nav = () => ({ navigate: jest.fn(), goBack: jest.fn() });

describe("RoundupTrackerScreen", () => {
  it("shows the server's total and count, and each purchase's round-up", async () => {
    api.getRoundupStats.mockResolvedValue(stats("1234.5", 3));
    api.getTransactions.mockResolvedValue([tx()] as any);
    render(<RoundupTrackerScreen navigation={nav()} />);

    expect(await screen.findByText("₹1,234.50")).toBeTruthy();
    expect(screen.getByText("3 round-ups")).toBeTruthy();
    expect(screen.getByText("Chai Point")).toBeTruthy();
    expect(screen.getByText("+₹0.50")).toBeTruthy();
    expect(screen.getByText("spent ₹49.50")).toBeTruthy();
  });

  it("says '1 round-up', not '1 round-ups'", async () => {
    api.getRoundupStats.mockResolvedValue(stats("0.50", 1));
    api.getTransactions.mockResolvedValue([tx()] as any);
    render(<RoundupTrackerScreen navigation={nav()} />);

    expect(await screen.findByText("1 round-up")).toBeTruthy();
  });

  it("labels bank-sandbox purchases as simulated", async () => {
    api.getRoundupStats.mockResolvedValue(stats("0.50", 1));
    api.getTransactions.mockResolvedValue([tx({ source: "bank_simulation" })] as any);
    render(<RoundupTrackerScreen navigation={nav()} />);

    expect(await screen.findByText(/• Simulated/)).toBeTruthy();
  });

  it("asks the server for round-up purchases only, over all time", async () => {
    api.getRoundupStats.mockResolvedValue(stats("0", 0));
    api.getTransactions.mockResolvedValue([] as any);
    render(<RoundupTrackerScreen navigation={nav()} />);

    await waitFor(() => expect(api.getTransactions).toHaveBeenCalled());
    expect(api.getRoundupStats).toHaveBeenCalledWith(undefined);
    expect(api.getTransactions).toHaveBeenCalledWith({
      hasRoundup: true,
      sinceDays: undefined,
      limit: 100,
    });
  });

  it("re-queries totals and list for the chosen period", async () => {
    api.getRoundupStats.mockResolvedValue(stats("0", 0));
    api.getTransactions.mockResolvedValue([] as any);
    render(<RoundupTrackerScreen navigation={nav()} />);
    await screen.findByText("No round-ups in this period");

    fireEvent.press(screen.getByText("Past 7 Days"));

    await waitFor(() => expect(api.getRoundupStats).toHaveBeenLastCalledWith(7));
    expect(api.getTransactions).toHaveBeenLastCalledWith({
      hasRoundup: true,
      sinceDays: 7,
      limit: 100,
    });
  });

  it("keeps the newest period's figures when an older request answers last", async () => {
    let finishAllTime: (v: any) => void = () => {};
    api.getRoundupStats.mockImplementation((sinceDays?: number) =>
      sinceDays === 7
        ? Promise.resolve(stats("2.00", 2))
        : new Promise((resolve) => {
            finishAllTime = resolve;
          })
    );
    api.getTransactions.mockResolvedValue([] as any);
    render(<RoundupTrackerScreen navigation={nav()} />);

    fireEvent.press(screen.getByText("Past 7 Days"));
    expect(await screen.findByText("₹2.00")).toBeTruthy();

    await act(async () => {
      finishAllTime(stats("999.00", 40));
    });

    expect(screen.getByText("₹2.00")).toBeTruthy();
    expect(screen.queryByText("₹999.00")).toBeNull();
  });

  it("offers a way to Home when there are no round-ups", async () => {
    api.getRoundupStats.mockResolvedValue(stats("0", 0));
    api.getTransactions.mockResolvedValue([] as any);
    const navigation = nav();
    render(<RoundupTrackerScreen navigation={navigation} />);

    fireEvent.press(await screen.findByText("Go to Home →"));

    expect(navigation.navigate).toHaveBeenCalledWith("Home");
  });

  it("shows the load error instead of an empty state", async () => {
    api.getRoundupStats.mockRejectedValue(new Error("offline"));
    api.getTransactions.mockResolvedValue([] as any);
    render(<RoundupTrackerScreen navigation={nav()} />);

    expect(await screen.findByText("Couldn't load your round-ups.")).toBeTruthy();
    expect(screen.queryByText("No round-ups in this period")).toBeNull();
  });

  it("links to the round-up rule setting", async () => {
    api.getRoundupStats.mockResolvedValue(stats("0", 0));
    api.getTransactions.mockResolvedValue([] as any);
    const navigation = nav();
    render(<RoundupTrackerScreen navigation={navigation} />);
    await screen.findByText("No round-ups in this period");

    fireEvent.press(screen.getByLabelText("Change how purchases round up"));

    expect(navigation.navigate).toHaveBeenCalledWith("RoundupSettings");
  });

  it("goes back from the header", async () => {
    api.getRoundupStats.mockResolvedValue(stats("0", 0));
    api.getTransactions.mockResolvedValue([] as any);
    const navigation = nav();
    render(<RoundupTrackerScreen navigation={navigation} />);
    await screen.findByText("No round-ups in this period");

    fireEvent.press(screen.getByLabelText("Back"));

    expect(navigation.goBack).toHaveBeenCalled();
  });
});

// ------------------------------------------------------------ Round-up rule
const setting = (step: number | null, roundups: string[] = ["0.40", "5.00", "10.00", "1.00"]) => ({
  step,
  rule: step === null ? "Smart rule." : `Every purchase rounds up to the next multiple of ₹${step}.`,
  examples: ["127.60", "145.00", "150.00", "499.00"].map((amount, i) => ({
    amount,
    roundup: roundups[i],
  })),
  presets: [1, 5, 10, 20, 50, 100],
  min_step: 1,
  max_step: 500,
});

const selected = (label: string) => screen.getByLabelText(label).props.accessibilityState?.selected;

describe("RoundupSettingsScreen", () => {
  beforeEach(() => {
    api.getRoundupSetting.mockResolvedValue(setting(null) as any);
    api.previewRoundupSetting.mockImplementation(((step: number | null) =>
      Promise.resolve(setting(step, ["22.40", "5.00", "0.00", "1.00"]))) as any);
  });

  it("opens on the saved rule with what it saves", async () => {
    render(<RoundupSettingsScreen />);

    expect(await screen.findByLabelText("A ₹127.60 purchase saves ₹0.40")).toBeTruthy();
    expect(selected("Smart (default)")).toBe(true);
    expect(screen.getByText("Saved")).toBeTruthy();
    expect(api.previewRoundupSetting).not.toHaveBeenCalled();
  });

  it("previews a preset with the server's figures before anything is saved", async () => {
    render(<RoundupSettingsScreen />);
    fireEvent.press(await screen.findByLabelText("Next ₹50"));

    expect(await screen.findByLabelText("A ₹127.60 purchase saves ₹22.40")).toBeTruthy();
    expect(api.previewRoundupSetting).toHaveBeenLastCalledWith(50);
    expect(screen.getByText("saves nothing")).toBeTruthy();
    expect(api.updateRoundupSetting).not.toHaveBeenCalled();
  });

  it("saves the chosen step, confirms it and goes back", async () => {
    api.updateRoundupSetting.mockResolvedValue(setting(50) as any);
    render(<RoundupSettingsScreen />);
    fireEvent.press(await screen.findByLabelText("Next ₹50"));

    fireEvent.press(screen.getByText("Save rule"));

    await waitFor(() => expect(api.updateRoundupSetting).toHaveBeenCalledWith(50));
    const [title, message, buttons] = alert.mock.calls[0];
    expect(title).toBe("Round-up rule saved");
    expect(message).toContain("next multiple of ₹50");
    expect(message).toContain("from now on");
    buttons[0].onPress();
    expect(mockGoBack).toHaveBeenCalled();
  });

  it("can go back to the smart rule", async () => {
    api.getRoundupSetting.mockResolvedValue(setting(20) as any);
    api.updateRoundupSetting.mockResolvedValue(setting(null) as any);
    render(<RoundupSettingsScreen />);
    await screen.findByText("Saved");
    expect(selected("Next ₹20")).toBe(true);

    fireEvent.press(screen.getByLabelText("Smart (default)"));
    fireEvent.press(screen.getByText("Save rule"));

    await waitFor(() => expect(api.updateRoundupSetting).toHaveBeenCalledWith(null));
  });

  it("previews and saves a custom whole-rupee step", async () => {
    api.updateRoundupSetting.mockResolvedValue(setting(25) as any);
    render(<RoundupSettingsScreen />);
    fireEvent.press(await screen.findByLabelText("Custom amount"));

    fireEvent.changeText(screen.getByLabelText("Round up to the next multiple of (₹)"), "25");
    await waitFor(() => expect(api.previewRoundupSetting).toHaveBeenLastCalledWith(25));
    fireEvent.press(screen.getByText("Save rule"));

    await waitFor(() => expect(api.updateRoundupSetting).toHaveBeenCalledWith(25));
  });

  it.each(["0", "501", "12.5", "abc"])(
    "refuses the custom step %s without asking the server",
    async (typed) => {
      render(<RoundupSettingsScreen />);
      fireEvent.press(await screen.findByLabelText("Custom amount"));
      fireEvent.changeText(screen.getByLabelText("Round up to the next multiple of (₹)"), typed);

      fireEvent.press(screen.getByText("Save rule"));

      expect(screen.getAllByText("Enter a whole number from 1 to 500.").length).toBeGreaterThan(0);
      expect(screen.getByText("Enter a whole number of rupees from 1 to 500.")).toBeTruthy();
      expect(api.updateRoundupSetting).not.toHaveBeenCalled();
      expect(api.previewRoundupSetting).not.toHaveBeenCalledWith(Number(typed));
    }
  );

  it("opens a saved custom step with the field filled in", async () => {
    api.getRoundupSetting.mockResolvedValue(setting(25) as any);
    render(<RoundupSettingsScreen />);

    await screen.findByText("Saved");
    expect(selected("Custom amount")).toBe(true);
    expect(screen.getByLabelText("Round up to the next multiple of (₹)").props.value).toBe("25");
  });

  it("keeps the newest choice's preview when an older one answers last", async () => {
    let finishFive: (v: any) => void = () => {};
    api.previewRoundupSetting.mockImplementation(((step: number | null) =>
      step === 5
        ? new Promise((resolve) => (finishFive = resolve))
        : Promise.resolve(setting(step, ["2.40", "5.00", "0.00", "1.00"]))) as any);
    render(<RoundupSettingsScreen />);
    fireEvent.press(await screen.findByLabelText("Next ₹5"));
    await waitFor(() => expect(api.previewRoundupSetting).toHaveBeenCalledWith(5));

    fireEvent.press(screen.getByLabelText("Next ₹10"));
    expect(await screen.findByLabelText("A ₹127.60 purchase saves ₹2.40")).toBeTruthy();
    await act(async () => finishFive(setting(5, ["2.40", "0.00", "0.00", "1.00"])));

    expect(screen.getByText(/next multiple of ₹10/)).toBeTruthy();
  });

  it("shows the server's reason and stays put when saving is refused", async () => {
    api.updateRoundupSetting.mockRejectedValue({
      response: { data: { detail: "Too many requests." } },
    });
    render(<RoundupSettingsScreen />);
    fireEvent.press(await screen.findByLabelText("Next ₹10"));

    fireEvent.press(screen.getByText("Save rule"));

    expect(await screen.findByText("Too many requests.")).toBeTruthy();
    expect(alert).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it("offers a retry when the rule can't be loaded", async () => {
    api.getRoundupSetting
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(setting(null) as any);
    render(<RoundupSettingsScreen />);

    expect(await screen.findByText("Couldn't load your round-up rule.")).toBeTruthy();
    fireEvent.press(screen.getByText("Try Again"));

    expect(await screen.findByText("Saved")).toBeTruthy();
  });
});
