import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppButton, Screen } from '../common';
import { colors } from '../../theme';
import { VEHICLE_TYPES } from '../../utils/constants';
import { getCurrentUser } from '../../services/authUser';
import { useApp } from '../../context/AppContext';
import api from '../../services/api';

const Field = ({ label, icon, ...props }) => (
  <>
    <Text style={styles.label}>{label}</Text>
    <View style={[styles.inputBox, props.editable === false && { backgroundColor: colors.soft }]}>
      <Icon name={icon} size={20} color={colors.muted} />
      <TextInput placeholderTextColor={colors.muted} style={styles.input} {...props} />
    </View>
  </>
);

// New driver sign-up (Drivers table fields), also used from Account → Edit profile.
// The email is the login, so it is shown but can't be changed here.
const Register = ({ navigation, route }) => {
  const isEdit = route?.params?.mode === 'edit';
  const { driver, setDriver } = useApp();
  const [name, setName] = useState(driver?.name || '');
  const [phone, setPhone] = useState(String(driver?.phone || '').replace(/^\+91/, '').replace(/\D/g, ''));
  const [license, setLicense] = useState(driver?.license_number || '');
  const [experience, setExperience] = useState(driver?.experience_years != null ? String(driver.experience_years) : '');
  const [vehicleType, setVehicleType] = useState(driver?.vehicle_type || 'Four Wheeler');
  const [saving, setSaving] = useState(false);
  const email = driver?.email || getCurrentUser()?.email || '';

  const save = async () => {
    if (name.trim().length < 2) return Alert.alert('Name required', 'Please enter your full name as on your licence.');
    if (!/^[6-9]\d{9}$/.test(phone)) return Alert.alert('Mobile number required', 'Please enter a valid 10-digit mobile number. Customers use it to call you.');
    if (license.trim().length < 6) return Alert.alert('Licence number required', 'Please enter your driving licence number.');
    const years = Number(experience);
    if (experience === '' || Number.isNaN(years) || years < 0 || years > 50) {
      return Alert.alert('Experience required', 'Please enter your driving experience in years.');
    }
    setSaving(true);
    try {
      const profile = await api.saveProfile({
        name: name.trim(),
        phone: `+91${phone}`,
        license_number: license.trim().toUpperCase(),
        experience_years: years,
        vehicle_type: vehicleType,
      });
      setDriver(profile);
      if (isEdit) navigation.goBack();
      else navigation.reset({ index: 0, routes: [{ name: 'Documents' }] });
    } catch (e) {
      Alert.alert('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  };

  const form = (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {!isEdit && (
          <>
            <Text style={styles.step}>STEP 1 OF 2</Text>
            <Text style={styles.title}>Your driver profile</Text>
            <Text style={styles.subtitle}>Customers see your name, experience and rating when you accept a trip.</Text>
          </>
        )}

        <Field label="Full name *" icon="account-outline" value={name} onChangeText={setName} placeholder="As on your driving licence" autoCapitalize="words" />
        <Field
          label="Mobile number *"
          icon="phone-outline"
          value={phone}
          onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
          placeholder="10-digit number, e.g. 98765 43210"
          keyboardType="phone-pad"
          maxLength={10}
        />
        <Field label="Email (used to sign in)" icon="email-outline" value={email} editable={false} />
        <Field label="Driving licence number *" icon="card-account-details-outline" value={license} onChangeText={setLicense} placeholder="e.g. RJ14 20150023456" autoCapitalize="characters" />
        <Field
          label="Driving experience (years) *"
          icon="calendar-star"
          value={experience}
          onChangeText={(t) => setExperience(t.replace(/\D/g, '').slice(0, 2))}
          placeholder="e.g. 5"
          keyboardType="number-pad"
        />

        <Text style={styles.label}>What can you drive? *</Text>
        <View style={styles.grid}>
          {VEHICLE_TYPES.map((v) => {
            const selected = v.key === vehicleType;
            return (
              <TouchableOpacity
                key={v.key}
                style={[styles.vehicle, selected && styles.vehicleSelected]}
                onPress={() => setVehicleType(v.key)}
                accessibilityState={{ selected }}
              >
                <Icon name={v.icon} size={28} color={selected ? colors.white : colors.primary} />
                <Text style={[styles.vehicleText, selected && { color: colors.white }]}>{v.key}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <AppButton title={isEdit ? 'Save changes' : 'Continue to documents'} onPress={save} loading={saving} style={{ marginTop: 24 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );

  if (isEdit) return <Screen title="Edit profile">{form}</Screen>;
  return <SafeAreaView style={styles.safe}>{form}</SafeAreaView>;
};

export default Register;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  container: { padding: 24, paddingBottom: 32 },
  step: { fontSize: 12, fontWeight: '800', color: colors.online, letterSpacing: 1, marginTop: 8 },
  title: { fontSize: 26, fontWeight: '800', color: colors.navy, marginTop: 6 },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 6, marginBottom: 8, lineHeight: 20 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 8, marginTop: 16 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    backgroundColor: colors.white,
  },
  input: { flex: 1, fontSize: 16, color: colors.text, marginLeft: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  vehicle: {
    width: '48%',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: colors.white,
  },
  vehicleSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  vehicleText: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 6 },
});
