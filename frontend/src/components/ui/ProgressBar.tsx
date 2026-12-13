import React from "react";
import { View, ViewProps } from "react-native";

export interface ProgressBarProps extends ViewProps {
  progress: number;
  height?: number;
  trackColor?: string;
  fillColor?: string;
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  height = 10,
  trackColor = "bg-sage-tint",
  fillColor = "bg-primary",
  className = "",
  style,
  ...rest
}) => {
  const clampedProgress = Math.max(0, Math.min(100, isNaN(progress) ? 0 : progress));

  return (
    <View
      className={`w-full overflow-hidden rounded-full border border-primary/40 ${trackColor} ${className}`}
      style={[{ height }, style]}
      accessible={true}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clampedProgress }}
      {...rest}
    >
      <View
        className={`h-full rounded-full ${fillColor}`}
        style={{ width: `${clampedProgress}%` }}
      />
    </View>
  );
};

export default ProgressBar;
