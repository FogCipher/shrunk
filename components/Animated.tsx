// Shared animation components for Shrunk
// Uses react-native-reanimated for 60fps native-thread animations

import React from 'react';
import { Pressable, type ViewStyle, type PressableProps } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeInLeft,
  FadeInRight,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  interpolate,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ── Fade-in wrapper ──────────────────────────────────────────────────────────
// Wraps children in a fade-in animation with optional stagger delay
interface FadeInViewProps {
  delay?: number;
  duration?: number;
  direction?: 'up' | 'down' | 'left' | 'right' | 'none';
  distance?: number;
  children: React.ReactNode;
  style?: ViewStyle;
}

export function FadeInView({
  delay = 0,
  duration = 400,
  direction = 'up',
  distance = 16,
  children,
  style,
}: FadeInViewProps) {
  const entering = (() => {
    switch (direction) {
      case 'down': return FadeInDown.delay(delay).duration(duration).springify().damping(18);
      case 'up': return FadeInUp.delay(delay).duration(duration).springify().damping(18);
      case 'left': return FadeInLeft.delay(delay).duration(duration).springify().damping(18);
      case 'right': return FadeInRight.delay(delay).duration(duration).springify().damping(18);
      case 'none': return FadeIn.delay(delay).duration(duration);
    }
  })();

  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}

// ── Staggered list item ──────────────────────────────────────────────────────
// For lists where each item fades in with a slight delay offset
interface StaggerItemProps {
  index: number;
  baseDelay?: number;
  staggerMs?: number;
  children: React.ReactNode;
  style?: ViewStyle;
}

export function StaggerItem({
  index,
  baseDelay = 100,
  staggerMs = 50,
  children,
  style,
}: StaggerItemProps) {
  // Cap stagger at 8 items to avoid long waits on big lists
  const delay = baseDelay + Math.min(index, 8) * staggerMs;

  return (
    <Animated.View
      entering={FadeInUp.delay(delay).duration(350).springify().damping(18)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

// ── Scale Pressable ──────────────────────────────────────────────────────────
// A Pressable that smoothly scales down on press (native-thread animated)
interface ScalePressableProps extends PressableProps {
  scaleDown?: number;
  children: React.ReactNode;
  style?: any;
}

export function ScalePressable({
  scaleDown = 0.97,
  children,
  style,
  onPressIn,
  onPressOut,
  ...rest
}: ScalePressableProps) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(pressed.value, [0, 1], [1, scaleDown]) },
    ],
    opacity: interpolate(pressed.value, [0, 1], [1, 0.92]),
  }));

  return (
    <AnimatedPressable
      style={[style, animatedStyle]}
      onPressIn={(e) => {
        pressed.value = withSpring(1, { damping: 15, stiffness: 200 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = withSpring(0, { damping: 15, stiffness: 200 });
        onPressOut?.(e);
      }}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}

// ── Section header animation ─────────────────────────────────────────────────
export function AnimatedSection({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <Animated.View
      entering={FadeIn.delay(delay).duration(500)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}
