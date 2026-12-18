import React, { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { netEarning, useApp } from '../../context/AppContext';
import { colors, shadow, statusColors } from '../../theme';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { Card, JobCard, SectionTitle } from '../common';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const ACTIVE_TEXT = (b) =>
  b.status === 'Ongoing' ? 'Trip in progress' : b.arrived_at ? 'Waiting at pickup' : 'Head to pickup';

const Home = () => {
  const navigation = useNavigation();
  const { driver, online, setOnline, todayStats, activeTrip, bookings, cashToCollect, refresh, pendingHires } = useApp();
  const [switching, setSwitching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const verified = driver?.is_verified;

  const upcoming = bookings
    .filter((b) => b.status === 'Accepted' && b.id !== activeTrip?.id)
    .sort((a, b) => new Date(a.scheduled_time) - new Date(b.scheduled_time));

  const toggle = async () => {
    if (!verified) {
      navigation.navigate('Documents', { from: 'account' });
      return;
    }
    setSwitching(true);
    try {
      await setOnline(!online);
    } catch (e) {
      Alert.alert('Could not change status', e.message);
    } finally {
      setSwitching(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <Text style={styles.hello}>
        {greeting()}, {driver?.name?.split(' ')[0] || 'Partner'} 👋
      </Text>

      {/* Online / offline */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={toggle}
        disabled={switching}
        style={[styles.toggle, { backgroundColor: online ? colors.online : colors.primary }]}
        accessibilityLabel={online ? 'Go offline' : 'Go online'}
      >
        <View style={styles.toggleIcon}>
          <Icon name={online ? 'access-point' : 'power'} size={30} color={online ? colors.online : colors.primary} />
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={styles.toggleTitle}>{switching ? 'Updating…' : online ? "You're online" : "You're offline"}</Text>
          <Text style={styles.toggleSub}>
            {!verified
              ? 'Complete document verification to go online'
              : online
              ? 'Looking for bookings near you · tap to go offline'
              : 'Tap to go online and receive bookings'}
          </Text>
        </View>
        <View style={[styles.switch, online && styles.switchOn]}>
          <View style={[styles.knob, online && styles.knobOn]} />
        </View>
      </TouchableOpacity>

      {!verified && (
        <TouchableOpacity onPress={() => navigation.navigate('Documents', { from: 'account' })}>
          <Card style={[styles.alert, { borderLeftColor: colors.warning }]}>
            <Icon name="file-alert-outline" size={24} color={colors.warning} />
            <Text style={styles.alertText}>
              {driver?.verification_status === 'Under review'
                ? 'Your documents are under review. You can go online once verified.'
                : 'Upload your documents to get verified.'}
            </Text>
            <Icon name="chevron-right" size={22} color={colors.muted} />
          </Card>
        </TouchableOpacity>
      )}

      {pendingHires.length > 0 && (
        <TouchableOpacity activeOpacity={0.85} onPress={() => navigation.navigate('PermanentJob')}>
          <View style={[styles.activeCard, { borderLeftColor: colors.warning }]}>
            <Icon name="briefcase-account-outline" size={28} color={colors.warning} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.activeTitle}>
                {pendingHires.length === 1 ? 'New permanent job offer' : `${pendingHires.length} permanent job offers`}
              </Text>
              <Text style={styles.activeSub} numberOfLines={1}>
                {pendingHires[0].customer?.name} · {formatCurrency(pendingHires[0].monthly_salary)}/month
              </Text>
            </View>
            <Icon name="chevron-right" size={24} color={colors.muted} />
          </View>
        </TouchableOpacity>
      )}

      {cashToCollect.map((b) => (
        <TouchableOpacity key={b.id} onPress={() => navigation.navigate('TripDetail', { id: b.id })}>
          <Card style={[styles.alert, { borderLeftColor: colors.danger }]}>
            <Icon name="cash-fast" size={24} color={colors.danger} />
            <Text style={styles.alertText}>
              Collect {formatCurrency(b.fare_amount)} cash from {b.customer?.name} ({b.id})
            </Text>
            <Icon name="chevron-right" size={22} color={colors.muted} />
          </Card>
        </TouchableOpacity>
      ))}

      {/* Today */}
      <View style={styles.stats}>
        <Card style={styles.stat}>
          <Text style={styles.statValue}>{formatCurrency(todayStats.earnings)}</Text>
          <Text style={styles.statLabel}>Today's earnings</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statValue}>{todayStats.trips}</Text>
          <Text style={styles.statLabel}>Trips today</Text>
        </Card>
        <Card style={styles.stat}>
          <View style={styles.inline}>
            <Icon name="star" size={18} color={colors.star} />
            <Text style={styles.statValue}> {Number(driver?.rating || 5).toFixed(1)}</Text>
          </View>
          <Text style={styles.statLabel}>Rating</Text>
        </Card>
      </View>

      {/* Current trip */}
      {activeTrip && (
        <>
          <SectionTitle>Current trip</SectionTitle>
          <TouchableOpacity activeOpacity={0.85} onPress={() => navigation.navigate('TripDetail', { id: activeTrip.id })}>
            <View style={[styles.activeCard, { borderLeftColor: statusColors[activeTrip.status] }]}>
              <Icon name={activeTrip.status === 'Ongoing' ? 'steering' : 'map-marker-radius'} size={28} color={statusColors[activeTrip.status]} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.activeTitle}>{ACTIVE_TEXT(activeTrip)}</Text>
                <Text style={styles.activeSub} numberOfLines={1}>
                  {activeTrip.customer?.name} · {activeTrip.pickup_address}
                </Text>
                <Text style={styles.activeSub}>
                  {formatDateTime(activeTrip.scheduled_time)} · {activeTrip.duration_hours} hrs
                </Text>
              </View>
              <Icon name="chevron-right" size={24} color={colors.muted} />
            </View>
          </TouchableOpacity>
        </>
      )}

      {upcoming.length > 0 && (
        <>
          <SectionTitle action="See all" onAction={() => navigation.navigate('Layout', { screen: 'Trips' })}>
            Upcoming
          </SectionTitle>
          {upcoming.slice(0, 3).map((b) => (
            <JobCard key={b.id} booking={b} earning={netEarning(b.fare_amount)} onPress={() => navigation.navigate('TripDetail', { id: b.id })} />
          ))}
        </>
      )}

      {online && !activeTrip && upcoming.length === 0 && (
        <Card style={styles.waiting}>
          <Icon name="radar" size={40} color={colors.online} />
          <Text style={styles.waitingTitle}>Looking for bookings…</Text>
          <Text style={styles.waitingText}>Stay on this screen or any tab — new requests pop up automatically.</Text>
        </Card>
      )}
    </ScrollView>
  );
};

export default Home;

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 24 },
  hello: { fontSize: 22, fontWeight: '800', color: colors.navy, marginBottom: 14 },
  toggle: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 16, marginBottom: 14, ...shadow },
  toggleIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.white, justifyContent: 'center', alignItems: 'center' },
  toggleTitle: { fontSize: 18, fontWeight: '800', color: colors.white },
  toggleSub: { fontSize: 12, color: '#ecf0f1', marginTop: 3 },
  switch: { width: 50, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.35)', padding: 3, justifyContent: 'center' },
  switchOn: { backgroundColor: 'rgba(255,255,255,0.5)' },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white },
  knobOn: { alignSelf: 'flex-end' },
  alert: { flexDirection: 'row', alignItems: 'center', borderLeftWidth: 5 },
  alertText: { flex: 1, marginHorizontal: 12, fontSize: 14, color: colors.text, fontWeight: '600' },
  stats: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { flex: 1, alignItems: 'center', marginHorizontal: 4, paddingVertical: 14 },
  statValue: { fontSize: 17, fontWeight: '800', color: colors.primary },
  statLabel: { fontSize: 11, color: colors.muted, marginTop: 4, textAlign: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center' },
  activeCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 12, borderLeftWidth: 5, ...shadow },
  activeTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  activeSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  waiting: { alignItems: 'center', paddingVertical: 28, marginTop: 8 },
  waitingTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 10 },
  waitingText: { fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 19 },
});
