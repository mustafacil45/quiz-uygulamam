import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import LoginScreen from '../screens/LoginScreen'
import RegisterScreen from '../screens/RegisterScreen'
import QuizSolveScreen from '../screens/QuizSolveScreen'
import RoomDetailScreen from '../screens/RoomDetailScreen'
import DuelHomeScreen from '../screens/DuelHomeScreen'
import DuelGameScreen from '../screens/DuelGameScreen'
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
import BlockedUsersScreen from '../screens/BlockedUsersScreen'
import AppHeader from '../components/AppHeader'

const Stack = createNativeStackNavigator()

export default function RootStack() {
  return (
    <Stack.Navigator 
      initialRouteName="Welcome"
      screenOptions={{
        // Ust cubuk JS ile ciziliyor (bkz. AppHeader): native geri tusu bazi cihazlarda calismadi
        header: (props) => <AppHeader {...props} />,
        contentStyle: { backgroundColor: '#F5F0E8' },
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
      <Stack.Screen name="DuelHome" component={DuelHomeScreen} options={{ title: 'Düello' }} />
      {/* Kendi ust cubugu var; oyun sirasinda geri cikis onay ister (hukmen yenilgi) */}
      <Stack.Screen name="DuelGame" component={DuelGameScreen} options={{ headerShown: false }} />


      <Stack.Screen name="Leaderboard" component={LeaderboardScreen} options={{ headerShown: false }} />
      <Stack.Screen name="MyResults" component={MyResultsScreen} options={{ title: 'Sonuçlarım' }} />
      <Stack.Screen name="MyRooms" component={MyRoomsScreen} options={{ title: 'Odalarım' }} />
      <Stack.Screen name="Certificate" component={CertificateScreen} options={{ title: 'Sertifika', headerShown: false }} />

      {/* Profil & ayarlar */}
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Profili Düzenle' }} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'Şifre Değiştir' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Uygulama Ayarları' }} />
      <Stack.Screen name="BlockedUsers" component={BlockedUsersScreen} options={{ title: 'Engellenen Kullanıcılar' }} />
    </Stack.Navigator>
  )
}
