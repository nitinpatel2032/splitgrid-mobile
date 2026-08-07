import { StyleSheet } from 'react-native';
import type { Theme } from '../theme';

export const createStyles = (THEME: Theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
