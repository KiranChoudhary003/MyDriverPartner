import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import logo from '../../assets/logo.png';
import { colors } from '../../theme';
import { useApp } from '../../context/AppContext';

const Header = () => {
  const navigation = useNavigation();
  const { unreadCount, online } = useApp();

  return (
    <View style={styles.container}>
      <View style={styles.brand}>
        <Image source={logo} style={styles.logo} resizeMode="contain" />
        <View>
          <Text style={styles.title}>MyDriver</Text>
          <Text style={styles.partner}>PARTNER</Text>
        </View>
      </View>
      <View style={styles.right}>
        <View style={[styles.pill, { backgroundColor: online ? '#27ae601f' : '#95a5a62a' }]}>
          <View style={[styles.dot, { backgroundColor: online ? colors.online : colors.offline }]} />
          <Text style={[styles.pillText, { color: online ? colors.online : colors.muted }]}>{online ? 'Online' : 'Offline'}</Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('Notifications')}
          style={styles.bell}
          accessibilityLabel={`Notifications, ${unreadCount} unread`}
        >
          <Icon name={unreadCount ? 'bell-ring-outline' : 'bell-outline'} size={26} color={colors.primary} />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({
  container: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  brand: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 34, height: 34, marginRight: 8 },
  title: { fontSize: 20, fontWeight: '800', color: colors.navy, lineHeight: 22 },
  partner: { fontSize: 10, fontWeight: '800', color: colors.online, letterSpacing: 3 },
  right: { flexDirection: 'row', alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, marginRight: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  pillText: { fontSize: 12, fontWeight: '800' },
  bell: { padding: 6 },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '800' },
});
