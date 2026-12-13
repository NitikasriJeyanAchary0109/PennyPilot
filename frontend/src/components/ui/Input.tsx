import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  TextInputProps,
  Platform,
} from "react-native";
import { AlertCircle } from "lucide-react-native";
import { EyeDuotone } from "./StitchIcons";

const WEB_NO_OUTLINE = { outlineStyle: "none" } as any;

const STITCH_INPUT_SHADOW = {
  shadowColor: "#000000",
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.14,
  shadowRadius: 2,
  elevation: 2,
};

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  helperText?: string;
  leftIcon?: React.ReactNode;
  isPassword?: boolean;
  required?: boolean;
  containerClassName?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  leftIcon,
  isPassword = false,
  required = false,
  containerClassName = "",
  secureTextEntry,
  placeholderTextColor = "#6b726c",
  className = "",
  style,
  onFocus,
  onBlur,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const passwordField = isPassword || !!secureTextEntry;
  const isSecure = passwordField && !showPassword;

  return (
    <View className={`w-full mb-3 ${containerClassName}`}>
      {label && (
        <View className="flex-row items-center mb-1 ml-0.5">
          <Text className="text-[15px] font-londrina-light text-text-secondary tracking-wide">
            {label}
          </Text>
          {required && <Text className="text-danger ml-0.5 text-xs">*</Text>}
        </View>
      )}

      <View
        className={`flex-row items-center w-full min-h-[46px] px-3.5 rounded-[18px] border-[1.5px] overflow-hidden transition-colors ${
          error
            ? "border-danger bg-danger-light/30"
            : isFocused
            ? "border-primary bg-sage-tint"
            : "border-primary bg-surface"
        }`}
        style={STITCH_INPUT_SHADOW}
      >
        {leftIcon && <View className="mr-2.5">{leftIcon}</View>}

        <TextInput
          className={`flex-1 min-w-0 py-2.5 text-[16px] text-primary font-londrina ${className}`}
          placeholderTextColor={placeholderTextColor}
          secureTextEntry={isSecure}
          onFocus={(e) => {
            setIsFocused(true);
            if (onFocus) onFocus(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            if (onBlur) onBlur(e);
          }}
          style={[Platform.OS === "web" ? WEB_NO_OUTLINE : null, style]}
          accessibilityLabel={accessibilityLabel || label}
          accessibilityHint={accessibilityHint}
          aria-invalid={!!error}
          {...rest}
        />

        {passwordField && (
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            className="p-1.5 ml-1 justify-center items-center"
            accessibilityRole="button"
            accessibilityLabel={showPassword ? "Hide password" : "Show password"}
          >
            <EyeDuotone size={18} visible={showPassword} strokeColor="#144a32" />
          </TouchableOpacity>
        )}
      </View>

      {error ? (
        <View className="flex-row items-center mt-1.5 ml-1">
          <AlertCircle size={13} color="#ba1a1a" />
          <Text
            className="text-xs text-danger font-londrina ml-1"
            accessibilityRole="alert"
          >
            {error}
          </Text>
        </View>
      ) : helperText ? (
        <Text className="text-xs text-text-muted font-londrina-light mt-1 ml-1">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
};

export default Input;
