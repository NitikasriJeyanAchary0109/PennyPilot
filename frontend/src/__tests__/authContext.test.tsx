import React from "react";
import { Text } from "react-native";
import { render, screen, waitFor, act } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("axios", () => ({ __esModule: true, default: { post: jest.fn() } }));

// In-memory token store (its own behaviour is covered in tokenStorage.test.ts).
const mockTokens: { access: string | null; refresh: string | null } = { access: null, refresh: null };
jest.mock("../services/tokenStorage", () => ({
  tokenStorage: {
    get: jest.fn(async () => mockTokens.access),
    getRefresh: jest.fn(async () => mockTokens.refresh),
    setTokens: jest.fn(async (access: string, refresh?: string) => {
      mockTokens.access = access;
      if (refresh) mockTokens.refresh = refresh;
    }),
    setRefresh: jest.fn(async (refresh: string) => {
      mockTokens.refresh = refresh;
    }),
    clear: jest.fn(async () => {
      mockTokens.access = null;
      mockTokens.refresh = null;
    }),
  },
}));

let mockUnauthorized: (() => void) | null = null;
jest.mock("../services/api", () => ({
  getErrorMessage: (e: any, fallback: string) => e?.response?.data?.detail ?? fallback,
  refreshSession: jest.fn(),
  setUnauthorizedHandler: (handler: (() => void) | null) => {
    mockUnauthorized = handler;
  },
  apiService: {
    getCurrentUser: jest.fn(),
    completeOnboarding: jest.fn(),
    logout: jest.fn(),
  },
}));

import axios from "axios";
import { apiService, refreshSession } from "../services/api";
import { AuthProvider } from "../context/AuthContext";
import { useAuth } from "../hooks/useAuth";

const api = apiService as jest.Mocked<typeof apiService>;
const post = axios.post as jest.Mock;
const refresh = refreshSession as jest.Mock;

// Renders the auth state and hands the test the context's actions.
let auth: ReturnType<typeof useAuth>;
const Probe = () => {
  auth = useAuth();
  return (
    <Text testID="state">
      {auth.isLoading
        ? "loading"
        : `${auth.userToken ? "signed-in" : "signed-out"}|onboarded=${auth.hasCompletedOnboarding}`}
    </Text>
  );
};

const mount = async () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
  await waitFor(() => expect(screen.getByTestId("state").props.children).not.toBe("loading"));
};
const state = () => screen.getByTestId("state").props.children;

beforeEach(async () => {
  jest.clearAllMocks();
  mockTokens.access = null;
  mockTokens.refresh = null;
  mockUnauthorized = null;
  await AsyncStorage.clear();
});

describe("AuthProvider start-up", () => {
  it("starts signed out when no token is stored", async () => {
    await mount();
    expect(state()).toBe("signed-out|onboarded=false");
    expect(api.getCurrentUser).not.toHaveBeenCalled();
  });

  it("restores a stored session and takes the onboarding state from the server", async () => {
    mockTokens.access = "stored-access";
    await AsyncStorage.setItem("hasCompletedOnboarding", "false");
    api.getCurrentUser.mockResolvedValue({ has_completed_onboarding: true } as any);

    await mount();

    await waitFor(() => expect(state()).toBe("signed-in|onboarded=true"));
    expect(await AsyncStorage.getItem("hasCompletedOnboarding")).toBe("true");
  });

  it("keeps the stored session when the server can't be reached at start-up", async () => {
    mockTokens.access = "stored-access";
    await AsyncStorage.setItem("hasCompletedOnboarding", "true");
    api.getCurrentUser.mockRejectedValue({ message: "Network Error" });

    await mount();

    expect(state()).toBe("signed-in|onboarded=true");
  });
});

describe("AuthProvider actions", () => {
  it("signs in and stores both tokens", async () => {
    post.mockResolvedValue({
      data: { access_token: "a1", refresh_token: "r1", has_completed_onboarding: false },
    });
    await mount();

    await act(() => auth.login("asha@college.edu", "longenough1"));

    expect(post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/login\/json$/), {
      email: "asha@college.edu",
      password: "longenough1",
    });
    expect(mockTokens).toEqual({ access: "a1", refresh: "r1" });
    expect(state()).toBe("signed-in|onboarded=false");
  });

  it("passes on the server's reason when sign-in is refused", async () => {
    post.mockRejectedValue({ response: { data: { detail: "Incorrect email or password" } } });
    await mount();

    await expect(auth.login("asha@college.edu", "nope")).rejects.toThrow(
      "Incorrect email or password"
    );
    expect(mockTokens.access).toBeNull();
  });

  it("registers new accounts as students", async () => {
    post.mockResolvedValue({ data: {} });
    await mount();

    await act(() => auth.register("Asha Rao", "asha@college.edu", "longenough1", "admin"));

    expect(post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/register$/), {
      full_name: "Asha Rao",
      email: "asha@college.edu",
      password: "longenough1",
      role: "student",
    });
  });

  it("completes Google sign-in by redeeming the single-use refresh token", async () => {
    refresh.mockResolvedValue("google-access");
    api.getCurrentUser.mockResolvedValue({ has_completed_onboarding: true } as any);
    await mount();

    await act(() => auth.loginWithRefreshToken("rt-123"));

    expect(refresh).toHaveBeenCalled();
    expect(state()).toBe("signed-in|onboarded=true");
  });

  it("clears the token and reports failure when the Google token can't be redeemed", async () => {
    refresh.mockResolvedValue(null);
    await mount();

    await expect(auth.loginWithRefreshToken("expired")).rejects.toThrow(
      "Google sign-in could not be completed."
    );
    expect(mockTokens).toEqual({ access: null, refresh: null });
  });

  it("signs out locally even when the server can't be told", async () => {
    mockTokens.access = "a1";
    mockTokens.refresh = "r1";
    api.getCurrentUser.mockResolvedValue({ has_completed_onboarding: true } as any);
    api.logout.mockRejectedValue(new Error("offline"));
    await mount();

    await act(() => auth.logout());

    expect(api.logout).toHaveBeenCalled();
    expect(mockTokens).toEqual({ access: null, refresh: null });
    expect(state()).toBe("signed-out|onboarded=false");
  });

  it("a 401 anywhere in the app signs the UI out", async () => {
    mockTokens.access = "a1";
    api.getCurrentUser.mockResolvedValue({ has_completed_onboarding: true } as any);
    await mount();
    expect(state()).toBe("signed-in|onboarded=true");

    act(() => mockUnauthorized?.());

    expect(state()).toBe("signed-out|onboarded=false");
  });

  it("does not mark onboarding done locally when the server refuses", async () => {
    mockTokens.access = "a1";
    api.getCurrentUser.mockResolvedValue({ has_completed_onboarding: false } as any);
    api.completeOnboarding.mockRejectedValue(new Error("500"));
    await mount();

    await expect(auth.completeOnboarding()).rejects.toThrow("500");
    expect(state()).toBe("signed-in|onboarded=false");
    expect(await AsyncStorage.getItem("hasCompletedOnboarding")).toBe("false");
  });
});
