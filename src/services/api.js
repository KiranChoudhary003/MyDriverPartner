// ─────────────────────────────────────────────────────────────
// Single place every driver screen gets data from.
//
// USE_MOCK_API = true (src/config.js) → in-memory sample backend (mockDb.js).
// USE_MOCK_API = false → your REST API. Endpoints the driver app expects:
//
//   GET    /drivers/me                         → driver
//   PUT    /drivers/me                         { name, email, license_number, experience_years, vehicle_type } → driver
//   GET    /drivers/me/documents               → document[]
//   POST   /drivers/me/documents               multipart: document_type, file → document[]
//   POST   /drivers/me/submit-verification     → driver (verification_status: 'Under review')
//   PATCH  /drivers/me/availability            { availability_status: 'Online'|'Offline', lat, lng } → driver
//   PATCH  /drivers/me/location                { lat, lng } → ok
//   GET    /drivers/me/request                 → { id, expires_at, booking } | null   (booking offered to this driver)
//   POST   /requests/:id/accept                → booking
//   POST   /requests/:id/decline               → ok
//   GET    /drivers/me/bookings                → booking[]  (each with customer {name, phone} and rating)
//   GET    /bookings/:id                       → booking
//   PATCH  /bookings/:id/arrived               → booking
//   PATCH  /bookings/:id/start                 → booking (status Ongoing)
//   PATCH  /bookings/:id/complete              → booking (status Completed)
//   POST   /bookings/:id/cash-collected        → booking (payment_status Paid)
//   PATCH  /bookings/:id/cancel                { reason } → booking
//   PATCH  /drivers/me/permanent               { open_to_permanent, expected_salary, preferred_shift } → driver
//   GET    /drivers/me/hires                   → hire[]  (permanent job offers, each with customer {name, phone once accepted})
//   POST   /drivers/me/hires/:id/accept        → hire
//   POST   /drivers/me/hires/:id/decline      { reason } → hire
//   GET    /drivers/me/ratings                 → rating[]
//   GET    /drivers/me/payments                → payment[]
//   GET    /notifications                      → notification[]
//   PATCH  /notifications/:id/read  |  /notifications/read-all
//
// Every request sends "Authorization: Bearer <token>" from the signed-in driver.
// ─────────────────────────────────────────────────────────────
import axios from 'axios';
import { API_BASE_URL, POLL_INTERVAL, USE_MOCK_API } from '../config';
import { getCurrentUser, signOutUser } from './authUser';
import * as mock from './mockDb';
import { disablePush, enablePush } from '../web/push';

const http = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });

http.interceptors.request.use(async (config) => {
  const user = getCurrentUser();
  if (user) config.headers.Authorization = `Bearer ${await user.getIdToken()}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    // Web: a saved login the server no longer accepts → forget it, so the app shows Login.
    if (err.response?.status === 401 && getCurrentUser()) signOutUser();
    const message =
      err.response?.data?.message ||
      (err.code === 'ECONNABORTED' ? 'The server took too long to respond.' : null) ||
      (!err.response ? 'Cannot reach the server. Check your internet connection.' : err.message);
    return Promise.reject(new Error(message));
  }
);

const data = (promise) => promise.then((res) => res.data);
const M = USE_MOCK_API;

const api = {
  // ── profile ──
  getProfile: () => (M ? mock.getProfile(getCurrentUser()) : data(http.get('/drivers/me'))),
  saveProfile: (profile) => (M ? mock.saveProfile(getCurrentUser(), profile) : data(http.put('/drivers/me', profile))),

  // ── documents ──
  getDocuments: () => (M ? mock.getDocuments() : data(http.get('/drivers/me/documents'))),
  uploadDocument: (documentType, file) => {
    if (M) return mock.uploadDocument(documentType, file);
    const form = new FormData();
    form.append('document_type', documentType);
    form.append('file', { uri: file.uri, name: file.name, type: file.type });
    return data(
      http.post('/drivers/me/documents', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        transformRequest: (body) => body, // let React Native send the FormData as-is
      })
    );
  },
  submitForVerification: (requiredTypes) =>
    M ? mock.submitForVerification(requiredTypes) : data(http.post('/drivers/me/submit-verification')),

  // ── availability ──
  setAvailability: (online, coords) =>
    M
      ? mock.setAvailability(online, coords)
      : data(
          http.patch('/drivers/me/availability', {
            availability_status: online ? 'Online' : 'Offline',
            lat: coords?.lat,
            lng: coords?.lng,
          })
        ),
  updateLocation: (lat, lng) => (M ? mock.updateLocation(lat, lng) : data(http.patch('/drivers/me/location', { lat, lng }))),

  // ── booking requests ──
  getRequest: () => (M ? mock.getRequest() : data(http.get('/drivers/me/request'))),
  acceptRequest: (id) => (M ? mock.acceptRequest(id) : data(http.post(`/requests/${id}/accept`))),
  declineRequest: (id) => (M ? mock.declineRequest(id) : data(http.post(`/requests/${id}/decline`))),

  // ── trips ──
  getBookings: () => (M ? mock.getBookings() : data(http.get('/drivers/me/bookings'))),
  getBooking: (id) => (M ? mock.getBooking(id) : data(http.get(`/bookings/${id}`))),
  markArrived: (id) => (M ? mock.markArrived(id) : data(http.patch(`/bookings/${id}/arrived`))),
  startTrip: (id) => (M ? mock.startTrip(id) : data(http.patch(`/bookings/${id}/start`))),
  completeTrip: (id) => (M ? mock.completeTrip(id) : data(http.patch(`/bookings/${id}/complete`))),
  collectCash: (id) => (M ? mock.collectCash(id) : data(http.post(`/bookings/${id}/cash-collected`))),
  cancelTrip: (id, reason) => (M ? mock.cancelTrip(id, reason) : data(http.patch(`/bookings/${id}/cancel`, { reason }))),

  // ── permanent job (monthly hire offers from customers) ──
  setPermanentPreference: (pref) =>
    M ? mock.setPermanentPreference(pref) : data(http.patch('/drivers/me/permanent', pref)),
  getHires: () => (M ? mock.getHires() : data(http.get('/drivers/me/hires'))),
  acceptHire: (id) => (M ? mock.acceptHire(id) : data(http.post(`/drivers/me/hires/${id}/accept`))),
  declineHire: (id, reason) => (M ? mock.declineHire(id, reason) : data(http.post(`/drivers/me/hires/${id}/decline`, { reason }))),

  // ── ratings, payments, notifications ──
  getRatings: () => (M ? mock.getRatings() : data(http.get('/drivers/me/ratings'))),
  getPayments: () => (M ? mock.getPayments() : data(http.get('/drivers/me/payments'))),
  getNotifications: () => (M ? mock.getNotifications() : data(http.get('/notifications'))),
  markNotificationRead: (id) =>
    M
      ? mock.markNotificationRead(id)
      : data(http.patch(id == null ? '/notifications/read-all' : `/notifications/${id}/read`)),

  // Calls onChange whenever data may have changed. Returns an unsubscribe function.
  subscribe: (onChange) => {
    if (M) return mock.subscribe(onChange);
    const timer = setInterval(onChange, POLL_INTERVAL);
    // A push notification arrived while the app is open (web/push.js): refresh now.
    const onPush = () => onChange();
    window.addEventListener('mydriver:push', onPush);
    return () => {
      clearInterval(timer);
      window.removeEventListener('mydriver:push', onPush);
    };
  },

  // ── push notifications (Firebase Cloud Messaging) ──
  // Registers this device with the backend; ask=true also opens the browser's permission pop-up (from a tap).
  enablePush: (ask = false) => (M || !getCurrentUser() ? Promise.resolve(null) : enablePush((token) => http.post('/push/tokens', { token, platform: 'web' }), { ask })),

  signOut: async () => {
    if (M) mock.clearSession();
    else {
      await http.patch('/drivers/me/availability', { availability_status: 'Offline' }).catch(() => {});
      await disablePush((token) => http.delete('/push/tokens', { data: { token } }));
    }
    await signOutUser();
  },
};

export default api;
