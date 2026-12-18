import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import api from '../../services/api';
import { netEarning, useApp } from '../../context/AppContext';
import { colors, statusColors } from '../../theme';
import { getVehicle } from '../../utils/constants';
import { formatCurrency, formatDateTime, formatTime, initials } from '../../utils/format';
import { COMMISSION_RATE } from '../../config';
import { AppButton, Avatar, Card, Screen, Stars, StatusBadge } from '../common';

const CANCEL_REASONS = ['Customer not reachable', 'Customer asked to cancel', 'Vehicle / personal emergency', 'Pickup too far'];

const fmtDuration = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

// Opens Google Maps turn-by-turn navigation to the pickup point
// (by coordinates when the customer picked it on the map, otherwise by address).
const navigateTo = async (lat, lng, address) => {
  const target = lat != null && lng != null ? `${lat},${lng}` : encodeURIComponent(address || '');
  const nav = `google.navigation:q=${target}`;
  const web = `https://www.google.com/maps/dir/?api=1&destination=${target}`;
  try {
    await Linking.openURL(nav);
  } catch (e) {
    Linking.openURL(web);
  }
};

const TripDetail = ({ route, navigation }) => {
  const { id } = route.params;
  const { bookings, refresh } = useApp();
  const fromContext = bookings.find((b) => b.id === id);
  const [fetched, setFetched] = useState(null);
  const [busy, setBusy] = useState(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!fromContext) api.getBooking(id).then(setFetched).catch(() => setFetched(null));
  }, [id, fromContext]);

  const booking = fromContext || fetched;

  // Re-render every 30s so the trip timer stays current.
  useEffect(() => {
    if (booking?.status !== 'Ongoing') return undefined;
    const t = setInterval(() => setTick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, [booking?.status]);

  if (!booking) {
    return (
      <Screen title="Trip">
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </Screen>
    );
  }

  const run = async (key, fn, after) => {
    setBusy(key);
    try {
      await fn();
      await refresh();
      if (after) after();
    } catch (e) {
      Alert.alert('Could not update trip', e.message);
    } finally {
      setBusy(null);
    }
  };

  const vehicle = getVehicle(booking.vehicle_type);
  const start = new Date(booking.scheduled_time);
  const plannedEnd = new Date(start.getTime() + booking.duration_hours * 3600 * 1000);
  const earning = netEarning(booking.fare_amount);
  const commission = booking.fare_amount - earning;
  const color = statusColors[booking.status] || colors.primary;

  const stage =
    booking.status === 'Accepted'
      ? booking.arrived_at
        ? { icon: 'account-clock', title: 'Waiting for customer', text: 'Start the trip when the customer is ready.' }
        : { icon: 'map-marker-radius', title: 'Head to pickup', text: `Reach by ${formatTime(start)} — ${formatDateTime(start)}` }
      : booking.status === 'Ongoing'
      ? {
          icon: 'steering',
          title: 'Trip in progress',
          text: `${fmtDuration(Date.now() - new Date(booking.started_at).getTime())} driven · planned until ${formatTime(plannedEnd)}`,
        }
      : booking.status === 'Completed'
      ? booking.payment_status === 'Paid'
        ? { icon: 'check-circle', title: 'Trip completed', text: 'Payment received. Great job!' }
        : booking.payment_method === 'Cash'
        ? { icon: 'cash', title: 'Collect payment', text: `Collect ${formatCurrency(booking.fare_amount)} in cash from the customer.` }
        : { icon: 'timer-sand', title: 'Waiting for payment', text: `Customer is paying by ${booking.payment_method}.` }
      : { icon: 'close-circle-outline', title: 'Trip cancelled', text: booking.cancel_reason || 'This trip was cancelled.' };

  const cancel = () =>
    Alert.alert('Cancel trip?', 'Choose a reason. Frequent cancellations can lower your rating.', [
      ...CANCEL_REASONS.map((reason) => ({
        text: reason,
        onPress: () => run('cancel', () => api.cancelTrip(booking.id, reason)),
      })),
      { text: 'Keep trip', style: 'cancel' },
    ]);

  const confirmEnd = () =>
    Alert.alert('End trip?', 'Make sure the customer has been dropped back at the pickup point.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'End trip', onPress: () => run('complete', () => api.completeTrip(booking.id)) },
    ]);

  return (
    <Screen title={`Trip ${booking.id}`} right={<StatusBadge status={booking.status} />}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Stage */}
        <Card style={[styles.hero, { borderTopColor: color }]}>
          <View style={[styles.heroIcon, { backgroundColor: `${color}1f` }]}>
            <Icon name={stage.icon} size={30} color={color} />
          </View>
          <Text style={styles.heroTitle}>{stage.title}</Text>
          <Text style={styles.heroText}>{stage.text}</Text>
        </Card>

        {/* Customer */}
        <Card>
          <Text style={styles.cardLabel}>Customer</Text>
          <View style={styles.row}>
            <Avatar label={initials(booking.customer?.name)} size={50} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.name}>{booking.customer?.name}</Text>
              <Text style={styles.meta}>{booking.payment_method} · {vehicle.key}</Text>
            </View>
            {['Accepted', 'Ongoing'].includes(booking.status) && (
              <TouchableOpacity
                style={[styles.roundBtn, { backgroundColor: colors.success }]}
                onPress={() => Linking.openURL(`tel:${booking.customer?.phone}`)}
                accessibilityLabel={`Call ${booking.customer?.name}`}
              >
                <Icon name="phone" size={22} color={colors.white} />
              </TouchableOpacity>
            )}
          </View>
        </Card>

        {/* Place & time */}
        <Card>
          <Text style={styles.cardLabel}>Pickup & return point</Text>
          <View style={styles.row}>
            <Icon name="map-marker-radius" size={22} color={colors.success} />
            <Text style={styles.place}>{booking.pickup_address}</Text>
            {booking.status === 'Accepted' && (
              <TouchableOpacity
                style={[styles.roundBtn, { backgroundColor: colors.info }]}
                onPress={() => navigateTo(booking.pickup_lat, booking.pickup_lng, booking.pickup_address)}
                accessibilityLabel="Navigate to pickup"
              >
                <Icon name="navigation-variant" size={22} color={colors.white} />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.roundTrip}>Round trip — drop the customer back here at the end.</Text>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Icon name="calendar-clock" size={18} color={colors.muted} />
            <Text style={styles.infoText}>{formatDateTime(start)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="timer-outline" size={18} color={colors.muted} />
            <Text style={styles.infoText}>
              {booking.duration_hours} hrs booked · until {formatTime(plannedEnd)}
            </Text>
          </View>
        </Card>

        {/* Earnings */}
        <Card>
          <Text style={styles.cardLabel}>Earnings</Text>
          <View style={styles.payRow}>
            <Text style={styles.meta}>Fare ({booking.payment_method})</Text>
            <Text style={styles.payValue}>{formatCurrency(booking.fare_amount)}</Text>
          </View>
          <View style={styles.payRow}>
            <Text style={styles.meta}>Platform fee ({Math.round(COMMISSION_RATE * 100)}%)</Text>
            <Text style={styles.payValue}>− {formatCurrency(commission)}</Text>
          </View>
          <View style={[styles.payRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Your earning</Text>
            <Text style={styles.total}>{formatCurrency(earning)}</Text>
          </View>
          <View style={styles.payRow}>
            <Text style={styles.meta}>Payment status</Text>
            <StatusBadge status={booking.payment_status} type="payment" />
          </View>
        </Card>

        {booking.rating && (
          <Card>
            <Text style={styles.cardLabel}>Customer rating</Text>
            <Stars value={booking.rating.stars} size={22} />
            {booking.rating.comment ? <Text style={[styles.meta, { marginTop: 8 }]}>"{booking.rating.comment}"</Text> : null}
          </Card>
        )}

        {/* Actions */}
        <View style={{ gap: 10, marginTop: 4 }}>
          {booking.status === 'Accepted' && !booking.arrived_at && (
            <AppButton title="I've arrived" icon="map-marker-check" onPress={() => run('arrived', () => api.markArrived(booking.id))} loading={busy === 'arrived'} />
          )}
          {booking.status === 'Accepted' && booking.arrived_at && (
            <AppButton title="Start trip" icon="play-circle-outline" variant="success" onPress={() => run('start', () => api.startTrip(booking.id))} loading={busy === 'start'} />
          )}
          {booking.status === 'Ongoing' && (
            <AppButton title="End trip" icon="flag-checkered" variant="danger" onPress={confirmEnd} loading={busy === 'complete'} />
          )}
          {booking.status === 'Completed' && booking.payment_method === 'Cash' && booking.payment_status !== 'Paid' && (
            <AppButton
              title={`Cash collected · ${formatCurrency(booking.fare_amount)}`}
              icon="cash-check"
              variant="success"
              onPress={() => run('cash', () => api.collectCash(booking.id))}
              loading={busy === 'cash'}
            />
          )}
          {booking.status === 'Accepted' && (
            <AppButton title="Cancel trip" variant="outline" onPress={cancel} loading={busy === 'cancel'} />
          )}
          {['Completed', 'Cancelled'].includes(booking.status) && (
            <AppButton title="Back to home" variant="outline" icon="home-outline" onPress={() => navigation.navigate('Layout', { screen: 'Home' })} />
          )}
        </View>
      </ScrollView>
    </Screen>
  );
};

export default TripDetail;

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  hero: { alignItems: 'center', borderTopWidth: 4, paddingVertical: 20 },
  heroIcon: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  heroTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  heroText: { fontSize: 14, color: colors.muted, marginTop: 4, textAlign: 'center' },
  cardLabel: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', marginBottom: 12, letterSpacing: 0.5 },
  name: { fontSize: 17, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  roundBtn: { width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  place: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text, marginLeft: 10 },
  roundTrip: { fontSize: 12, color: colors.muted, marginTop: 6, marginLeft: 32 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 3 },
  infoText: { fontSize: 14, color: colors.text, marginLeft: 10 },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  payValue: { fontSize: 14, fontWeight: '600', color: colors.text },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, marginTop: 4, paddingTop: 10 },
  totalLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  total: { fontSize: 22, fontWeight: '800', color: colors.online },
});
