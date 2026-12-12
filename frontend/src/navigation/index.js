import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import LoginScreen from '../screens/LoginScreen'
import RegisterScreen from '../screens/RegisterScreen'
import QuizSolveScreen from '../screens/QuizSolveScreen'
import RoomDetailScreen from '../screens/RoomDetailScreen'
import DuelScreen from '../screens/DuelScreen'
import QuizCreatorScreen from '../screens/QuizCreatorScreen'
import LeaderboardScreen from '../screens/LeaderboardScreen'
import WelcomeScreen from '../screens/WelcomeScreen'
import MyResultsScreen from '../screens/MyResultsScreen'
import MyRoomsScreen from '../screens/MyRoomsScreen'
import TabNavigator from './TabNavigator'
import CertificateScreen from '../screens/CertificateScreen'
import EditProfileScreen from '../screens/EditProfileScreen'
import ChangePasswordScreen from '../screens/ChangePasswordScreen'
import SettingsScreen from '../screens/SettingsScreen'

const Stack = createNativeStackNavigator()

export default function RootStack() {
  return (
    <Stack.Navigator 
      initialRouteName="Welcome"
      screenOptions={{
        headerStyle: { backgroundColor: '#F5F0E8' },
        headerTintColor: '#1C1C1E',
        headerTitleStyle: { fontWeight: '800', color: '#1C1C1E' },
        contentStyle: { backgroundColor: '#F5F0E8' },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal', // v7: eski headerBackTitleVisible: false
        headerBackTitle: 'Geri', // gorunmez ama VoiceOver ve testler 'Main' yerine bunu okur
      }}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />

      {/* Main App (Tabs) */}
      <Stack.Screen name="Main" component={TabNavigator} options={{ headerShown: false }} />

      {/* Screens that should cover tabs */}
      {/* Kendi ust cubugu ve "Cik" butonu var (QuizSolveScreen); swipe ile geri de calisir */}
      <Stack.Screen name="QuizSolve" component={QuizSolveScreen} options={{ headerShown: false }} />
      <Stack.Screen 
        name="RoomDetail" 
        component={RoomDetailScreen} 
        options={({ route }) => ({ title: route.params?.room?.name || 'Arena' })} 
      />
      <Stack.Screen name="QuizCreator" component={QuizCreatorScreen} options={{ title: 'Quiz Oluştur' }} />
      <Stack.Screen name="Duel" component={DuelScreen} options={{ title: 'Düello' }} />


      <Stack.Screen name="Leaderboard" component={LeaderboardScreen} options={{ headerShown: false }} />
      <Stack.Screen name="MyResults" component={MyResultsScreen} options={{ title: 'Sonuçlarım' }} />
      <Stack.Screen name="MyRooms" component={MyRoomsScreen} options={{ title: 'Odalarım' }} />
      <Stack.Screen name="Certificate" component={CertificateScreen} options={{ title: 'Sertifika', headerShown: false }} />

      {/* Profil & ayarlar */}
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Profili Düzenle' }} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'Şifre Değiştir' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Uygulama Ayarları' }} />
    </Stack.Navigator>
  )
}
