import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { netEarning, useApp } from '../../context/AppContext';
import { colors } from '../../theme';
import { COMMISSION_RATE } from '../../config';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { Card, EmptyState, SectionTitle } from '../common';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const PERIODS = [
  { key: 'today', label: 'Today', days: 1 },
  { key: 'week', label: 'This week', days: 7 },
  { key: 'all', label: 'All time', days: null },
];

const Earnings = () => {
  const navigation = useNavigation();
  const { bookings } = useApp();
  const [period, setPeriod] = useState('week');

  const completed = useMemo(
    () => bookings.filter((b) => b.status === 'Completed').sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at)),
    [bookings]
  );

  const { days } = PERIODS.find((p) => p.key === period);
  const from = days ? startOfDay(Date.now() - (days - 1) * 86400000) : null;
  const inPeriod = completed.filter((b) => !from || new Date(b.completed_at) >= from);
  const fares = inPeriod.reduce((s, b) => s + Number(b.fare_amount), 0);
  const net = inPeriod.reduce((s, b) => s + netEarning(b.fare_amount), 0);
  const hours = inPeriod.reduce((s, b) => s + Number(b.duration_hours || 0), 0);
  const cash = inPeriod.filter((b) => b.payment_method === 'Cash').reduce((s, b) => s + netEarning(b.fare_amount), 0);

  // Last 7 days, for the bar chart.
  const week = useMemo(() => {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = startOfDay(Date.now() - i * 86400000);
      const total = completed
        .filter((b) => startOfDay(b.completed_at).getTime() === d.getTime())
        .reduce((s, b) => s + netEarning(b.fare_amount), 0);
      out.push({ label: i === 0 ? 'Today' : DAY[d.getDay()], total });
    }
    return out;
  }, [completed]);
  const max = Math.max(1, ...week.map((w) => w.total));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.tabs}>
        {PERIODS.map((p) => (
          <TouchableOpacity key={p.key} style={[styles.tab, period === p.key && styles.tabActive]} onPress={() => setPeriod(p.key)}>
            <Text style={[styles.tabText, period === p.key && styles.tabTextActive]}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Card style={styles.hero}>
        <Text style={styles.heroLabel}>Your earnings</Text>
        <Text style={styles.heroValue}>{formatCurrency(net)}</Text>
        <View style={styles.heroRow}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{inPeriod.length}</Text>
            <Text style={styles.heroStatLabel}>Trips</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{hours}</Text>
            <Text style={styles.heroStatLabel}>Hours driven</Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{formatCurrency(cash)}</Text>
            <Text style={styles.heroStatLabel}>Earned in cash</Text>
          </View>
        </View>
      </Card>

      <SectionTitle>Last 7 days</SectionTitle>
      <Card>
        <View style={styles.chart}>
          {week.map((w) => (
            <View key={w.label} style={styles.barCol}>
              <Text style={styles.barValue}>{w.total ? `₹${w.total}` : ''}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { height: `${(w.total / max) * 100}%` }, w.label === 'Today' && { backgroundColor: colors.online }]} />
              </View>
              <Text style={styles.barLabel}>{w.label}</Text>
            </View>
          ))}
        </View>
      </Card>

      <SectionTitle>Breakdown</SectionTitle>
      <Card>
        <View style={styles.row}>
          <Text style={styles.muted}>Total fares</Text>
          <Text style={styles.value}>{formatCurrency(fares)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.muted}>Platform fee ({Math.round(COMMISSION_RATE * 100)}%)</Text>
          <Text style={styles.value}>− {formatCurrency(fares - net)}</Text>
        </View>
        <View style={[styles.row, styles.totalRow]}>
          <Text style={styles.totalLabel}>Your earnings</Text>
          <Text style={styles.total}>{formatCurrency(net)}</Text>
        </View>
      </Card>

      <SectionTitle>Trips</SectionTitle>
      {inPeriod.length === 0 ? (
        <Card>
          <EmptyState icon="wallet-outline" title="No earnings yet" message="Completed trips and what you earned from them will show here." />
        </Card>
      ) : (
        inPeriod.map((b) => (
          <TouchableOpacity key={b.id} onPress={() => navigation.navigate('TripDetail', { id: b.id })}>
            <Card style={styles.tripRow}>
              <View style={styles.tripIcon}>
                <Icon name={b.payment_method === 'Cash' ? 'cash' : b.payment_method === 'UPI' ? 'qrcode-scan' : 'credit-card-outline'} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tripTitle}>{b.customer?.name} · {b.duration_hours} hrs</Text>
                <Text style={styles.tripSub}>{b.id} · {formatDateTime(b.completed_at)}</Text>
              </View>
              <Text style={styles.tripAmount}>+{formatCurrency(netEarning(b.fare_amount))}</Text>
            </Card>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
};

export default Earnings;

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 24 },
  tabs: { flexDirection: 'row', backgroundColor: colors.soft, borderRadius: 12, padding: 4, marginBottom: 14 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: colors.white },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  tabTextActive: { color: colors.primary, fontWeight: '800' },
  hero: { backgroundColor: colors.primary },
  heroLabel: { color: colors.soft, fontSize: 13 },
  heroValue: { color: colors.white, fontSize: 34, fontWeight: '800', marginTop: 4 },
  heroRow: { flexDirection: 'row', marginTop: 14 },
  heroStat: { flex: 1 },
  heroStatValue: { color: colors.white, fontSize: 16, fontWeight: '800' },
  heroStatLabel: { color: colors.soft, fontSize: 11, marginTop: 2 },
  chart: { flexDirection: 'row', height: 170, alignItems: 'flex-end', justifyContent: 'space-between' },
  barCol: { flex: 1, alignItems: 'center', height: '100%' },
  barValue: { fontSize: 9, color: colors.muted, height: 14 },
  barTrack: { flex: 1, width: 18, justifyContent: 'flex-end', backgroundColor: colors.soft, borderRadius: 6, overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: colors.primary, borderRadius: 6 },
  barLabel: { fontSize: 11, color: colors.muted, marginTop: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  muted: { fontSize: 14, color: colors.muted },
  value: { fontSize: 14, fontWeight: '600', color: colors.text },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, marginTop: 4, paddingTop: 10 },
  totalLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  total: { fontSize: 18, fontWeight: '800', color: colors.online },
  tripRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  tripIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  tripTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  tripSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  tripAmount: { fontSize: 15, fontWeight: '800', color: colors.online },
});
