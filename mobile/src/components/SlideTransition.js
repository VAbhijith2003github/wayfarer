import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; listener.remove(); };
  }, []);
  return reduced;
}

// Matches the desktop's 24px, 320ms directional slide/fade.
export function SlideTransition({ value, order, children }) {
  const progress = useRef(new Animated.Value(1)).current, previous = useRef(value), [direction, setDirection] = useState(1);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    progress.stopAnimation();
    if (previous.current === value || reduced) { previous.current = value; progress.setValue(1); return; }
    setDirection(Math.sign(order.indexOf(value) - order.indexOf(previous.current)) || 1);
    previous.current = value;
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: 320, easing: Easing.bezier(.25, .7, .25, 1), useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [value, reduced]);
  return <View style={{ overflow: 'hidden' }}><Animated.View style={{ gap: 16, opacity: progress, transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [direction * 24, 0] }) }] }}>{children}</Animated.View></View>;
}
