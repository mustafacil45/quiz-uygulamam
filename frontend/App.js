import React from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import RootStack from './src/navigation'

export default function App() {
  return (
    <SafeAreaProvider>
      {/* navigationInChildEnabled: v6'daki gibi ic ice navigator'daki ekrana adla gitmeye izin ver */}
      <NavigationContainer navigationInChildEnabled>
        <RootStack />
      </NavigationContainer>
    </SafeAreaProvider>
  )
}
