import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { PennyPilotLogoIcon } from "./SvgPlaceholders";
import { BellDuotone, BackArrowDuotone } from "./StitchIcons";

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  showLogo?: boolean;
  logoSize?: number;
  showNotification?: boolean;
  hasUnreadNotifications?: boolean;
  onNotificationPress?: () => void;
  onBack?: () => void;
  backLabel?: string;
  rightAction?: React.ReactNode;
  className?: string;
}

export const Header: React.FC<HeaderProps> = ({
  title = "Penny Pilot",
  subtitle,
  showLogo = true,
  logoSize = 68,
  showNotification = true,
  hasUnreadNotifications = false,
  onNotificationPress,
  onBack,
  backLabel = "Back",
  rightAction,
  className = "",
}) => {
  return (
    <View
      className={`w-full flex-row items-center justify-between py-2 bg-transparent ${className}`}
    >
      <View className="flex-1 pr-2 min-w-0">
        {onBack && (
          <TouchableOpacity
            onPress={onBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="flex-row items-center mb-0.5 self-start"
            accessibilityRole="button"
            accessibilityLabel={backLabel}
          >
            <BackArrowDuotone size={15} strokeColor="#355f4d" />
            <Text className="text-xs font-londrina-light text-text-secondary ml-1">
              {backLabel}
            </Text>
          </TouchableOpacity>
        )}

        <Text
          className="text-[28px] leading-[32px] font-londrina text-primary tracking-wide"
          numberOfLines={2}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text
            className="text-[14px] leading-[18px] font-londrina-light text-text-muted mt-0.5"
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View className="flex-row items-center shrink-0">
        {rightAction ? <View className="mr-1.5">{rightAction}</View> : null}

        {!rightAction && showNotification && (
          <TouchableOpacity
            onPress={onNotificationPress}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="w-10 h-10 rounded-full bg-surface border-[1.5px] border-primary items-center justify-center relative mr-1.5"
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <BellDuotone size={20} strokeColor="#144a32" />
            {hasUnreadNotifications && (
              <View className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-sage border border-white" />
            )}
          </TouchableOpacity>
        )}

        {showLogo && <PennyPilotLogoIcon size={logoSize} />}
      </View>
    </View>
  );
};

export default Header;
