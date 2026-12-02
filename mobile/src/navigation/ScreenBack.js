import React, { createContext, useContext, useEffect, useRef } from 'react';

export const ScreenBackContext = createContext(null);

// The workspace handles overlays first, then offers Back to the visible section.
export function useScreenBack(handler) {
  const register = useContext(ScreenBackContext), current = useRef(handler);
  current.current = handler;
  useEffect(() => register?.(() => current.current()), [register]);
}
