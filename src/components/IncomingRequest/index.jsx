import React, { useEffect, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import api from '../../services/api';
import { netEarning, useApp } from '../../context/AppContext';
import { colors } from '../../theme';
import { getVehicle } from '../../utils/constants';
import { formatCurrency, formatDateTime, formatTime } from '../../utils/format';
import { AppButton } from '../common';
import { REQUEST_TIMEOUT } from '../../config';

const secondsLeft = (expiresAt) => Math.max(0, Math.round((new Date(expiresAt).getTime() - Date.now()) / 1000));

// Pops up whenever a customer's booking is offered to this driver.
const IncomingRequest = () => {
  const navigation = useNavigation();
  const { request, refresh } = useApp();
  const [left, setLeft] = useState(REQUEST_TIMEOUT);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (!request) return undefined;
    setLeft(secondsLeft(request.expires_at));
    const t = setInterval(() => setLeft(secondsLeft(request.expires_at)), 1000);
    return () => clearInterval(t);
  }, [request]);

  if (!request) return null;
  const b = request.booking;
  const vehicle = getVehicle(b.vehicle_type);
  const isNow = new Date(b.scheduled_time).getTime() - Date.now() < 15 * 60 * 1000;
  const end = new Date(new Date(b.scheduled_time).getTime() + b.duration_hours * 3600 * 1000);

  const accept = async () => {
    setBusy('accept');
    try {
      const booking = await api.acceptRequest(request.id);
      await refresh();
      navigation.navigate('TripDetail', { id: booking.id });
    } catch (e) {
      Alert.alert('Not available', e.message);
      refresh();
    } finally {
      setBusy(null);
    }
  };

  const decline = async () => {
    setBusy('decline');
    try {
      await api.declineRequest(request.id);
      await refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={decline}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.topRow}>
            <View style={styles.newBadge}>
              <Icon name="bell-ring" size={16} color={colors.white} />
              <Text style={styles.newText}>New booking request</Text>
            </View>
            <View style={[styles.timer, left <= 10 && { borderColor: colors.danger }]}>
              <Text style={[styles.timerText, left <= 10 && { color: colors.danger }]}>{left}s</Text>
            </View>
          </View>

          <Text style={styles.earn}>{formatCurrency(netEarning(b.fare_amount))}</Text>
          <Text style={styles.earnLabel}>
            your earning · fare {formatCurrency(b.fare_amount)} · {b.payment_method}
          </Text>

          <View style={styles.infoRow}>
            <Icon name="map-marker-radius" size={22} color={colors.success} />
            <View style={styles.infoBody}>
              <Text style={styles.infoTitle} numberOfLines={2}>{b.pickup_address}</Text>
              <Text style={styles.infoSub}>
                {b.distance_km != null ? `${b.distance_km.toFixed(1)} km away · ` : ''}round trip, ends here
              </Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Icon name="clock-outline" size={22} color={colors.primary} />
            <View style={styles.infoBody}>
              <Text style={styles.infoTitle}>{isNow ? 'Now' : formatDateTime(b.scheduled_time)}</Text>
              <Text style={styles.infoSub}>
                {b.duration_hours} hrs · until {formatTime(end)}
              </Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Icon name={vehicle.icon} size={22} color={colors.primary} />
            <View style={styles.infoBody}>
              <Text style={styles.infoTitle}>{b.customer?.name}</Text>
              <Text style={styles.infoSub}>{vehicle.key}</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.declineBtn} onPress={decline} disabled={!!busy} accessibilityLabel="Decline request">
              <Icon name="close" size={22} color={colors.danger} />
              <Text style={styles.declineText}>Decline</Text>
            </TouchableOpacity>
            <AppButton title="Accept" icon="check" variant="success" onPress={accept} loading={busy === 'accept'} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default IncomingRequest;

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  newBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.online, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  newText: { color: colors.white, fontWeight: '800', marginLeft: 6, fontSize: 13 },
  timer: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.online, justifyContent: 'center', alignItems: 'center' },
  timerText: { fontSize: 16, fontWeight: '800', color: colors.online },
  earn: { fontSize: 36, fontWeight: '800', color: colors.text, marginTop: 14 },
  earnLabel: { fontSize: 13, color: colors.muted, marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  infoBody: { flex: 1, marginLeft: 12 },
  infoTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  infoSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  declineBtn: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  declineText: { color: colors.danger, fontWeight: '700', fontSize: 15, marginLeft: 4 },
});
