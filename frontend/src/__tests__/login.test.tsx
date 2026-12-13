import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";

jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
  dismissBrowser: jest.fn(),
  openAuthSessionAsync: jest.fn(),
}));

// The app link that opened the app (Google sign-in hands control back this way).
let mockInitialUrl: string | null = null;
jest.mock("expo-linking", () => ({
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  getInitialURL: jest.fn(() => Promise.resolve(mockInitialUrl)),
  createURL: jest.fn(() => "pennypilot://oauth"),
  parse: (url: string) => ({
    queryParams: Object.fromEntries(new URL(url.replace("pennypilot://", "https://x/")).searchParams),
  }),
}));

const mockLogin = jest.fn();
const mockLoginWithRefreshToken = jest.fn();
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ login: mockLogin, loginWithRefreshToken: mockLoginWithRefreshToken }),
}));

jest.mock("../utils/dialogs", () => ({
  Alert: { alert: jest.fn() },
  confirmAction: jest.fn(),
}));

import * as WebBrowser from "expo-web-browser";
import LoginScreen from "../screens/auth/LoginScreen";

const navigation = { navigate: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  mockInitialUrl = null;
});

const fill = (email: string, password: string) => {
  fireEvent.changeText(screen.getByLabelText("Email address"), email);
  fireEvent.changeText(screen.getByLabelText("Password"), password);
};

describe("LoginScreen", () => {
  it("signs in with a normalised email", async () => {
    mockLogin.mockResolvedValue(undefined);
    render(<LoginScreen navigation={navigation} />);

    fill("  Asha@College.EDU ", "longenough1");
    fireEvent.press(screen.getByText("Sign in →"));

    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith("asha@college.edu", "longenough1"));
  });

  it("pressing Enter in the password field signs in too", async () => {
    mockLogin.mockResolvedValue(undefined);
    render(<LoginScreen navigation={navigation} />);

    fill("asha@college.edu", "longenough1");
    fireEvent(screen.getByLabelText("Password"), "submitEditing");

    await waitFor(() => expect(mockLogin).toHaveBeenCalledTimes(1));
  });

  it("asks for both fields before calling the server", () => {
    render(<LoginScreen navigation={navigation} />);

    fill("asha@college.edu", "");
    fireEvent.press(screen.getByText("Sign in →"));

    expect(screen.getByText("Please enter both email and password.")).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it("shows the server's reason when sign-in fails, and clears it on typing", async () => {
    mockLogin.mockRejectedValue(new Error("Incorrect email or password"));
    render(<LoginScreen navigation={navigation} />);

    fill("asha@college.edu", "wrong-password");
    fireEvent.press(screen.getByText("Sign in →"));
    expect(await screen.findByText("Incorrect email or password")).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText("Password"), "another-try");
    expect(screen.queryByText("Incorrect email or password")).toBeNull();
  });

  it("keeps the password hidden", () => {
    render(<LoginScreen navigation={navigation} />);
    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);
  });

  it("finishes Google sign-in from the app link's single-use refresh token", async () => {
    mockInitialUrl = "pennypilot://oauth?refresh_token=rt-123&role=student";
    mockLoginWithRefreshToken.mockResolvedValue(undefined);
    render(<LoginScreen navigation={navigation} />);

    await waitFor(() => expect(mockLoginWithRefreshToken).toHaveBeenCalledWith("rt-123"));
    expect(WebBrowser.dismissBrowser).toHaveBeenCalled();
  });

  it("ignores app links that carry no token", async () => {
    mockInitialUrl = "pennypilot://oauth?role=student";
    render(<LoginScreen navigation={navigation} />);

    await screen.findByText("Sign in →");
    expect(mockLoginWithRefreshToken).not.toHaveBeenCalled();
  });

  it("tells the student when the Google hand-off fails", async () => {
    mockInitialUrl = "pennypilot://oauth?refresh_token=expired";
    mockLoginWithRefreshToken.mockRejectedValue(new Error("Google sign-in could not be completed."));
    render(<LoginScreen navigation={navigation} />);

    expect(await screen.findByText("Google sign-in could not be completed.")).toBeTruthy();
  });

  it("links to registration and password reset", () => {
    render(<LoginScreen navigation={navigation} />);

    fireEvent.press(screen.getByLabelText("Register now"));
    fireEvent.press(screen.getByLabelText("Forgot your password?"));

    expect(navigation.navigate).toHaveBeenCalledWith("Register");
    expect(navigation.navigate).toHaveBeenCalledWith("ForgotPassword");
  });
});
