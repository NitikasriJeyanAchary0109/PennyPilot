import { Alert as NativeAlert, AlertButton, Platform } from "react-native";

/**
 * Drop-in for react-native's `Alert`. On iOS / Android it is the native alert.
 * react-native-web's own `Alert.alert` does nothing, which would silently swallow
 * every error message and make confirmations (sign out, delete) impossible, so
 * on the web this uses the browser's `alert` / `confirm`.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]): void {
    if (Platform.OS !== "web") {
      NativeAlert.alert(title, message, buttons);
      return;
    }

    const text = message ? `${title}\n\n${message}` : title;
    const choices = buttons ?? [];
    const cancel = choices.find((b) => b.style === "cancel");
    const actions = choices.filter((b) => b !== cancel);

    // Only an acknowledgement ("OK" / "Done"): show it, then run its handler.
    if (actions.length <= 1 && !cancel) {
      window.alert(text);
      actions[0]?.onPress?.();
      return;
    }

    // Cancel + one or more actions: offer the actions in order.
    for (const action of actions) {
      const prompt = actions.length > 1 ? `${text}\n\n${action.text}?` : text;
      if (window.confirm(prompt)) {
        action.onPress?.();
        return;
      }
    }
    cancel?.onPress?.();
  },
};

/** Promise form for "are you sure?" prompts. Resolves true if the user confirms. */
export const confirmAction = (
  title: string,
  message: string,
  confirmLabel = "Confirm"
): Promise<boolean> =>
  new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      {
        text: confirmLabel,
        style: "destructive",
        onPress: () => resolve(true),
      },
    ]);
  });
