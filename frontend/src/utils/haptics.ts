import * as Haptics from "expo-haptics";

/** Light tap by default. Haptics don't exist on the web, so failures are ignored. */
export const triggerHaptic = (
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
): void => {
  try {
    Haptics.impactAsync(style);
  } catch {
    // Ignore haptics error on web
  }
};
