import React from "react";
import { TouchableOpacity, Text, View } from "react-native";
import { Sparkles } from "lucide-react-native";
import { FoodDuotone, EducationDuotone, TransportDuotone } from "./StitchIcons";

export interface ChipProps {
  label: string;
  category?: string;
  variant?: "default" | "success" | "warning" | "danger" | "sage";
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  className?: string;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  category,
  variant,
  selected = false,
  onPress,
  icon,
  className = "",
}) => {
  const normCategory = (category || label).toLowerCase();

  let bgClass = "bg-surface border-primary";
  let textClass = "text-primary";
  let defaultIcon: React.ReactNode = <Sparkles size={13} color={selected ? "#ffffff" : "#144a32"} />;

  if (variant === "success") {
    bgClass = "bg-sage-light border-primary";
    textClass = "text-primary";
  } else if (variant === "warning") {
    bgClass = "bg-sage-tint border-primary";
    textClass = "text-text-secondary";
  } else if (variant === "danger") {
    bgClass = "bg-danger-light border-danger";
    textClass = "text-danger";
  } else if (variant === "sage") {
    bgClass = "bg-sage-tint border-primary";
    textClass = "text-primary";
  } else if (
    normCategory.includes("food") ||
    normCategory.includes("dining") ||
    normCategory.includes("coffee") ||
    normCategory.includes("cafe")
  ) {
    bgClass = "bg-sage-tint border-primary";
    textClass = "text-primary";
    defaultIcon = <FoodDuotone size={14} strokeColor={selected ? "#ffffff" : "#144a32"} />;
  } else if (
    normCategory.includes("edu") ||
    normCategory.includes("book") ||
    normCategory.includes("textbook")
  ) {
    bgClass = "bg-sage-light border-primary";
    textClass = "text-primary";
    defaultIcon = <EducationDuotone size={14} strokeColor={selected ? "#ffffff" : "#144a32"} />;
  } else if (
    normCategory.includes("transport") ||
    normCategory.includes("bus") ||
    normCategory.includes("transit") ||
    normCategory.includes("entertain") ||
    normCategory.includes("music") ||
    normCategory.includes("movie")
  ) {
    bgClass = "bg-sage-tint border-primary";
    textClass = "text-text-secondary";
    defaultIcon = <TransportDuotone size={14} strokeColor={selected ? "#ffffff" : "#144a32"} />;
  }

  const renderIcon = icon !== undefined ? icon : variant ? null : defaultIcon;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.78 : 1}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      className={`flex-row items-center px-3 py-1.5 rounded-full border-[1.5px] ${
        selected ? "border-primary bg-primary" : bgClass
      } ${className}`}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityState={onPress ? { selected } : undefined}
      accessibilityLabel={`Status: ${label}`}
    >
      {renderIcon && <View className="mr-1.5">{renderIcon}</View>}
      <Text
        className={`text-xs font-londrina tracking-wide ${
          selected ? "text-white" : textClass
        }`}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

export default Chip;
