import React from 'react'
import { StatusBar, LogBox } from 'react-native'
import { NavigationContainer } from '@react-navigation/native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import RootStack from './src/navigation'

// Maestro testlerinde gelistirici hata seritleri alt menunun ustunu kapatmasin
if (process.env.EXPO_PUBLIC_E2E === '1') LogBox.ignoreAllLogs(true)

export default function App() {
  return (
    <SafeAreaProvider>
      {/* Acik (krem) tema: durum cubugu yazilari koyu */}
      <StatusBar barStyle="dark-content" />
      {/* navigationInChildEnabled: v6'daki gibi ic ice navigator'daki ekrana adla gitmeye izin ver */}
      <NavigationContainer navigationInChildEnabled>
        <RootStack />
      </NavigationContainer>
    </SafeAreaProvider>
  )
}
