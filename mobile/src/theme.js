import { StyleSheet } from 'react-native';
import desktopPalettes from './desktopPalettes.json';
export let palette = {
  paper: '#edf1f7', white: '#ffffff', ink: '#2d3e58', muted: '#657994',
  accent: '#526f9d', pale: '#e5ecf6', border: '#d7e1ef', error: '#ac3f4e',
};

const tokens = () => ({
  accountButton: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 22, backgroundColor: palette.pale },
  accountText: { color: palette.accent, fontSize: 12, fontWeight: '600' },
  safe: { flex: 1, backgroundColor: palette.paper },
  flex: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 3 },
  brand: { color: palette.accent, fontSize: 14, fontWeight: '700' },
  title: { color: palette.ink, fontSize: 30, fontWeight: '400', letterSpacing: -1.1 },
  eyebrow: { color: palette.gold || palette.accent, fontSize: 8, letterSpacing: 1.4, fontWeight: '600' },
  pageHeading: { gap: 8, marginTop: 10, marginBottom: 12 },
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 32, gap: 16, width: '100%', maxWidth: 1280, alignSelf: 'center' },
  hero: { backgroundColor: palette.hero || palette.accent, padding: 22, borderRadius: 20, gap: 12 },
  heroDate: { color: '#e0f0e2', fontSize: 13, fontWeight: '600' },
  heroTitle: { color: '#ffffff', fontSize: 30, fontWeight: '700' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginTop: 8 },
  statValue: { color: '#ffffff', fontSize: 24, fontWeight: '600' },
  timer: { color: palette.ink, fontSize: 66, letterSpacing: -3.4, fontWeight: '400', fontVariant: ['tabular-nums'] },
  card: { backgroundColor: palette.white, padding: 18, borderRadius: 12, borderWidth: 1, borderColor: palette.border, gap: 14 },
  cardTitle: { color: palette.ink, fontSize: 20, fontWeight: '500', textTransform: 'uppercase', letterSpacing: -.5 },
  muted: { color: palette.muted, fontSize: 11, lineHeight: 18 },
  label: { color: palette.ink, fontSize: 12, fontWeight: '600' },
  field: { gap: 5 },
  input: { minHeight: 42, borderWidth: 1, borderColor: palette.border, borderRadius: 8, padding: 10, color: palette.ink, backgroundColor: palette.well || palette.paper, fontSize: 14 },
  multiline: { minHeight: 104, textAlignVertical: 'top' },
  button: { minHeight: 44, minWidth: 44, backgroundColor: palette.accent, borderWidth: 1, borderColor: palette.accent, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10, justifyContent: 'center', alignItems: 'center' },
  secondary: { backgroundColor: 'transparent', borderColor: palette.border },
  dim: { opacity: 0.62 },
  buttonText: { color: palette.accentInk || '#ffffff', fontSize: 11, fontWeight: '600', textAlign: 'center', textTransform: 'uppercase' },
  taskAction: { flex: 1, minWidth: 0, paddingHorizontal: 4 },
  taskActionText: { fontSize: 11, fontWeight: '600', textTransform: 'none' },
  secondaryText: { color: palette.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  task: { flexDirection: 'column', alignItems: 'stretch', minHeight: 48, gap: 10, borderBottomWidth: 1, borderBottomColor: palette.border, paddingVertical: 12 },
  taskInfo: { flex: 1, minHeight: 44, justifyContent: 'center', color: palette.ink },
  itemTitle: { color: palette.ink, fontSize: 12, lineHeight: 20, fontWeight: '500' },
  strike: { textDecorationLine: 'line-through', color: palette.muted },
  check: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 13, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.paper },
  checked: { backgroundColor: palette.accent },
  checkMark: { color: '#ffffff', fontSize: 20, fontWeight: '700' },
  between: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  date: { flex: 1, textAlign: 'center', color: palette.ink, fontSize: 13, fontWeight: '700' },
  alert: { marginHorizontal: 16, gap: 8, paddingBottom: 10 },
  error: { color: palette.error, fontWeight: '700' },
  nav: { flexDirection: 'row', gap: 3, padding: 6, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.border },
  tab: { flex: 1, minHeight: 56, gap: 5, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  currentTab: { backgroundColor: palette.pale },
  tabText: { color: palette.muted, fontWeight: '500', textAlign: 'center', fontSize: 10 },
  activeText: { color: palette.accent, fontWeight: '800' },
});
export const themes = { porcelain: 'Porcelain Blue', slate: 'Slate & Ember', ocean: 'Forest Ink', mist: 'Morning Moss', 'warm-paper': 'Warm Paper', graphite: 'Graphite', 'plum-smoke': 'Plum Smoke', 'editor-dark': 'Editor Dark', 'studio-white': 'Studio White', 'studio-black': 'Studio Black' };
export const palettes = desktopPalettes;
export const fonts = { montserrat: 'Montserrat', inter: 'Inter', poppins: 'Poppins', 'dm-sans': 'DM Sans', manrope: 'Manrope', 'source-sans-3': 'Source Sans 3', 'plus-jakarta-sans': 'Plus Jakarta Sans', 'instrument-sans': 'Instrument Sans', 'atkinson-next': 'Atkinson Hyperlegible Next' };
let appearance = '';
export let styles;
export function applyAppearance(settings = {}) {
  const key = (settings.theme || 'porcelain') + ':' + (settings.font || 'montserrat');
  if (appearance === key) return;
  appearance = key; palette = desktopPalettes[settings.theme] || desktopPalettes.porcelain;
  styles = StyleSheet.create(Object.fromEntries(Object.entries(tokens()).map(([name, style]) => [name,
    style.fontSize || style.fontWeight ? { ...style, fontFamily: settings.font && settings.font !== 'montserrat' ? fonts[settings.font] || 'Montserrat_400Regular' : Number(style.fontWeight || 400) >= 700 ? 'Montserrat_700Bold' : Number(style.fontWeight || 400) >= 600 ? 'Montserrat_600SemiBold' : Number(style.fontWeight || 400) >= 500 ? 'Montserrat_500Medium' : 'Montserrat_400Regular', fontWeight: 'normal' } : style,
  ])));
}
applyAppearance();
