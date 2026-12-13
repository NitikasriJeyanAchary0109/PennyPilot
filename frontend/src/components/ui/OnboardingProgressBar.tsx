import React from "react";
import { View } from "react-native";

export interface OnboardingProgressBarProps {
  /** Progress from 0 to 100. */
  progress: number;
  className?: string;
}

/**
 * Top horizontal pill progress bar shown ONLY on onboarding flows.
 * Regular student screens omit this bar.
 */
export const OnboardingProgressBar: React.FC<OnboardingProgressBarProps> = ({
  progress,
  className = "",
}) => {
  const clamped = Math.max(0, Math.min(100, isNaN(progress) ? 0 : progress));
  return (
    <View
      className={`w-full h-3 bg-sage-tint rounded-full overflow-hidden border border-primary/20 mb-4 ${className}`}
      accessible={true}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
    >
      <View className="h-full bg-primary rounded-full" style={{ width: `${clamped}%` }} />
    </View>
  );
};

export default OnboardingProgressBar;
