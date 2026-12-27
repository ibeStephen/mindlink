// ─────────────────────────────────────────────────────────────
// src/components/ProgressRing.tsx — animated circular progress (react-native-svg)
// Used by the Sleep score and the Medication adherence ring.
// ─────────────────────────────────────────────────────────────
import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  progress: number;            // 0–100
  size?: number;
  stroke?: number;
  color: string;
  trackColor?: string;
  children?: React.ReactNode;  // rendered in the middle of the ring
};

export default function ProgressRing({
  progress, size = 120, stroke = 10, color, trackColor = 'rgba(255,255,255,0.08)', children,
}: Props) {
  const radius        = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const anim          = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(100, progress)),
      duration: 900,
      useNativeDriver: false,          // strokeDashoffset is not a native-driver property
    }).start();
  }, [progress, anim]);

  const dashOffset = anim.interpolate({ inputRange: [0, 100], outputRange: [circumference, 0] });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={trackColor} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2} cy={size / 2} r={radius}
          stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          rotation="-90" origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children}
    </View>
  );
}
