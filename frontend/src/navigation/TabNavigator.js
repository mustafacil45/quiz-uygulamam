import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DashboardScreen from '../screens/DashboardScreen';
import QuizzesScreen from '../screens/QuizzesScreen';
import RoomsScreen from '../screens/RoomsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { colors, radius } from '../theme';

const Tab = createBottomTabNavigator();

const ICONS = {
    Home: ['home', 'home-outline'],
    Quizzes: ['game-controller', 'game-controller-outline'],
    Rooms: ['people', 'people-outline'],
    Profile: ['person', 'person-outline'],
};

// Ekranin altinda yuzen koyu "hap" menu; secili sekme beyaz kapsul + etiketle gosterilir
function FloatingTabBar({ state, descriptors, navigation }) {
    const insets = useSafeAreaInsets();
    return (
        <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.bar}>
                {state.routes.map((route, index) => {
                    const focused = state.index === index;
                    const { options } = descriptors[route.key];
                    const label = options.title ?? route.name;
                    const [on, off] = ICONS[route.name] || ['ellipse', 'ellipse-outline'];

                    const onPress = () => {
                        const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                        if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
                    };

                    return (
                        <TouchableOpacity
                            key={route.key}
                            onPress={onPress}
                            accessibilityRole="button"
                            accessibilityState={focused ? { selected: true } : {}}
                            accessibilityLabel={label}
                            activeOpacity={0.85}
                            style={[styles.item, focused && styles.itemActive]}
                        >
                            <View style={[styles.iconCircle, focused && styles.iconCircleActive]}>
                                <Ionicons name={focused ? on : off} size={20} color={focused ? colors.onDark : colors.ink} />
                            </View>
                            {focused && <Text style={styles.label} numberOfLines={1}>{label}</Text>}
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

export default function TabNavigator() {
    return (
        <Tab.Navigator tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false }}>
            <Tab.Screen name="Home" component={DashboardScreen} options={{ title: 'Ana Sayfa' }} />
            <Tab.Screen name="Quizzes" component={QuizzesScreen} options={{ title: 'Quizler' }} />
            <Tab.Screen name="Rooms" component={RoomsScreen} options={{ title: 'Odalar' }} />
            <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profil' }} />
        </Tab.Navigator>
    );
}

const styles = StyleSheet.create({
    wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
    bar: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: colors.surface, padding: 6, borderRadius: radius.pill,
        borderWidth: 1, borderColor: colors.border,
        shadowColor: colors.ink, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 10,
    },
    item: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill },
    itemActive: { backgroundColor: colors.surfaceAlt, paddingRight: 16 },
    iconCircle: {
        width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
        backgroundColor: colors.bg,
    },
    iconCircleActive: { backgroundColor: colors.ink },
    label: { marginLeft: 10, fontSize: 14, fontWeight: '800', color: colors.ink },
});
