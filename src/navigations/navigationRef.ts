import { createNavigationContainerRef } from '@react-navigation/native';
import { RootStackParamList } from '../types';

// Lets code outside the screens (such as the API client) navigate.
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export const resetToLogin = () => {
  if (navigationRef.isReady()) {
    navigationRef.reset({ index: 0, routes: [{ name: 'Login' }] });
  }
};
