import React from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors } from '../../theme';
import { getVehicle } from '../../utils/constants';
import { initials } from '../../utils/format';
import { useApp } from '../../context/AppContext';
import api from '../../services/api';
import { Avatar, Card } from '../common';

const SUPPORT_EMAIL = 'partners@mydriver.app';
const SUPPORT_PHONE = '+919079609087';

const Row = ({ icon, label, value, onPress, color = colors.text, badge }) => (
  <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
    <View style={styles.rowIcon}>
      <Icon name={icon} size={22} color={color === colors.text ? colors.primary : color} />
    </View>
    <Text style={[styles.rowLabel, { color }]}>{label}</Text>
    {badge ? (
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{badge}</Text>
      </View>
    ) : null}
    {value ? <Text style={styles.rowValue}>{value}</Text> : null}
    <Icon name="chevron-right" size={22} color={colors.muted} />
  </TouchableOpacity>
);

const Account = () => {
  const navigation = useNavigation();
  const { driver, setDriver, bookings, ratings, unreadCount, pendingHires } = useApp();
  const vehicle = getVehicle(driver?.vehicle_type);
  const trips = bookings.filter((b) => b.status === 'Completed').length;

  const logout = () =>
    Alert.alert('Log out', 'You will go offline and stop receiving bookings.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.signOut();
          } catch (e) {
            console.warn(e);
          }
          setDriver(null);
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        },
      },
    ]);

  const help = () =>
    Alert.alert('Partner support', 'How would you like to reach us?', [
      { text: 'Call', onPress: () => Linking.openURL(`tel:${SUPPORT_PHONE}`) },
      { text: 'Email', onPress: () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`) },
      { text: 'Cancel', style: 'cancel' },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={styles.profile}>
        <Avatar label={initials(driver?.name)} size={64} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <View style={styles.inline}>
            <Text style={styles.name}>{driver?.name}</Text>
            {driver?.is_verified && <Icon name="check-decagram" size={18} color={colors.info} style={{ marginLeft: 4 }} />}
          </View>
          <Text style={styles.meta}>{driver?.phone}</Text>
          <Text style={styles.meta}>Licence {driver?.license_number}</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Register', { mode: 'edit' })} style={styles.editBtn} accessibilityLabel="Edit profile">
          <Icon name="pencil-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </Card>

      <View style={styles.stats}>
        <Card style={styles.stat}>
          <View style={styles.inline}>
            <Icon name="star" size={16} color={colors.star} />
            <Text style={styles.statValue}> {Number(driver?.rating || 5).toFixed(1)}</Text>
          </View>
          <Text style={styles.statLabel}>Rating</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statValue}>{trips}</Text>
          <Text style={styles.statLabel}>Trips</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statValue}>{driver?.experience_years} yrs</Text>
          <Text style={styles.statLabel}>Experience</Text>
        </Card>
      </View>

      <Card style={{ paddingVertical: 4 }}>
        <Row icon={vehicle.icon} label="Vehicle type" value={vehicle.key} onPress={() => navigation.navigate('Register', { mode: 'edit' })} />
        <Row icon="file-document-outline" label="My documents" value={driver?.verification_status} onPress={() => navigation.navigate('Documents', { from: 'account' })} />
        <Row icon="briefcase-account-outline" label="Permanent job" value={driver?.open_to_permanent ? 'Listed' : undefined} badge={pendingHires.length || null} onPress={() => navigation.navigate('PermanentJob')} />
        <Row icon="star-outline" label="Ratings & reviews" value={ratings.length ? String(ratings.length) : undefined} onPress={() => navigation.navigate('Reviews')} />
        <Row icon="bell-outline" label="Notifications" badge={unreadCount || null} onPress={() => navigation.navigate('Notifications')} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <Row icon="lifebuoy" label="Partner support" onPress={help} />
        <Row icon="information-outline" label="About MyDriver Partner" value="v0.0.1" onPress={() => Alert.alert('MyDriver Partner', 'Drive with MyDriver and earn on your own schedule.')} />
      </Card>

      <Card style={{ paddingVertical: 4 }}>
        <Row icon="logout" label="Log out" color={colors.danger} onPress={logout} />
      </Card>
    </ScrollView>
  );
};

export default Account;

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 24 },
  profile: { flexDirection: 'row', alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 18, fontWeight: '800', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  editBtn: { padding: 10, borderRadius: 20, backgroundColor: colors.soft },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center', marginHorizontal: 4, paddingVertical: 14 },
  statValue: { fontSize: 17, fontWeight: '800', color: colors.primary },
  statLabel: { fontSize: 12, color: colors.muted, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  rowIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600' },
  rowValue: { fontSize: 13, color: colors.muted, marginRight: 6 },
  badge: { backgroundColor: colors.danger, borderRadius: 10, minWidth: 20, height: 20, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center', marginRight: 6 },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '800' },
});
