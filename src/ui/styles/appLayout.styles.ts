import { StyleSheet } from 'react-native';
import type { Theme } from '../theme';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  lockOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 1000, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: THEME.background },
  lockIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 18, borderWidth: 1, borderColor: THEME.primary, backgroundColor: THEME.primarySoft },
  lockIconText: { color: THEME.primary, fontSize: 38, fontWeight: '900' },
  lockTitle: { color: THEME.text, fontSize: 22, fontWeight: '900' },
  lockText: { maxWidth: 310, color: THEME.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  unlockButton: { minWidth: 150, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 22, borderRadius: 12, backgroundColor: THEME.primary },
  unlockText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  syncBanner: { position: 'absolute', left: 12, right: 12, bottom: 14, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 9, backgroundColor: '#312E81', borderWidth: 1, borderColor: THEME.primary },
  syncBannerText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', textAlign: 'center' },
});
