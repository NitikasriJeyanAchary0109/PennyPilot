import React from "react";
import { View, ViewProps } from "react-native";

export interface CardProps extends ViewProps {
  variant?: "default" | "elevated" | "nudge" | "sage" | "cream" | "forest" | "peach";
  padding?: "none" | "sm" | "md" | "lg";
  className?: string;
  children: React.ReactNode;
}

const STITCH_CARD_SHADOW = {
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.14,
  shadowRadius: 2,
  elevation: 2,
};

export const Card: React.FC<CardProps> = ({
  variant = "default",
  padding = "md",
  className = "",
  children,
  style,
  ...rest
}) => {
  let baseStyles = "rounded-[18px] border-[1.5px] border-primary overflow-hidden ";

  if (variant === "elevated") {
    baseStyles += "bg-surface ";
  } else if (variant === "nudge" || variant === "peach" || variant === "sage") {
    baseStyles += "bg-sage-light ";
  } else if (variant === "cream") {
    baseStyles += "bg-sage-tint ";
  } else if (variant === "forest") {
    baseStyles += "bg-primary ";
  } else {
    baseStyles += "bg-surface ";
  }

  if (padding === "none") {
    baseStyles += "p-0 ";
  } else if (padding === "sm") {
    baseStyles += "p-3 ";
  } else if (padding === "lg") {
    baseStyles += "p-4 ";
  } else {
    baseStyles += "p-3.5 ";
  }

  return (
    <View
      className={`${baseStyles} ${className}`}
      style={[STITCH_CARD_SHADOW, style]}
      {...rest}
    >
      {children}
    </View>
  );
};

export default Card;
