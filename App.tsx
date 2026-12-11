import React from 'react';
import { ActivityIndicator, Platform, UIManager, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { AppProvider, useApp } from './src/state/AppContext';
import { RootParams, navRef, setHomeRoute } from './src/navigation/ref';
import { isConfigured } from './src/lib/supabase';
import { signOut } from './src/lib/api';
import { FullScreenMessage, Onboarding, VerifyEmail, Welcome } from './src/screens/Auth';
import { Home } from './src/screens/Home';
import { Compare, Empty, InviteFriends, Loading, Options, SearchForm } from './src/screens/Search';
import { Booking, MoveIn, RequestFailed, RoomDetail, VisitSlot } from './src/screens/Booking';
import { Holds, Profile, Review, Settings } from './src/screens/Account';
import { OwnerHostel, OwnerRequests, OwnerRoomEdit, OwnerRooms } from './src/screens/Owner';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator<RootParams>();

// Shows the error on screen instead of a blank white page.
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('Unhandled error', error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <FullScreenMessage
        title="Something went wrong"
        body="Basera hit an unexpected problem. Your holds are safe. Try again, or close and reopen the app."
        action="Try again"
        onAction={() => this.setState({ error: null })}
      />
    );
  }
}

function Root() {
  const { ready, session, profile, loadError, refresh } = useApp();

  if (!isConfigured) {
    return (
      <FullScreenMessage
        title="Connect Supabase"
        body={'Create a .env file with EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (see .env.example and README), then restart with: npx expo start --clear'}
      />
    );
  }
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.teal} />
      </View>
    );
  }
  if (session && !profile) {
    return (
      <FullScreenMessage
        title="Could not load your account"
        body={`${loadError ?? 'Check your connection and try again.'}\n\nIf this keeps happening, log out and sign in again.`}
        action="Try again"
        onAction={refresh}
        secondaryAction="Log out"
        onSecondary={() => signOut()}
      />
    );
  }

  const role = !session ? 'guest' : profile!.role;
  const needsName = role === 'student' && !profile!.full_name;
  setHomeRoute(role === 'owner' ? 'OwnerRequests' : 'Home');

  return (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right', animationDuration: 280 }}>
        {role === 'guest' ? (
          <>
            <Stack.Screen name="Onboarding" component={Onboarding} />
            <Stack.Screen name="VerifyEmail" component={VerifyEmail} />
          </>
        ) : role === 'owner' ? (
          <>
            <Stack.Screen name="OwnerRequests" component={OwnerRequests} options={{ animation: 'fade' }} />
            <Stack.Screen name="OwnerRooms" component={OwnerRooms} options={{ animation: 'fade' }} />
            <Stack.Screen name="OwnerHostel" component={OwnerHostel} />
            <Stack.Screen name="OwnerRoomEdit" component={OwnerRoomEdit} />
            <Stack.Screen name="Settings" component={Settings} options={{ animation: 'fade' }} />
          </>
        ) : needsName ? (
          <Stack.Screen name="Welcome" component={Welcome} />
        ) : (
          <>
            <Stack.Screen name="Home" component={Home} options={{ animation: 'fade' }} />
            <Stack.Screen name="SearchForm" component={SearchForm} />
            <Stack.Screen name="InviteFriends" component={InviteFriends} />
            <Stack.Screen name="Loading" component={Loading} options={{ animation: 'fade' }} />
            <Stack.Screen name="Options" component={Options} options={{ animation: 'fade' }} />
            <Stack.Screen name="Compare" component={Compare} />
            <Stack.Screen name="RoomDetail" component={RoomDetail} />
            <Stack.Screen name="Booking" component={Booking} />
            <Stack.Screen name="RequestFailed" component={RequestFailed} />
            <Stack.Screen name="VisitSlot" component={VisitSlot} />
            <Stack.Screen name="MoveIn" component={MoveIn} />
            <Stack.Screen name="Empty" component={Empty} />
            <Stack.Screen name="Holds" component={Holds} options={{ animation: 'fade' }} />
            <Stack.Screen name="Review" component={Review} />
            <Stack.Screen name="Profile" component={Profile} options={{ animation: 'fade' }} />
            <Stack.Screen name="Settings" component={Settings} />
            <Stack.Screen name="Welcome" component={Welcome} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// Lets LayoutAnimation (list rows sliding when a request is answered) run on Android.
try {
  if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);
} catch {
  /* not needed on the new architecture */
}

export default function App() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  if (fontError) console.warn('Font load failed, using system font:', fontError);
  // Render once fonts load, or on failure (falls back to the system font) so we never hang on a blank screen.
  if (!loaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ErrorBoundary>
        <AppProvider>
          <Root />
        </AppProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
