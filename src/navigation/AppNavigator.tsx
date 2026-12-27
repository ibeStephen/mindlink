// ─────────────────────────────────────────────────────────────
// src/navigation/AppNavigator.tsx
//
//   Root ─┬─ Auth  (not logged in)  Welcome → Onboarding → Login
//         └─ Main  (logged in)      Tabs (Home/Chat/Sleep/Journal/Profile)
//                                   + MoodTracker + Medication (pushed on top)
// ─────────────────────────────────────────────────────────────
import React, { ComponentProps } from 'react';
import { View, StyleSheet } from 'react-native';
import {
  NavigationContainer, DarkTheme, createNavigationContainerRef, NavigatorScreenParams,
} from '@react-navigation/native';
import { createStackNavigator }     from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets }        from 'react-native-safe-area-context';
import { Ionicons }                 from '@expo/vector-icons';

import { Colors, Typography } from '../theme';
import { useAuth }            from '../hooks/useAuth';

import WelcomeScreen     from '../screens/WelcomeScreen';
import OnboardingScreen  from '../screens/OnboardingScreen';
import LoginScreen       from '../screens/LoginScreen';
import HomeScreen        from '../screens/HomeScreen';
import ChatScreen        from '../screens/ChatScreen';
import SleepScreen       from '../screens/SleepScreen';
import JournalScreen     from '../screens/JournalScreen';
import ProfileScreen     from '../screens/ProfileScreen';
import MoodTrackerScreen from '../screens/MoodTrackerScreen';
import MedicationScreen  from '../screens/MedicationScreen';

// ── Route names + their parameters ───────────────────────────
export type AuthStackParamList = { Welcome: undefined; Onboarding: undefined; Login: undefined };

export type MainTabParamList = {
  Home: undefined;
  Chat: { initialMessage?: string } | undefined;
  Sleep: undefined;
  Journal: undefined;
  Profile: undefined;
};

export type MainStackParamList = {
  Tabs: NavigatorScreenParams<MainTabParamList> | undefined;
  MoodTracker: undefined;
  Medication: undefined;
};

export type RootParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Main: NavigatorScreenParams<MainStackParamList> | undefined;
};

/** For useNavigation() inside screens: can go to any tab or pushed screen */
export type AppParamList = MainTabParamList & MainStackParamList;

/** Lets code outside React (e.g. notification taps) navigate */
export const navigationRef = createNavigationContainerRef<RootParamList>();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.teal,
    background: Colors.bgDark,
    card: Colors.bgCard,
    text: Colors.textPrimary,
    border: Colors.border,
    notification: Colors.teal,
  },
};

// ── Auth stack ───────────────────────────────────────────────
const AuthStack = createStackNavigator<AuthStackParamList>();

function AuthNavigator() {
  return (
    <AuthStack.Navigator
      screenOptions={{ headerShown: false, cardStyle: { backgroundColor: Colors.bgDark }, gestureEnabled: true }}
    >
      <AuthStack.Screen name="Welcome"    component={WelcomeScreen} />
      <AuthStack.Screen name="Onboarding" component={OnboardingScreen} />
      <AuthStack.Screen name="Login"      component={LoginScreen} />
    </AuthStack.Navigator>
  );
}

// ── Bottom tabs ──────────────────────────────────────────────
type IconName = ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<keyof MainTabParamList, { active: IconName; inactive: IconName }> = {
  Home:    { active: 'home',          inactive: 'home-outline' },
  Chat:    { active: 'chatbubble',    inactive: 'chatbubble-outline' },
  Sleep:   { active: 'moon',          inactive: 'moon-outline' },
  Journal: { active: 'book',          inactive: 'book-outline' },
  Profile: { active: 'person-circle', inactive: 'person-circle-outline' },
};

const Tabs = createBottomTabNavigator<MainTabParamList>();

function TabNavigator() {
  const insets = useSafeAreaInsets();   // keeps the bar clear of the phone's gesture/nav bar

  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: Colors.bgCard,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 56 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 8,
        },
        tabBarActiveTintColor: Colors.tealLight,
        tabBarInactiveTintColor: '#3C6B58',
        tabBarLabelStyle: { fontSize: 10, fontFamily: Typography.sans },
        tabBarIcon: ({ focused, color }) => {
          const icon = TAB_ICONS[route.name];
          return (
            <View style={styles.tabIcon}>
              <Ionicons name={focused ? icon.active : icon.inactive} size={22} color={color} />
              {focused && <View style={styles.tabDot} />}
            </View>
          );
        },
      })}
    >
      <Tabs.Screen name="Home"    component={HomeScreen} />
      <Tabs.Screen name="Chat"    component={ChatScreen} />
      <Tabs.Screen name="Sleep"   component={SleepScreen} />
      <Tabs.Screen name="Journal" component={JournalScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}

// ── Main stack: tabs + screens pushed on top of them ─────────
const MainStack = createStackNavigator<MainStackParamList>();

function MainNavigator() {
  return (
    <MainStack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: Colors.bgDark } }}>
      <MainStack.Screen name="Tabs"        component={TabNavigator} />
      <MainStack.Screen name="MoodTracker" component={MoodTrackerScreen} />
      <MainStack.Screen name="Medication"  component={MedicationScreen} />
    </MainStack.Navigator>
  );
}

// ── Root: logged in → Main, logged out → Auth ────────────────
const RootStack = createStackNavigator<RootParamList>();

export default function AppNavigator() {
  const { isLoggedIn } = useAuth();

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <RootStack.Navigator screenOptions={{ headerShown: false, cardStyle: { backgroundColor: Colors.bgDark } }}>
        {isLoggedIn
          ? <RootStack.Screen name="Main" component={MainNavigator} />
          : <RootStack.Screen name="Auth" component={AuthNavigator} />}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabIcon: { alignItems: 'center' },
  tabDot:  { width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.teal, marginTop: 2 },
});
