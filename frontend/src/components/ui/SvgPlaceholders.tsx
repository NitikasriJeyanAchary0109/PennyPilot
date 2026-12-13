import React from "react";
import { Image } from "react-native";
import Svg, { Path, Circle, Rect } from "react-native-svg";

const PENNY_PILOT_LOGO = require("../../../assets/penny_pilot_logo.png");

export const PennyPilotLogoIcon: React.FC<{ size?: number }> = ({
  size = 64,
}) => {
  return (
    <Image
      source={PENNY_PILOT_LOGO}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel="Penny Pilot coin-jar logo"
    />
  );
};

export const SavingsJarIllustration: React.FC<{
  width?: number;
  height?: number;
}> = ({ width = 140, height = 140 }) => {
  const size = Math.min(width, height);
  return (
    <Image
      source={PENNY_PILOT_LOGO}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel="Penny Pilot savings jar"
    />
  );
};

export const PottedPlantIcon: React.FC<{ size?: number }> = ({ size = 38 }) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Path d="M12 24L14 36H26L28 24H12Z" fill="#e6ede8" stroke="#144a32" strokeWidth="1.6" />
      <Rect x="10" y="21" width="20" height="4" rx="2" fill="#d8e3da" stroke="#144a32" strokeWidth="1.6" />
      <Path d="M20 21V11" stroke="#144a32" strokeWidth="1.75" strokeLinecap="round" />
      <Path d="M20 16C14 14 11 8 15 4C19 6 20 11 20 16Z" fill="#d8e3da" stroke="#144a32" strokeWidth="1.5" />
      <Path d="M20 13C25 11 28 5 24 2C20 4 20 9 20 13Z" fill="#43856f" stroke="#144a32" strokeWidth="1.5" />
    </Svg>
  );
};

export default {
  PennyPilotLogoIcon,
  SavingsJarIllustration,
  PottedPlantIcon,
};
