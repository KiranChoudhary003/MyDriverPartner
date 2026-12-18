import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native'
import { createStackNavigator } from '@react-navigation/stack'
import React from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import Welcome from './components/Welcome'
import Login from './components/Login'
import Verification from './components/Verification'
import Register from './components/Register'
import Documents from './components/Documents'
import Layout from './components/Layout'
import TripDetail from './components/TripDetail'
import Reviews from './components/Reviews'
import Notifications from './components/Notifications'
import PermanentJob from './components/PermanentJob'
import { LocationProvider } from './components/LocationContext/LocationContext'
import { AppProvider } from './context/AppContext'
import PushPrompt from './components/PushPrompt'
import { useBrowserBackButton } from './web/backButton'

const Stack = createStackNavigator()
const navigationRef = createNavigationContainerRef()

const App = () => {
  // Web: the browser / phone back button goes back one screen
  const onStateChange = useBrowserBackButton(navigationRef)

  return (
    <SafeAreaProvider>
      <LocationProvider>
        <AppProvider>
          <NavigationContainer ref={navigationRef} onStateChange={onStateChange}>
            <Stack.Navigator initialRouteName='Welcome' screenOptions={{ headerShown: false }}>
              {/* Sign-in & onboarding */}
              <Stack.Screen name='Welcome' component={Welcome} />
              <Stack.Screen name='Login' component={Login} />
              <Stack.Screen name='Verification' component={Verification} />
              <Stack.Screen name='Register' component={Register} />
              <Stack.Screen name='Documents' component={Documents} />

              {/* Main app: Home / Trips / Earnings / Account tabs */}
              <Stack.Screen name='Layout' component={Layout} />

              {/* Full-screen pages */}
              <Stack.Screen name='TripDetail' component={TripDetail} />
              <Stack.Screen name='Reviews' component={Reviews} />
              <Stack.Screen name='Notifications' component={Notifications} />
              <Stack.Screen name='PermanentJob' component={PermanentJob} />
            </Stack.Navigator>
          </NavigationContainer>
          {/* First open: ask to allow notifications */}
          <PushPrompt />
        </AppProvider>
      </LocationProvider>
    </SafeAreaProvider>
  )
}

export default App
