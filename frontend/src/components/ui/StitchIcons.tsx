import React, { useId } from "react";
import Svg, { Path, Circle, Rect, Line, Ellipse, Defs, LinearGradient, Stop } from "react-native-svg";

interface IconProps {
  size?: number;
  strokeColor?: string;
}

/** Exact Stitch Home nav bar icons (28x28, 1.25px rounded stroke + #D8E4D1 & #D5AD64 duotone fills) */
export const NavHomeIcon: React.FC<IconProps> = ({ size = 28, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 3L19 9.22V20H12V3Z" fill="#D8E4D1" />
    <Path d="M15.5 6.1V4H17.5V7.9" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M5 9.22V20H19V9.22" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M3 11L12 3L21 11" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Rect x="9.5" y="13.5" width="5" height="6.5" fill="#D5AD64" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const NavGoalsIcon: React.FC<IconProps> = ({ size = 28, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="11" cy="13" r="9" fill="#D8E4D1" />
    <Circle cx="11" cy="13" r="6" fill="#D8E4D1" />
    <Path d="M 19.46 9.92 A 9 9 0 1 1 14.08 4.54" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M 16.8 11.45 A 6 6 0 1 1 12.55 7.2" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Circle cx="11" cy="13" r="2.5" fill="#D5AD64" stroke={strokeColor} strokeWidth="1.25" />
    <Path d="M 20 4 L 11 13" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M 16 5 L 18.5 2.5 L 18.5 5.5 L 16 8 Z" fill="#D5AD64" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M 19 8 L 21.5 5.5 L 18.5 5.5 L 16 8 Z" fill="#D5AD64" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const NavInsightsIcon: React.FC<IconProps> = ({ size = 28, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M5.5 16.5L10 12L13.5 15L19.5 8V19.5H5.5V16.5Z" fill="#D8E4D1" />
    <Path d="M5.5 16.5L10 12L13.5 15L19.5 8V10.5L13.5 17.5L10 14.5L5.5 19V16.5Z" fill="#D5AD64" />
    <Path d="M3 3.5V19.5H21" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M5.5 16.5L10 12L13.5 15L19.5 8" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M15.5 8H19.5V12" stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const NavChatIcon: React.FC<IconProps> = ({ size = 28, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="6.5" y="6.5" width="11.5" height="8" rx="1.5" fill="#D8E4D1" />
    <Path
      d="M20 14.5C20 15.9 18.9 17 17.5 17H8L4 20.5V6.5C4 5.1 5.1 4 6.5 4H17.5C18.9 4 20 5.1 20 6.5V14.5Z"
      stroke={strokeColor}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const NavProfileIcon: React.FC<IconProps> = ({ size = 28, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5 20C5 16.1 8.1 13 12 13C15.9 13 19 16.1 19 20H5Z"
      fill="#D8E4D1"
      stroke={strokeColor}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle
      cx="12"
      cy="7.5"
      r="3.5"
      fill="#D8E4D1"
      stroke={strokeColor}
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const BackArrowDuotone: React.FC<IconProps> = ({ size = 18, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M19 12H5" stroke={strokeColor} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M12 19L5 12L12 5" stroke={strokeColor} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const BellDuotone: React.FC<IconProps> = ({ size = 22, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M10.5 4.2a1.5 1.5 0 0 1 3 0" fill="#D5AD64" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
    <Path d="M10 18.5a2 2 0 0 0 4 0" fill="#D5AD64" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
    <Path
      d="M18 10a6 6 0 0 0-12 0c0 4.5-2 6.5-2 6.5h16s-2-2-2-6.5Z"
      fill="#D8E4D1"
      stroke={strokeColor}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const EyeDuotone: React.FC<{ size?: number; visible?: boolean; strokeColor?: string }> = ({
  size = 18,
  visible = false,
  strokeColor = "#144a32",
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"
      fill="#D8E4D1"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="12" r="3" fill="#D5AD64" stroke={strokeColor} strokeWidth="1.6" />
    {!visible && (
      <Line x1="4" y1="4" x2="20" y2="20" stroke={strokeColor} strokeWidth="1.75" strokeLinecap="round" />
    )}
  </Svg>
);

export const CoinJarDuotone: React.FC<IconProps> = ({ size = 32, strokeColor = "#144a32" }) => {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const glassId = `jarGlass_${uid}`;
  const neckId = `jarNeck_${uid}`;
  const coinId = `coinFace_${uid}`;
  const coinRimId = `coinRim_${uid}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Defs>
        <LinearGradient id={glassId} x1="0.15" y1="0.05" x2="0.88" y2="0.95">
          <Stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <Stop offset="42%" stopColor="#e6ede8" stopOpacity="0.68" />
          <Stop offset="100%" stopColor="#bfd3c5" stopOpacity="0.86" />
        </LinearGradient>
        <LinearGradient id={neckId} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <Stop offset="55%" stopColor="#e6ede8" stopOpacity="0.85" />
          <Stop offset="100%" stopColor="#b8cec0" stopOpacity="0.9" />
        </LinearGradient>
        <LinearGradient id={coinId} x1="0.2" y1="0.1" x2="0.85" y2="0.9">
          <Stop offset="0%" stopColor="#fce49e" />
          <Stop offset="55%" stopColor="#e3b864" />
          <Stop offset="100%" stopColor="#c49137" />
        </LinearGradient>
        <LinearGradient id={coinRimId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#dfae52" />
          <Stop offset="100%" stopColor="#8d6219" />
        </LinearGradient>
      </Defs>

      {/* Soft grounded base shadow */}
      <Ellipse cx="32" cy="56.5" rx="16.5" ry="3" fill={strokeColor} fillOpacity="0.16" />

      {/* 3D Glass jar body */}
      <Path
        d="M21 15.5V18C21 20.5 14 23 14 30V47.5C14 52.5 18.5 55 32 55C45.5 55 50 52.5 50 47.5V30C50 23 43 20.5 43 18V15.5Z"
        fill={`url(#${glassId})`}
      />

      {/* Base glass thickness curve inside bottom of jar */}
      <Path
        d="M15.5 47.5C17 51.8 22.5 53.5 32 53.5C41.5 53.5 47 51.8 48.5 47.5C45.5 50.2 39.5 51.2 32 51.2C24.5 51.2 18.5 50.2 15.5 47.5Z"
        fill="#a8c2b1"
        fillOpacity="0.55"
      />

      {/* Back stacked rimmed coins inside jar */}
      {/* Right stack */}
      <Ellipse cx="40.5" cy="48.5" rx="6.2" ry="2.2" fill={`url(#${coinRimId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Ellipse cx="40.5" cy="46.2" rx="6.2" ry="2.2" fill={`url(#${coinRimId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Ellipse cx="40.5" cy="44" rx="6.2" ry="2.2" fill={`url(#${coinId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Ellipse cx="40.5" cy="44" rx="4.4" ry="1.4" stroke="#96691d" strokeWidth="0.7" />

      {/* Left stack */}
      <Ellipse cx="23" cy="48.5" rx="6.4" ry="2.2" fill={`url(#${coinRimId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Ellipse cx="23" cy="46.1" rx="6.4" ry="2.2" fill={`url(#${coinRimId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Ellipse cx="23" cy="43.8" rx="6.4" ry="2.2" fill={`url(#${coinId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Ellipse cx="23" cy="43.8" rx="4.5" ry="1.4" stroke="#96691d" strokeWidth="0.7" />

      {/* Upper tilted rimmed coin (right) */}
      <Circle cx="39.8" cy="36.2" r="5.5" fill={`url(#${coinRimId})`} stroke="#7a5314" strokeWidth="1" />
      <Circle cx="39.2" cy="35.6" r="5" fill={`url(#${coinId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Circle cx="39.2" cy="35.6" r="3.4" stroke="#96691d" strokeWidth="0.85" />
      <Circle cx="39.2" cy="35.6" r="2.7" stroke="#fff6d4" strokeOpacity="0.6" strokeWidth="0.6" />

      {/* Upper tilted rimmed coin (left) */}
      <Circle cx="24" cy="37.2" r="5.1" fill={`url(#${coinRimId})`} stroke="#7a5314" strokeWidth="1" />
      <Circle cx="23.5" cy="36.7" r="4.6" fill={`url(#${coinId})`} stroke="#7a5314" strokeWidth="0.9" />
      <Circle cx="23.5" cy="36.7" r="3.1" stroke="#96691d" strokeWidth="0.85" />

      {/* Front Hero Coin with raised bevel rim & subtle ₹ motif */}
      <Circle cx="32.4" cy="43.6" r="8" fill={`url(#${coinRimId})`} stroke="#7a5314" strokeWidth="1.1" />
      <Circle cx="31.8" cy="43" r="7.5" fill={`url(#${coinId})`} stroke="#7a5314" strokeWidth="1.05" />
      <Circle cx="31.8" cy="43" r="5.4" stroke="#96691d" strokeWidth="1.1" />
      <Circle cx="31.8" cy="43" r="4.6" stroke="#fff7d6" strokeOpacity="0.65" strokeWidth="0.7" />
      {/* Tiny crisp ₹ mark */}
      <Path
        d="M29.6 40.3H34M29.6 42.1H34M30.4 40.3C32.4 40.3 32.8 43.7 30.2 43.7L33.4 46.2"
        stroke="#7a5314"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Front glossy 3D glass reflections over coins */}
      <Path
        d="M17.8 29.5C17.2 34.5 17.2 42 17.8 46.5"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeOpacity="0.86"
      />
      <Path
        d="M20.2 24.5C19.2 25.5 18.6 26.8 18.3 28"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.82"
      />
      <Path
        d="M46.3 31.5C46.7 35.8 46.7 41.2 46.3 45"
        stroke="#ffffff"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.52"
      />

      {/* Jar body outer stroke */}
      <Path
        d="M21 15.5V18C21 20.5 14 23 14 30V47.5C14 52.5 18.5 55 32 55C45.5 55 50 52.5 50 47.5V30C50 23 43 20.5 43 18V15.5"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 3D Open Glass Mouth & Rolled Lip */}
      <Ellipse cx="32" cy="11.2" rx="11.5" ry="2.8" fill="#c5d7cb" stroke={strokeColor} strokeWidth="1.6" />
      <Rect
        x="19"
        y="11"
        width="26"
        height="5"
        rx="2.5"
        fill={`url(#${neckId})`}
        stroke={strokeColor}
        strokeWidth="1.9"
      />
      {/* Specular shine across jar lip */}
      <Path d="M21.5 12.6H31" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.9" />
    </Svg>
  );
};

export const SproutDuotone: React.FC<IconProps> = ({ size = 24, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M7 20h10" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
    <Path d="M12 20v-8" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
    <Path d="M12 12c0-4.4 3.6-8 8-8-4.4 0-8 3.6-8 8Z" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" strokeLinejoin="round" />
    <Path d="M12 14c0-3.3-2.7-6-6-6 3.3 0 6 2.7 6 6Z" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" strokeLinejoin="round" />
  </Svg>
);

export const ShoppingBagDuotone: React.FC<IconProps> = ({ size = 22, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M6 6L3 10v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V10l-3-4H6Z" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" strokeLinejoin="round" />
    <Path d="M3 10h18" stroke={strokeColor} strokeWidth="1.6" />
    <Path d="M16 14a4 4 0 0 1-8 0" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

export const PieChartDuotone: React.FC<IconProps> = ({ size = 20, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" />
    <Path d="M12 3v9l7.8 4.5" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const ReceiptDuotone: React.FC<IconProps> = ({ size = 20, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3Z" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" strokeLinejoin="round" />
    <Path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

export const ClockDuotone: React.FC<IconProps> = ({ size = 20, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" />
    <Path d="M12 7v5l3 2" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const KeyDuotone: React.FC<IconProps> = ({ size = 20, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="7.5" cy="14.5" r="4.5" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" />
    <Path d="M11 11.5L20 4M17 6.5L19.5 9M14.5 8.5L17 11" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const DeviceDuotone: React.FC<IconProps> = ({ size = 20, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="7" y="3" width="10" height="18" rx="2.5" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" />
    <Line x1="11" y1="17.5" x2="13" y2="17.5" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

export const DownloadDuotone: React.FC<IconProps> = ({ size = 20, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 4v11M8 11l4 4 4-4" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

export const GoogleGDuotone: React.FC<IconProps> = ({ size = 18, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21.8055 10.0415H21V10H12V14H17.6515C16.827 16.3285 14.6115 18 12 18C8.6865 18 6 15.3135 6 12C6 8.6865 8.6865 6 12 6C13.5295 6 14.921 6.577 15.9805 7.5195L18.809 4.691C17.023 3.0265 14.634 2 12 2C6.4775 2 2 6.4775 2 12C2 17.5225 6.4775 22 12 22C17.5225 22 22 17.5225 22 12C22 11.3295 21.931 10.675 21.8055 10.0415Z"
      fill="#D8E4D1"
      stroke={strokeColor}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const FoodDuotone: React.FC<IconProps> = ({ size = 16, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="6.5" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" />
    <Path d="M8.5 14a3.5 3.5 0 0 1 7 0Z" fill="#D5AD64" />
    <Path d="M3 6v4a2 2 0 0 0 2 2v6M5 6v4M20 6v12" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

export const EducationDuotone: React.FC<IconProps> = ({ size = 16, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 4L3 8.5L12 13L21 8.5Z" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" strokeLinejoin="round" />
    <Path d="M7 11v4c0 1.2 2.2 2 5 2s5-.8 5-2v-4" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
    <Path d="M20 9v5" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

export const TransportDuotone: React.FC<IconProps> = ({ size = 16, strokeColor = "#144a32" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="5.5" y="4.5" width="13" height="13" rx="3" fill="#D8E4D1" stroke={strokeColor} strokeWidth="1.6" />
    <Rect x="7.5" y="7" width="9" height="5" rx="1" fill="#FBF7EE" stroke={strokeColor} strokeWidth="1.25" />
    <Circle cx="8.5" cy="15" r="1" fill="#D5AD64" />
    <Circle cx="15.5" cy="15" r="1" fill="#D5AD64" />
    <Path d="M7 17.5L4.5 21M17 17.5L19.5 21" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
  </Svg>
);

export const JarMilestoneStageIcon: React.FC<{ stage: 0 | 1 | 2 | 3; size?: number }> = ({
  stage,
  size = 38,
}) => (
  <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
    <Ellipse cx="20" cy="12" rx="6.5" ry="1.8" fill="#FBF7EE" stroke="#144a32" strokeWidth="1.6" />
    <Path
      d="M13.5 12V14C13.5 15.5 11 17 11 20V30.5C11 33 14.5 34 20 34C25.5 34 29 33 29 30.5V20C29 17 26.5 15.5 26.5 14V12"
      stroke="#144a32"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Ellipse cx="20" cy="30" rx="4" ry="1.4" fill="#D5AD64" stroke="#144a32" strokeWidth="1.25" />
    {stage >= 1 && (
      <>
        <Ellipse cx="17" cy="27.5" rx="3" ry="1.2" fill="#D5AD64" stroke="#144a32" strokeWidth="1.25" />
        <Ellipse cx="23" cy="27.5" rx="3" ry="1.2" fill="#D5AD64" stroke="#144a32" strokeWidth="1.25" />
      </>
    )}
    {stage >= 2 && (
      <>
        <Ellipse cx="20" cy="24.5" rx="3.2" ry="1.2" fill="#D5AD64" stroke="#144a32" strokeWidth="1.25" />
        <Path d="M20 23V16" stroke="#144a32" strokeWidth="1.6" strokeLinecap="round" />
        <Path d="M20 18.5C20 15.8 23 14.2 25 14.8C24.5 17 22.5 18.5 20 18.5Z" fill="#D8E4D1" stroke="#144a32" strokeWidth="1.25" />
      </>
    )}
    {stage >= 3 && (
      <>
        <Path d="M20 16V7.5" stroke="#144a32" strokeWidth="1.6" strokeLinecap="round" />
        <Path d="M20 11C20 7.5 16.5 6 14 7C15 9.5 17.5 11 20 11Z" fill="#D8E4D1" stroke="#144a32" strokeWidth="1.25" />
        <Path d="M20 10C20 6.5 23.5 5 26 6C25 8.5 22.5 10 20 10Z" fill="#D8E4D1" stroke="#144a32" strokeWidth="1.25" />
      </>
    )}
  </Svg>
);
