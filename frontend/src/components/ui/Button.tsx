import React from "react";
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  View,
  TouchableOpacityProps,
} from "react-native";

export interface ButtonProps extends TouchableOpacityProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "nudge" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  className?: string;
}

const STITCH_BTN_SHADOW = {
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.22,
  shadowRadius: 2,
  elevation: 3,
};

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = true,
  className = "",
  style,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}) => {
  const isDisabled = disabled || loading;

  let containerStyles = "flex-row items-center justify-center rounded-[18px] ";
  let textStyles = "font-londrina text-center tracking-wide ";

  if (size === "sm") {
    containerStyles += "min-h-[42px] py-2 px-4 ";
    textStyles += "text-[15px] ";
  } else if (size === "lg") {
    containerStyles += "min-h-[54px] py-3 px-5 ";
    textStyles += "text-[20px] ";
  } else {
    containerStyles += "min-h-[50px] py-2.5 px-5 ";
    textStyles += "text-[18px] ";
  }

  if (fullWidth) {
    containerStyles += "w-full ";
  }

  const useShadow = variant === "primary" || variant === "secondary" || variant === "nudge" || variant === "danger";

  if (variant === "primary") {
    containerStyles += isDisabled
      ? "bg-primary/50 "
      : "bg-primary active:bg-primary-pressed ";
    textStyles += "text-white ";
  } else if (variant === "secondary") {
    containerStyles += isDisabled
      ? "bg-surface border-[1.5px] border-primary/40 opacity-60 "
      : "bg-surface border-[1.5px] border-primary active:bg-sage-tint ";
    textStyles += "text-primary ";
  } else if (variant === "nudge") {
    containerStyles += isDisabled
      ? "bg-sage-light/60 border-[1.5px] border-primary/40 "
      : "bg-sage-light border-[1.5px] border-primary active:opacity-90 ";
    textStyles += "text-primary ";
  } else if (variant === "danger") {
    containerStyles += isDisabled
      ? "bg-danger/50 "
      : "bg-danger active:opacity-90 ";
    textStyles += "text-white ";
  } else {
    containerStyles += isDisabled
      ? "bg-transparent opacity-50 "
      : "bg-transparent active:bg-sage-tint ";
    textStyles += "text-primary ";
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      className={`${containerStyles} ${className}`}
      style={[useShadow && !isDisabled ? STITCH_BTN_SHADOW : null, style]}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      accessibilityLabel={accessibilityLabel || title}
      accessibilityHint={accessibilityHint}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === "primary" || variant === "danger" ? "#ffffff" : "#144a32"}
        />
      ) : (
        <View className="flex-row items-center justify-center">
          {leftIcon && <View className="mr-2">{leftIcon}</View>}
          <Text className={textStyles} numberOfLines={1}>
            {title}
          </Text>
          {rightIcon && <View className="ml-2">{rightIcon}</View>}
        </View>
      )}
    </TouchableOpacity>
  );
};

export default Button;
