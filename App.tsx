import React from 'react';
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
import { AppProvider } from './src/state/AppContext';
import { RootParams, navRef } from './src/navigation/ref';
import { Onboarding, VerifyEmail } from './src/screens/Auth';
import { Home } from './src/screens/Home';
import { Empty, InviteFriends, Loading, Options, SearchForm } from './src/screens/Search';
import { Booking, MoveIn, RequestFailed, RoomDetail, VisitSlot } from './src/screens/Booking';
import { Holds, Profile, Settings } from './src/screens/Account';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator<RootParams>();

export default function App() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  if (fontError) console.warn('Font load failed, using system font:', fontError);
  if (!loaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppProvider>
        <NavigationContainer ref={navRef}>
          <Stack.Navigator
            initialRouteName="Onboarding"
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}
          >
            <Stack.Screen name="Onboarding" component={Onboarding} />
            <Stack.Screen name="VerifyEmail" component={VerifyEmail} />
            <Stack.Screen name="Home" component={Home} options={{ animation: 'fade' }} />
            <Stack.Screen name="SearchForm" component={SearchForm} />
            <Stack.Screen name="InviteFriends" component={InviteFriends} />
            <Stack.Screen name="Loading" component={Loading} options={{ animation: 'fade' }} />
            <Stack.Screen name="Options" component={Options} options={{ animation: 'fade' }} />
            <Stack.Screen name="RoomDetail" component={RoomDetail} />
            <Stack.Screen name="Booking" component={Booking} options={{ gestureEnabled: false }} />
            <Stack.Screen name="RequestFailed" component={RequestFailed} />
            <Stack.Screen name="VisitSlot" component={VisitSlot} />
            <Stack.Screen name="MoveIn" component={MoveIn} />
            <Stack.Screen name="Empty" component={Empty} />
            <Stack.Screen name="Holds" component={Holds} options={{ animation: 'fade' }} />
            <Stack.Screen name="Profile" component={Profile} options={{ animation: 'fade' }} />
            <Stack.Screen name="Settings" component={Settings} />
          </Stack.Navigator>
        </NavigationContainer>
      </AppProvider>
    </SafeAreaProvider>
  );
}
