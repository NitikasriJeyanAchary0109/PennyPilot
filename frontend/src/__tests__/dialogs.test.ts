import { Platform } from "react-native";

// react-native-web's Alert.alert is a no-op, so on the web we use window.alert /
// window.confirm. These tests pin that behaviour.
describe("dialogs on the web", () => {
  const originalOS = Platform.OS;
  const win: any = globalThis as any;

  beforeEach(() => {
    (Platform as any).OS = "web";
    win.window = win.window ?? win;
    win.window.alert = jest.fn();
    win.window.confirm = jest.fn();
  });
  afterEach(() => {
    (Platform as any).OS = originalOS;
  });

  const load = () => require("../utils/dialogs") as typeof import("../utils/dialogs");

  it("shows a plain message and then runs the single OK handler", () => {
    const { Alert } = load();
    const onPress = jest.fn();
    Alert.alert("Saved", "All good", [{ text: "OK", onPress }]);
    expect(win.window.alert).toHaveBeenCalledWith("Saved\n\nAll good");
    expect(onPress).toHaveBeenCalled();
  });

  it("runs the action when the user confirms", () => {
    win.window.confirm.mockReturnValue(true);
    const { Alert } = load();
    const logout = jest.fn();
    const cancel = jest.fn();
    Alert.alert("Logout", "Sure?", [
      { text: "Cancel", style: "cancel", onPress: cancel },
      { text: "Log Out", style: "destructive", onPress: logout },
    ]);
    expect(logout).toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });

  it("runs the cancel handler when the user declines", () => {
    win.window.confirm.mockReturnValue(false);
    const { Alert } = load();
    const logout = jest.fn();
    const cancel = jest.fn();
    Alert.alert("Logout", "Sure?", [
      { text: "Cancel", style: "cancel", onPress: cancel },
      { text: "Log Out", onPress: logout },
    ]);
    expect(logout).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalled();
  });

  it("confirmAction resolves true / false", async () => {
    const { confirmAction } = load();
    win.window.confirm.mockReturnValue(true);
    await expect(confirmAction("Delete?", "x", "Delete")).resolves.toBe(true);
    win.window.confirm.mockReturnValue(false);
    await expect(confirmAction("Delete?", "x", "Delete")).resolves.toBe(false);
  });
});
