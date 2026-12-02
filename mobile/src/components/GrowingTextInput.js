import React, { useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, useWindowDimensions } from 'react-native';

export function GrowingTextInput({ value, style, ...props }) {
  const ref = useRef(null), [height,setHeight] = useState(44), { width } = useWindowDimensions();
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !ref.current) return;
    const node = ref.current;
    let active = true, measuredWidth = node.getBoundingClientRect().width;
    const resize = () => { if (!active) return; node.style.height='auto'; node.style.height=`${Math.max(44,node.scrollHeight)}px`; };
    const settle = () => { if (active && node.scrollHeight > node.clientHeight + 1) node.style.height=`${node.scrollHeight}px`; };
    resize();
    const frame = requestAnimationFrame(settle);
    const observer = new ResizeObserver(() => { const next = node.getBoundingClientRect().width; if (next !== measuredWidth) { measuredWidth=next; resize(); } else settle(); });
    observer.observe(node);
    document.fonts.ready.then(resize);
    return () => { active=false; cancelAnimationFrame(frame); observer.disconnect(); };
  }, [value,width]);
  if (Platform.OS === 'web') {
    const {textAlignVertical,...css} = StyleSheet.flatten(style) || {};
    return React.createElement('textarea', { ref, value, rows:1, 'aria-label':props.accessibilityLabel, placeholder:props.placeholder, maxLength:props.maxLength,
      onChange:event=>props.onChangeText?.(event.target.value),
      onFocus:props.onFocus, onBlur:props.onBlur,
      style:{...css,width:'100%',minHeight:44,boxSizing:'border-box',resize:'none',overflow:'hidden',lineHeight:1.3},
    });
  }
  return <TextInput {...props} ref={ref} value={value} multiline scrollEnabled={false}
    onContentSizeChange={event => { if (Platform.OS !== 'web') setHeight(Math.max(44,Math.ceil(event.nativeEvent.contentSize.height))); }}
    style={[style, { minHeight:44 }, Platform.OS === 'web' ? { overflow:'hidden' } : {height}]} />;
}
