import {useThemeColors} from './ThemeContext';
import React, {createContext, forwardRef, useContext, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, Platform, Pressable, type PressableProps} from 'react-native';

const ReducedMotion = createContext(false);
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const web = Platform.OS === 'web';
const initialReduced = () => web
  ? (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : true)
  : false;
const canWebHover = () => web && typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(hover: hover)').matches;

export function MotionProvider({children}: {children: React.ReactNode}) {
  const [reduced, setReduced] = useState(initialReduced);
  useEffect(() => {
    let active = true, changed = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      if (active) setReduced(value);
    });
    void Promise.resolve().then(() => AccessibilityInfo.isReduceMotionEnabled()).then(value => {
      if (active && !changed) setReduced(value);
    }).catch(() => {});
    return () => {active = false; subscription?.remove();};
  }, []);
  return <ReducedMotion.Provider value={reduced}>{children}</ReducedMotion.Provider>;
}

export const useReducedMotion = () => useContext(ReducedMotion);

const FeedbackPressable = forwardRef<React.ElementRef<typeof Pressable>, PressableProps>(function FeedbackPressable({
  style, disabled, onPressIn, onPressOut, onHoverIn, onHoverOut, onFocus, onBlur, ...props
}, ref) {
 const c=useThemeColors();
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false), [hovered, setHovered] = useState(false), [focused, setFocused] = useState(false);
  useEffect(() => {
    if (web) return;
    scale.stopAnimation();
    if (disabled || reduced) scale.setValue(1);
    else Animated.timing(scale, {toValue: pressed ? .975 : hovered ? 1.012 : 1, duration: pressed ? 75 : 140, useNativeDriver: true}).start();
    return () => scale.stopAnimation();
  }, [disabled, reduced, pressed, hovered, scale]);
  useEffect(() => {if (disabled) {setPressed(false); setHovered(false);}}, [disabled]);
  const checkboxKeys = web && props.accessibilityRole === 'checkbox' ? {
    onKeyDown: (event:React.KeyboardEvent<HTMLElement>) => {
      if (disabled || event.key !== ' ' || event.target !== event.currentTarget || event.currentTarget.tagName === 'BUTTON') return;
      event.preventDefault();
      if (!event.repeat) event.currentTarget.click();
    },
  } : undefined;
  const webScale = disabled || reduced ? 1 : pressed ? .975 : hovered ? 1.012 : 1;
  return <AnimatedPressable {...checkboxKeys} {...props} ref={ref} disabled={disabled}
    accessibilityState={{...props.accessibilityState, disabled: !!disabled}}
    onPressIn={event => {if (!disabled) setPressed(true); onPressIn?.(event);}}
    onPressOut={event => {setPressed(false); onPressOut?.(event);}}
    onHoverIn={event => {if (!disabled && (!web || canWebHover())) setHovered(true); onHoverIn?.(event);}}
    onHoverOut={event => {setHovered(false); onHoverOut?.(event);}}
    onFocus={event => {setFocused(!web || (event.currentTarget as unknown as HTMLElement).matches(':focus-visible')); onFocus?.(event);}}
    onBlur={event => {setFocused(false); onBlur?.(event);}}
    style={[
      typeof style === 'function' ? style({pressed}) : style, {minWidth: 50, minHeight: 50},
      web ? ({transform: [{scale: webScale}], transition: reduced ? 'none' : 'transform 90ms ease-out'} as any) : {transform: [{scale}]},
      web && {cursor: disabled ? 'auto' : 'pointer'},
      web && focused && !disabled && {outlineColor: c.focus, outlineWidth: 2, outlineOffset: 3, outlineStyle: 'solid'},
    ]}/>;
});

export default FeedbackPressable;
