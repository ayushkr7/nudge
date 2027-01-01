import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, Txt } from '../components/ui';
import { handleResponse, onReturnToFront, refresh, setUpNotifications } from '../lib/notifications';
import { load, useStore } from '../lib/store';
import { useColors } from '../lib/theme';

void SplashScreen.preventAutoHideAsync();

const openFrom = async (response: Notifications.NotificationResponse) => {
  const reminder = await handleResponse(response);
  Notifications.clearLastNotificationResponse();
  if (!reminder || response.actionIdentifier === 'on_track') return;
  if (reminder.kind === 'test') return router.navigate('/');
  const { reminderId, noteId, kind, text, round } = reminder;
  const params = { reminderId, noteId, kind, text, round: String(round) };
  router.navigate({ pathname: response.actionIdentifier === 'drifted' ? '/wayback' : '/answer', params });
};

/** Sends a tapped notification to the right screen. Not used on web, where there are none. */
function ResponseHandler() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (response) openFrom(response).catch((e) => console.warn('Could not handle the reminder', e));
  }, [response]);
  return null;
}

export default function Layout() {
  const c = useColors();
  const ready = useStore((s) => s.ready);
  const [failed, setFailed] = useState(false);
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold });
  const fontsDone = fontsLoaded || !!fontError;

  const start = () => {
    load()
      .then(() => setFailed(false))
      .then(() => setUpNotifications().then(refresh).catch((e) => console.warn('Notifications are unavailable', e)))
      .catch((e) => { console.warn(e); setFailed(true); });
  };
  useEffect(() => {
    start();
    return onReturnToFront(() => { refresh().catch((e) => console.warn(e)); });
  }, []);
  useEffect(() => {
    if (fontsDone && (ready || failed)) void SplashScreen.hideAsync();
  }, [fontsDone, ready, failed]);

  if (!fontsDone || (!ready && !failed)) return null;
  if (failed) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: c.bg }}>
        <Txt size={28} weight={600}>Your notes could not be opened</Txt>
        <Txt tone="mid">Nothing has been changed or deleted.</Txt>
        <Button label="Try again" onPress={start} />
      </View>
    );
  }
  return (
    <SafeAreaProvider>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      {Platform.OS !== 'web' && <ResponseHandler />}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="note" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="answer" options={{ animation: 'fade' }} />
        <Stack.Screen name="wayback" options={{ animation: 'fade' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
