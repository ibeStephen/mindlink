// ─────────────────────────────────────────────────────────────
// App.tsx — MindLink entry point
// ─────────────────────────────────────────────────────────────
import 'react-native-gesture-handler';          // must be the first import (needed by the stack navigator)
import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { DMSerifDisplay_400Regular, DMSerifDisplay_400Regular_Italic } from '@expo-google-fonts/dm-serif-display';
import { DMSans_400Regular, DMSans_500Medium } from '@expo-google-fonts/dm-sans';

import AppNavigator              from './src/navigation/AppNavigator';
import { AuthProvider, useAuth } from './src/hooks/useAuth';
import { usePushNotifications }  from './src/hooks/usePushNotifications';
import { ErrorBoundary }         from './src/components/ErrorBoundary';
import { Colors }                from './src/theme';

function InnerApp() {
  const { isLoading } = useAuth();
  usePushNotifications();                       // no-op in Expo Go; active in real builds

  if (isLoading) {
    return (
      <View style={styles.splash}>
        <View style={styles.logo}>
          <ActivityIndicator size="small" color={Colors.bgDark} />
        </View>
      </View>
    );
  }
  return <AppNavigator />;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    DMSerifDisplay_400Regular,
    DMSerifDisplay_400Regular_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={Colors.teal} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <ErrorBoundary>
        <AuthProvider>
          <InnerApp />
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: Colors.bgDark, alignItems: 'center', justifyContent: 'center' },
  logo:   { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
});
