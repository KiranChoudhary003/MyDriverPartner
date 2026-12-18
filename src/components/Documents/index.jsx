import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppButton, Card, Screen } from '../common';
import { colors } from '../../theme';
import { REQUIRED_DOCUMENTS } from '../../utils/constants';
import { formatDateTime } from '../../utils/format';
import { useApp } from '../../context/AppContext';
import api from '../../services/api';

const STATUS_STYLE = {
  Uploaded: { color: colors.info, icon: 'cloud-check-outline' },
  'Under review': { color: colors.warning, icon: 'progress-clock' },
  Verified: { color: colors.success, icon: 'check-decagram' },
  Rejected: { color: colors.danger, icon: 'close-octagon-outline' },
};

// Driver Documents: upload each required document, then submit for the admin to verify.
const Documents = ({ navigation, route }) => {
  const fromAccount = route?.params?.from === 'account';
  const { driver, setDriver, documents, refresh } = useApp();
  const [busyType, setBusyType] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const status = driver?.verification_status || 'Not submitted';
  const locked = status === 'Under review' || status === 'Verified';
  const docFor = (type) => documents.find((d) => d.document_type === type);
  const uploadedCount = REQUIRED_DOCUMENTS.filter((d) => docFor(d.type)).length;
  const allUploaded = uploadedCount === REQUIRED_DOCUMENTS.length;

  const upload = async (type, source) => {
    const options = { mediaType: 'photo', quality: 0.7, maxWidth: 1600, maxHeight: 1600, saveToPhotos: false };
    const result = source === 'camera' ? await launchCamera(options) : await launchImageLibrary(options);
    if (result.didCancel) return;
    if (result.errorCode) {
      Alert.alert('Could not open', result.errorMessage || result.errorCode);
      return;
    }
    const asset = result.assets?.[0];
    if (!asset?.uri) return;
    setBusyType(type);
    try {
      await api.uploadDocument(type, {
        uri: asset.uri,
        name: asset.fileName || `${type.replace(/\s/g, '_')}.jpg`,
        type: asset.type || 'image/jpeg',
      });
      await refresh();
    } catch (e) {
      Alert.alert('Upload failed', e.message);
    } finally {
      setBusyType(null);
    }
  };

  const choose = (type) =>
    Alert.alert(type, 'Add a clear photo of this document', [
      { text: 'Take photo', onPress: () => upload(type, 'camera') },
      { text: 'Choose from gallery', onPress: () => upload(type, 'gallery') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const submit = async () => {
    setSubmitting(true);
    try {
      const updated = await api.submitForVerification(REQUIRED_DOCUMENTS.map((d) => d.type));
      setDriver(updated);
      await refresh();
    } catch (e) {
      Alert.alert('Cannot submit yet', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const banner = {
    'Not submitted': { icon: 'file-upload-outline', color: colors.primary, title: `Upload your documents (${uploadedCount}/${REQUIRED_DOCUMENTS.length})`, text: 'All four are needed before you can go online.' },
    'Under review': { icon: 'progress-clock', color: colors.warning, title: 'Documents under review', text: 'Our team usually verifies documents within 24 hours. We will notify you.' },
    Verified: { icon: 'check-decagram', color: colors.success, title: 'You are verified', text: 'You can go online and start accepting bookings.' },
    Rejected: { icon: 'alert-circle-outline', color: colors.danger, title: 'Some documents were rejected', text: 'Please re-upload them and submit again.' },
  }[status];

  const content = (
    <ScrollView contentContainerStyle={styles.container}>
      {!fromAccount && (
        <>
          <Text style={styles.step}>STEP 2 OF 2</Text>
          <Text style={styles.title}>Verify your documents</Text>
        </>
      )}

      <Card style={[styles.banner, { borderLeftColor: banner.color }]}>
        <Icon name={banner.icon} size={28} color={banner.color} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.bannerTitle}>{banner.title}</Text>
          <Text style={styles.bannerText}>{banner.text}</Text>
        </View>
        {status === 'Under review' ? <ActivityIndicator color={colors.warning} /> : null}
      </Card>

      {REQUIRED_DOCUMENTS.map((d) => {
        const doc = docFor(d.type);
        const st = doc ? STATUS_STYLE[doc.status] || STATUS_STYLE.Uploaded : null;
        return (
          <Card key={d.type} style={styles.docRow}>
            {doc?.document_url && !/\.pdf($|\?)/i.test(doc.document_url) ? (
              <Image source={{ uri: doc.document_url }} style={styles.thumb} />
            ) : (
              <View style={styles.docIcon}>
                <Icon name={d.icon} size={26} color={colors.primary} />
              </View>
            )}
            <View style={{ flex: 1, marginHorizontal: 12 }}>
              <Text style={styles.docTitle}>{d.type}</Text>
              {doc ? (
                <View style={styles.statusRow}>
                  <Icon name={st.icon} size={14} color={st.color} />
                  <Text style={[styles.docStatus, { color: st.color }]}>
                    {doc.status} · {formatDateTime(doc.uploaded_at)}
                  </Text>
                </View>
              ) : (
                <Text style={styles.docHint}>{d.hint}</Text>
              )}
            </View>
            {busyType === d.type ? (
              <ActivityIndicator color={colors.primary} />
            ) : !locked ? (
              <TouchableOpacity style={styles.uploadBtn} onPress={() => choose(d.type)} accessibilityLabel={`Upload ${d.type}`}>
                <Text style={styles.uploadText}>{doc ? 'Change' : 'Upload'}</Text>
              </TouchableOpacity>
            ) : null}
          </Card>
        );
      })}

      {status === 'Verified' ? (
        !fromAccount && (
          <AppButton
            title="Start driving"
            icon="steering"
            variant="success"
            onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Layout' }] })}
            style={{ marginTop: 8 }}
          />
        )
      ) : status !== 'Under review' ? (
        <AppButton title="Submit for verification" onPress={submit} loading={submitting} disabled={!allUploaded} style={{ marginTop: 8 }} />
      ) : null}
    </ScrollView>
  );

  if (fromAccount) return <Screen title="My documents">{content}</Screen>;
  return <SafeAreaView style={styles.safe}>{content}</SafeAreaView>;
};

export default Documents;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 16, paddingBottom: 32 },
  step: { fontSize: 12, fontWeight: '800', color: colors.online, letterSpacing: 1, marginTop: 16 },
  title: { fontSize: 26, fontWeight: '800', color: colors.navy, marginTop: 6, marginBottom: 14 },
  banner: { flexDirection: 'row', alignItems: 'center', borderLeftWidth: 5 },
  bannerTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  bannerText: { fontSize: 13, color: colors.muted, marginTop: 3, lineHeight: 18 },
  docRow: { flexDirection: 'row', alignItems: 'center' },
  docIcon: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center' },
  thumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.soft },
  docTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  docHint: { fontSize: 12, color: colors.muted, marginTop: 3 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  docStatus: { fontSize: 12, fontWeight: '600', marginLeft: 4 },
  uploadBtn: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  uploadText: { color: colors.white, fontWeight: '700', fontSize: 13 },
});
