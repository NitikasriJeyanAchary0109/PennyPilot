import React from "react";
import { View, Text, ViewProps } from "react-native";
import { AlertCircle, RefreshCw } from "lucide-react-native";
import { Button } from "./Button";

export interface ErrorStateProps extends ViewProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = "Something went wrong",
  message,
  onRetry,
  className = "",
  style,
  ...rest
}) => {
  return (
    <View
      className={`items-center justify-center py-5 px-4 bg-sage-light border-[1.5px] border-primary rounded-[18px] my-3 ${className}`}
      style={style}
      accessibilityRole="alert"
      {...rest}
    >
      <View className="w-10 h-10 rounded-full bg-surface border border-primary items-center justify-center mb-2">
        <AlertCircle size={20} color="#144a32" />
      </View>
      <Text className="text-lg font-londrina text-primary text-center mb-1">
        {title}
      </Text>
      <Text className="text-sm font-londrina-light text-text-secondary text-center max-w-[280px] mb-3">
        {message}
      </Text>
      {onRetry && (
        <Button
          title="Try Again"
          onPress={onRetry}
          variant="primary"
          size="sm"
          fullWidth={false}
          leftIcon={<RefreshCw size={14} color="#ffffff" />}
        />
      )}
    </View>
  );
};

export default ErrorState;
