import { createContext, useContext, useEffect, useRef } from 'react';
export const ScreenFooterContext = createContext(null);
export const SettingsDraftContext = createContext(null);
export const JournalDraftContext = createContext(null);
export function useScreenFooter(config) {
  const register = useContext(ScreenFooterContext), latest = useRef(config);
  latest.current = config;
  useEffect(() => {
    register?.(config.kind === null ? null : { ...config, save: () => latest.current.save?.(), header: () => latest.current.header?.(), content: () => latest.current.content?.() });
    return () => register?.(null);
  }, [register, config.message, config.dirty, config.saving, config.kind, config.layoutKey]);
}
