import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import api from '../../services/api';
import { useApp } from '../../context/AppContext';
import { colors } from '../../theme';
import { MIN_SALARY, SALARY_STEP, SHIFTS } from '../../utils/constants';
import { formatCurrency, formatDate, initials, timeAgo } from '../../utils/format';
import { AppButton, Avatar, Card, Chip, EmptyState, Screen, SectionTitle, StatusBadge } from '../common';

const PermanentJob = () => {
  const { driver, setDriver, hires, refresh } = useApp();
  const [open, setOpen] = useState(!!driver?.open_to_permanent);
  const [salary, setSalary] = useState(driver?.expected_salary || 15000);
  const [shift, setShift] = useState(driver?.preferred_shift || 'Day');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Hired (or another change from the server) switches the preference off.
  useEffect(() => {
    setOpen(!!driver?.open_to_permanent);
    if (driver?.expected_salary) setSalary(driver.expected_salary);
    if (driver?.preferred_shift) setShift(driver.preferred_shift);
  }, [driver?.open_to_permanent, driver?.expected_salary, driver?.preferred_shift]);

  const changed =
    open !== !!driver?.open_to_permanent ||
    (open && (salary !== driver?.expected_salary || shift !== driver?.preferred_shift));
  const hired = hires.find((h) => h.status === 'Accepted');
  const pending = hires.filter((h) => h.status === 'Requested');

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api.setPermanentPreference({ open_to_permanent: open, expected_salary: salary, preferred_shift: shift });
      setDriver(updated);
      await refresh();
      Alert.alert(
        open ? 'You are listed' : 'Removed from the list',
        open ? 'Customers looking for a permanent driver can now send you offers.' : 'Customers will no longer see you for permanent jobs.'
      );
    } catch (e) {
      Alert.alert('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  };

  const respond = (hire, accept) => {
    const run = async () => {
      setBusyId(hire.id);
      try {
        if (accept) await api.acceptHire(hire.id);
        else await api.declineHire(hire.id);
        await refresh();
      } catch (e) {
        Alert.alert(accept ? 'Could not accept' : 'Could not decline', e.message);
      } finally {
        setBusyId(null);
      }
    };
    if (!accept) return run();
    Alert.alert(
      'Accept this job?',
      `${hire.customer?.name} · ${formatCurrency(hire.monthly_salary)}/month. You will be removed from the permanent list.`,
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Accept job', onPress: run },
      ]
    );
  };

  const renderOffer = (h) => (
    <Card key={h.id}>
      <View style={styles.row}>
        <Avatar label={initials(h.customer?.name)} size={44} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.name}>{h.customer?.name || 'Customer'}</Text>
          <Text style={styles.meta}>
            {h.id} · {timeAgo(h.created_at)}
          </Text>
        </View>
        <StatusBadge status={h.status} />
      </View>
      <View style={styles.details}>
        <Text style={styles.salary}>{formatCurrency(h.monthly_salary)}/month</Text>
        <Text style={styles.line}>{h.shift} shift · joining {formatDate(h.start_date)}</Text>
        <Text style={styles.line}>{h.work_location}</Text>
        {h.notes ? <Text style={styles.note}>"{h.notes}"</Text> : null}
      </View>
      {h.status === 'Requested' && (
        <View style={styles.actions}>
          <AppButton title="Decline" variant="outline" style={{ flex: 1, marginRight: 8 }} loading={busyId === h.id} onPress={() => respond(h, false)} />
          <AppButton title="Accept" variant="success" style={{ flex: 1 }} loading={busyId === h.id} onPress={() => respond(h, true)} />
        </View>
      )}
      {h.status === 'Accepted' && h.customer?.phone ? (
        <TouchableOpacity style={styles.callBtn} onPress={() => Linking.openURL(`tel:${h.customer.phone}`)}>
          <Icon name="phone" size={18} color={colors.white} />
          <Text style={styles.callText}>Call {h.customer.name?.split(' ')[0]}</Text>
        </TouchableOpacity>
      ) : null}
    </Card>
  );

  return (
    <Screen title="Permanent job">
      <ScrollView contentContainerStyle={styles.container}>
        {hired && (
          <Card style={styles.hired}>
            <Icon name="briefcase-check" size={26} color={colors.success} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.name}>You have a permanent job</Text>
              <Text style={styles.meta}>
                {hired.customer?.name} · {formatCurrency(hired.monthly_salary)}/month from {formatDate(hired.start_date)}
              </Text>
            </View>
          </Card>
        )}

        <Card>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.name}>Looking for a permanent job</Text>
              <Text style={styles.meta}>Customers can see your profile and send monthly job offers.</Text>
            </View>
            <Switch value={open} onValueChange={setOpen} disabled={!driver?.is_verified} trackColor={{ true: colors.success }} />
          </View>
          {!driver?.is_verified && <Text style={styles.warn}>Get your documents verified to use this.</Text>}
        </Card>

        {open && (
          <>
            <Text style={styles.label}>Expected monthly salary</Text>
            <Card>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSalary((s) => Math.max(MIN_SALARY, s - SALARY_STEP))} accessibilityLabel="Decrease salary">
                  <Icon name="minus" size={22} color={colors.primary} />
                </TouchableOpacity>
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.bigSalary}>{formatCurrency(salary)}</Text>
                  <Text style={styles.meta}>per month</Text>
                </View>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setSalary((s) => s + SALARY_STEP)} accessibilityLabel="Increase salary">
                  <Icon name="plus" size={22} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </Card>

            <Text style={styles.label}>Preferred shift</Text>
            <View style={styles.wrap}>
              {SHIFTS.map((s) => (
                <Chip key={s.key} label={`${s.label} · ${s.hint}`} selected={shift === s.key} onPress={() => setShift(s.key)} />
              ))}
            </View>
          </>
        )}

        {changed && <AppButton title="Save" icon="content-save-outline" onPress={save} loading={saving} style={{ marginTop: 8 }} />}

        <SectionTitle>Job offers{pending.length ? ` (${pending.length} new)` : ''}</SectionTitle>
        {hires.length === 0 ? (
          <Card>
            <EmptyState
              icon="briefcase-search-outline"
              title="No offers yet"
              message={driver?.open_to_permanent ? 'Offers from customers will show up here.' : 'Turn on "Looking for a permanent job" to start getting offers.'}
            />
          </Card>
        ) : (
          hires.map(renderOffer)
        )}
      </ScrollView>
    </Screen>
  );
};

export default PermanentJob;

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  warn: { fontSize: 12, color: colors.warning, marginTop: 8 },
  label: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: 10, marginBottom: 10 },
  bigSalary: { fontSize: 26, fontWeight: '800', color: colors.primary },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center' },
  hired: { flexDirection: 'row', alignItems: 'center', borderLeftWidth: 5, borderLeftColor: colors.success },
  details: { marginTop: 12 },
  salary: { fontSize: 18, fontWeight: '800', color: colors.primary },
  line: { fontSize: 14, color: colors.text, marginTop: 3 },
  note: { fontSize: 13, color: colors.muted, marginTop: 6, fontStyle: 'italic' },
  actions: { flexDirection: 'row', marginTop: 14 },
  callBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success, borderRadius: 12, paddingVertical: 10, marginTop: 12 },
  callText: { color: colors.white, fontWeight: '700', marginLeft: 8 },
});
