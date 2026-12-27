// ─────────────────────────────────────────────────────────────
// src/hooks/usePushNotifications.ts
//
// Registers this phone for push reminders after login.
//
// NOTE: Expo Go cannot receive remote push notifications on Android (SDK 53+),
// so this does nothing there — it only activates in a development/production
// build (eas build). That also keeps Expo Go free of the related warnings.
// ─────────────────────────────────────────────────────────────
import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { useAuth } from './useAuth';
import { userAPI } from '../services/api';
import { navigationRef } from '../navigation/AppNavigator';

const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Opens the right screen when a notification is tapped ("data.screen" is set by the backend)
const openScreen = (screen?: string) => {
  if (!screen || !navigationRef.isReady()) return;
  if (screen === 'Medication' || screen === 'MoodTracker') {
    navigationRef.navigate('Main', { screen } as never);
  } else {
    navigationRef.navigate('Main', { screen: 'Tabs', params: { screen } } as never);
  }
};

export function usePushNotifications() {
  const { isLoggedIn } = useAuth();

  useEffect(() => {
    if (!isLoggedIn || inExpoGo || !Device.isDevice) return;

    let cancelled = false;
    const subscriptions: { remove: () => void }[] = [];

    (async () => {
      try {
        const Notifications = await import('expo-notifications');

        // `as never` keeps this compiling across Expo SDK versions (the option names changed in SDK 53)
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true,
            shouldPlaySound: true, shouldSetBadge: false,
          }) as never,
        });

        const { status: existing } = await Notifications.getPermissionsAsync();
        const status = existing === 'granted' ? existing : (await Notifications.requestPermissionsAsync()).status;
        if (status !== 'granted' || cancelled) return;

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('mindlink-default', {
            name: 'MindLink reminders',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#1D9E75',
          });
        }

        // Set by "eas init" / "eas build:configure" — until then there is no project id, so skip quietly
        const projectId = (Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId) as string | undefined;
        if (!projectId || !UUID.test(projectId)) return;

        const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
        if (!cancelled) await userAPI.storePushToken(token);

        subscriptions.push(
          Notifications.addNotificationResponseReceivedListener(response => {
            const screen = response.notification.request.content.data?.screen;
            openScreen(typeof screen === 'string' ? screen : undefined);
          }),
        );
      } catch (err) {
        console.log('Push notifications not enabled:', err instanceof Error ? err.message : err);
      }
    })();

    return () => {
      cancelled = true;
      subscriptions.forEach(s => s.remove());
    };
  }, [isLoggedIn]);
}
