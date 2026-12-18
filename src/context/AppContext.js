import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Geolocation from '@react-native-community/geolocation';
import api from '../services/api';
import { LocationContext } from '../components/LocationContext/LocationContext';
import { COMMISSION_RATE } from '../config';

// Holds the signed-in driver, their trips, the booking request currently
// offered to them, documents, ratings and notifications.
export const AppContext = createContext(null);

const isToday = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();
export const netEarning = (fare) => Math.round(Number(fare || 0) * (1 - COMMISSION_RATE));

export const AppProvider = ({ children }) => {
  const { location, setLocation } = useContext(LocationContext);
  const [driver, setDriver] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [request, setRequest] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [ratings, setRatings] = useState([]);
  const [hires, setHires] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const watchId = useRef(null);

  const refresh = useCallback(async () => {
    if (!driver) return;
    try {
      const [profile, b, r, docs, rt, n, h] = await Promise.all([
        api.getProfile(),
        api.getBookings(),
        api.getRequest(),
        api.getDocuments(),
        api.getRatings(),
        api.getNotifications(),
        api.getHires(),
      ]);
      if (profile) setDriver((prev) => (JSON.stringify(prev) === JSON.stringify(profile) ? prev : profile));
      setBookings(b || []);
      setRequest(r || null);
      setDocuments(docs || []);
      setRatings(rt || []);
      setNotifications(n || []);
      setHires(h || []);
    } catch (e) {
      console.warn('Refresh failed:', e.message);
    }
  }, [driver]);

  // Always call the latest refresh from long-lived subscriptions.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const driverId = driver?.id;
  useEffect(() => {
    if (!driverId) {
      setBookings([]);
      setRequest(null);
      setDocuments([]);
      setRatings([]);
      setHires([]);
      setNotifications([]);
      return undefined;
    }
    refreshRef.current();
    return api.subscribe(() => refreshRef.current());
  }, [driverId]);

  const online = driver?.availability_status === 'Online';

  // While online, share the driver's location so nearby customers can be matched.
  useEffect(() => {
    if (!online) {
      if (watchId.current != null) Geolocation.clearWatch(watchId.current);
      watchId.current = null;
      return undefined;
    }
    watchId.current = Geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setLocation({ latitude, longitude });
        api.updateLocation(latitude, longitude).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, distanceFilter: 50, interval: 15000, fastestInterval: 10000 }
    );
    return () => {
      if (watchId.current != null) Geolocation.clearWatch(watchId.current);
      watchId.current = null;
    };
  }, [online, setLocation]);

  const setOnline = useCallback(
    async (value) => {
      const coords = location?.latitude != null ? { lat: location.latitude, lng: location.longitude } : null;
      const updated = await api.setAvailability(value, coords);
      setDriver(updated);
      await refreshRef.current();
      return updated;
    },
    [location]
  );

  const value = useMemo(() => {
    const completedToday = bookings.filter((b) => b.status === 'Completed' && isToday(b.completed_at));
    const active =
      bookings.find((b) => b.status === 'Ongoing') ||
      bookings
        .filter((b) => b.status === 'Accepted')
        .sort((a, b) => new Date(a.scheduled_time) - new Date(b.scheduled_time))[0] ||
      null;
    return {
      driver,
      setDriver,
      bookings,
      request,
      documents,
      ratings,
      hires,
      pendingHires: hires.filter((h) => h.status === 'Requested'),
      notifications,
      refresh,
      online,
      setOnline,
      activeTrip: active,
      unreadCount: notifications.filter((n) => !n.is_read).length,
      todayStats: {
        trips: completedToday.length,
        earnings: completedToday.reduce((s, b) => s + netEarning(b.fare_amount), 0),
      },
      cashToCollect: bookings.filter((b) => b.status === 'Completed' && b.payment_method === 'Cash' && b.payment_status !== 'Paid'),
    };
  }, [driver, bookings, request, documents, ratings, hires, notifications, refresh, online, setOnline]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => useContext(AppContext);
