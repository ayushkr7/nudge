import { router } from 'expo-router';
import { BackHandler, Platform } from 'react-native';

/** Answering should send you back to work, not into the app. */
export const leave = () => {
  router.replace('/');
  if (Platform.OS === 'android') BackHandler.exitApp();
};
