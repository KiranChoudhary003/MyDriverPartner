import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../context/AppContext';
import { colors } from '../../theme';
import { initials, timeAgo } from '../../utils/format';
import { Avatar, Card, EmptyState, Screen, Stars } from '../common';

// Ratings customers gave this driver (Ratings table).
const Reviews = () => {
  const { driver, ratings } = useApp();
  const counts = [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: ratings.filter((r) => r.stars === s).length }));
  const maxCount = Math.max(1, ...counts.map((c) => c.count));

  return (
    <Screen title="Ratings & reviews">
      <FlatList
        data={ratings}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Card style={styles.summary}>
            <View style={{ alignItems: 'center', marginRight: 20 }}>
              <Text style={styles.big}>{Number(driver?.rating || 5).toFixed(1)}</Text>
              <Stars value={driver?.rating || 5} size={16} />
              <Text style={styles.meta}>{ratings.length} rating{ratings.length === 1 ? '' : 's'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              {counts.map((c) => (
                <View key={c.stars} style={styles.barRow}>
                  <Text style={styles.barLabel}>{c.stars}★</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.bar, { width: `${(c.count / maxCount) * 100}%` }]} />
                  </View>
                  <Text style={styles.barCount}>{c.count}</Text>
                </View>
              ))}
            </View>
          </Card>
        }
        renderItem={({ item }) => (
          <Card style={styles.review}>
            <Avatar label={initials(item.customer_name)} size={40} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={styles.reviewHead}>
                <Text style={styles.reviewName}>{item.customer_name || 'Customer'}</Text>
                <Text style={styles.meta}>{timeAgo(item.created_at)}</Text>
              </View>
              <Stars value={item.stars} size={14} />
              {item.comment ? <Text style={styles.comment}>{item.comment}</Text> : null}
              <Text style={styles.meta}>Trip {item.booking_id}</Text>
            </View>
          </Card>
        )}
        ListEmptyComponent={<EmptyState icon="star-outline" title="No ratings yet" message="Customers can rate you after each completed trip." />}
      />
    </Screen>
  );
};

export default Reviews;

const styles = StyleSheet.create({
  list: { padding: 16, flexGrow: 1 },
  summary: { flexDirection: 'row', alignItems: 'center' },
  big: { fontSize: 40, fontWeight: '800', color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 3 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 2 },
  barLabel: { width: 26, fontSize: 12, color: colors.muted },
  barTrack: { flex: 1, height: 8, backgroundColor: colors.soft, borderRadius: 4, overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: colors.star },
  barCount: { width: 22, textAlign: 'right', fontSize: 12, color: colors.muted },
  review: { flexDirection: 'row' },
  reviewHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  reviewName: { fontSize: 15, fontWeight: '700', color: colors.text },
  comment: { fontSize: 14, color: colors.text, marginTop: 6, lineHeight: 20 },
});
