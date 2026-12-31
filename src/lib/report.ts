import { Alert } from 'react-native';

/** For button handlers: runs the work and tells the user if it fails. */
export const attempt = (work: () => Promise<unknown>) => {
  work().catch((e: unknown) => {
    console.warn(e);
    Alert.alert('That did not work', e instanceof Error ? e.message : 'Please try again.');
  });
};
