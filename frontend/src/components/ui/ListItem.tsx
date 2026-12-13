import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { ChevronRight } from "lucide-react-native";
import {
  FoodDuotone,
  EducationDuotone,
  TransportDuotone,
  ShoppingBagDuotone,
  CoinJarDuotone,
} from "./StitchIcons";

export interface ListItemProps {
  title: string;
  subtitle?: string;
  amount?: string | number;
  isDebit?: boolean;
  category?: string;
  icon?: React.ReactNode;
  onPress?: () => void;
  showDivider?: boolean;
  rightAccessory?: React.ReactNode;
  className?: string;
}

export const ListItem: React.FC<ListItemProps> = ({
  title,
  subtitle,
  amount,
  isDebit = true,
  category,
  icon,
  onPress,
  showDivider = true,
  rightAccessory,
  className = "",
}) => {
  const normCategory = (category || "").toLowerCase();

  let iconNode = icon;
  let badgeBg = "bg-sage-tint";

  if (!iconNode) {
    if (
      normCategory.includes("food") ||
      normCategory.includes("dining") ||
      normCategory.includes("coffee") ||
      normCategory.includes("cafe")
    ) {
      badgeBg = "bg-sage-light";
      iconNode = <FoodDuotone size={18} strokeColor="#144a32" />;
    } else if (normCategory.includes("book") || normCategory.includes("edu")) {
      badgeBg = "bg-sage-tint";
      iconNode = <EducationDuotone size={18} strokeColor="#144a32" />;
    } else if (
      normCategory.includes("transport") ||
      normCategory.includes("bus") ||
      normCategory.includes("entertain") ||
      normCategory.includes("movie")
    ) {
      badgeBg = "bg-sage-light";
      iconNode = <TransportDuotone size={18} strokeColor="#144a32" />;
    } else if (normCategory.includes("shop") || normCategory.includes("grocer")) {
      badgeBg = "bg-sage-tint";
      iconNode = <ShoppingBagDuotone size={18} strokeColor="#144a32" />;
    } else {
      badgeBg = "bg-sage-tint";
      iconNode = <CoinJarDuotone size={18} strokeColor="#144a32" />;
    }
  }

  let amountStr: string | null = null;
  if (amount !== undefined && amount !== null) {
    if (typeof amount === "number") {
      const formatted = new Intl.NumberFormat("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Math.abs(amount));
      amountStr = `${isDebit ? "-" : "+"}₹${formatted}`;
    } else {
      amountStr = String(amount);
    }
  }

  const Content = (
    <View
      className={`flex-row items-center py-2.5 ${
        showDivider ? "border-b border-border-light" : ""
      } ${className}`}
    >
      <View
        className={`w-10 h-10 rounded-full border border-primary items-center justify-center mr-3 ${badgeBg}`}
      >
        {iconNode}
      </View>

      <View className="flex-1 justify-center mr-2 min-w-0">
        <Text
          className="text-[16px] font-londrina text-primary tracking-wide"
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle && (
          <Text
            className="text-xs font-londrina-light text-text-muted mt-0.5"
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        )}
      </View>

      {rightAccessory ? (
        rightAccessory
      ) : amountStr ? (
        <Text
          className={`text-[16px] font-londrina tracking-wide ${
            isDebit ? "text-primary" : "text-success"
          }`}
        >
          {amountStr}
        </Text>
      ) : onPress ? (
        <ChevronRight size={18} color="#355f4d" />
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${subtitle || ""}, ${amountStr || ""}`}
      >
        {Content}
      </TouchableOpacity>
    );
  }

  return Content;
};

export default ListItem;
