import AsyncStorage from '@react-native-async-storage/async-storage'
import api, { API_BASE } from './client'

// Canli duello baglantisi: sunucu token'i adresten okur (WebSocket'te baslik gonderilemiyor).
// Once kucuk bir istek atilir ki suresi dolmus token varsa client.js onu yenilesin.
export async function openDuelSocket() {
  await api.get('/api/users/me')
  const token = await AsyncStorage.getItem('access_token')
  const base = (api.defaults.baseURL || API_BASE).replace(/\/$/, '').replace(/^http/, 'ws')
  return new WebSocket(`${base}/api/duel/ws?token=${encodeURIComponent(token || '')}`)
}
