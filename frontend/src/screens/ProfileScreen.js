import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/client';
import Avatar from '../components/Avatar';
import { clearSession } from '../utils/settings';
import { colors, radius, shadow, type, TAB_BAR_SPACE } from '../theme';

function MenuItem({ icon, color, label, onPress }) {
  return (
    <TouchableOpacity style={styles.item} activeOpacity={0.8} onPress={onPress}>
      <View style={[styles.iconWrap, { backgroundColor: color }]}>
        <Ionicons name={icon} size={18} color={colors.onDark} />
      </View>
      <Text style={styles.itemText}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </TouchableOpacity>
  );
}

function Stat({ value, label }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);

  // Düzenleme ekranından dönünce güncel bilgiyi göster
  useFocusEffect(
    useCallback(() => {
      let active = true;
      api.get('/api/users/me')
        .then(res => { if (active) setUser(res.data); })
        .catch(err => console.log(err));
      api.get('/api/users/me/stats')
        .then(res => { if (active) setStats(res.data); })
        .catch(() => {});
      return () => { active = false; };
    }, [])
  );

  const handleLogout = async () => {
    try {
      await clearSession();
      navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
    } catch (e) {
      console.log('Logout error', e);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Profil</Text>

        <View style={styles.card}>
          <View style={styles.cardBlob} />
          <Ionicons name="trophy" size={120} color="rgba(255,255,255,0.12)" style={styles.cardIcon} />
          <TouchableOpacity
            style={styles.avatarRow}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('EditProfile', { user })}
          >
            <View>
              <Avatar uri={user?.avatar_url} name={user?.username} size={72} borderColor={colors.onDark} style={{ backgroundColor: colors.ink }} />
              <View style={styles.editBadge}>
                <Ionicons name="camera" size={12} color={colors.ink} />
              </View>
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={styles.username} numberOfLines={1}>{user?.username || 'Kullanıcı'}</Text>
              <Text style={styles.email} numberOfLines={1}>{user?.email || ''}</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.statsRow}>
            <Stat value={stats?.solved_quizzes ?? 0} label="Çözülen" />
            <View style={styles.statDivider} />
            <Stat value={stats?.total_score ?? 0} label="Puan" />
            <View style={styles.statDivider} />
            <Stat value={stats?.joined_rooms ?? 0} label="Oda" />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Aktivite</Text>
        <MenuItem icon="ribbon" color={colors.mustard} label="Sonuçlarım" onPress={() => navigation.navigate('MyResults')} />
        <MenuItem icon="people" color={colors.blue} label="Odalarım" onPress={() => navigation.navigate('MyRooms')} />
        <MenuItem icon="podium" color={colors.green} label="Sıralama" onPress={() => navigation.navigate('Leaderboard')} />
        <MenuItem icon="flash" color={colors.coral} label="Düello" onPress={() => navigation.navigate('DuelHome')} />

        <Text style={styles.sectionTitle}>Hesap</Text>
        <MenuItem icon="person" color={colors.coral} label="Profili Düzenle" onPress={() => navigation.navigate('EditProfile', { user })} />
        <MenuItem icon="key" color={colors.plum} label="Şifre Değiştir" onPress={() => navigation.navigate('ChangePassword')} />
        <MenuItem icon="settings" color={colors.inkSoft} label="Uygulama Ayarları" onPress={() => navigation.navigate('Settings')} />

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={styles.logoutText}>Oturumu Kapat</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: TAB_BAR_SPACE + 20 },
  title: { ...type.display, marginBottom: 18 },
  card: {
    backgroundColor: colors.coral,
    borderRadius: radius.xl,
    padding: 20,
    overflow: 'hidden',
    ...shadow,
  },
  cardBlob: {
    position: 'absolute', top: -50, right: -40,
    width: 170, height: 170, borderRadius: 85,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  cardIcon: { position: 'absolute', right: -10, bottom: -14 },
  avatarRow: { flexDirection: 'row', alignItems: 'center' },
  editBadge: {
    position: 'absolute', right: -2, bottom: -2,
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: colors.onDark,
    alignItems: 'center', justifyContent: 'center',
  },
  username: { color: colors.onDark, fontSize: 22, fontWeight: '900' },
  email: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2, fontWeight: '600' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.14)',
    borderRadius: radius.md,
    paddingVertical: 12,
    marginTop: 18,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.onDark, fontSize: 20, fontWeight: '900' },
  statLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700', marginTop: 2 },
  statDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.25)' },
  sectionTitle: { fontSize: 18, fontWeight: '900', color: colors.ink, marginTop: 24, marginBottom: 12 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    marginBottom: 10,
    ...shadow, shadowOpacity: 0.05, elevation: 2,
  },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, marginLeft: 14, fontSize: 16, color: colors.ink, fontWeight: '700' },
  logoutButton: {
    flexDirection: 'row',
    backgroundColor: colors.dangerSoft,
    marginTop: 18,
    padding: 16,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  logoutText: { color: colors.danger, fontSize: 16, fontWeight: '800' },
});
