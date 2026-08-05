import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const BIOMETRIC_LOCK_KEY = 'splitgrid.biometric-lock.v1';

export const isBiometricLockEnabled = async () =>
  (await SecureStore.getItemAsync(BIOMETRIC_LOCK_KEY)) === 'enabled';

export const setBiometricLockEnabled = async (enabled: boolean) => {
  if (enabled) await SecureStore.setItemAsync(BIOMETRIC_LOCK_KEY, 'enabled');
  else await SecureStore.deleteItemAsync(BIOMETRIC_LOCK_KEY);
};

export const getBiometricAvailability = async () => ({
  hasHardware: await LocalAuthentication.hasHardwareAsync(),
  isEnrolled: await LocalAuthentication.isEnrolledAsync(),
  types: await LocalAuthentication.supportedAuthenticationTypesAsync(),
});

export const authenticateAppUnlock = () => LocalAuthentication.authenticateAsync({
  promptMessage: 'Unlock SplitGrid',
  cancelLabel: 'Cancel',
  disableDeviceFallback: false,
});
