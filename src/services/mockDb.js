// ─────────────────────────────────────────────────────────────
// In-memory sample backend for the driver app (USE_MOCK_API = true).
//
// Field names follow the database design (drivers, driver_documents,
// bookings, payments, ratings, notifications). Statuses match the
// admin panel and user app: Pending → Accepted → Ongoing → Completed / Cancelled.
//
// It also simulates the other side of the platform so the app can be
// tried alone: the admin approving documents, customers sending booking
// requests while the driver is online, paying online, and rating the trip.
// Data resets when the app restarts.
// ─────────────────────────────────────────────────────────────
import { calcFare, DURATIONS } from '../utils/constants';
import { haversineKm } from '../utils/format';
import { REQUEST_TIMEOUT } from '../config';

// Seconds for simulated events (shortened in tests).
export const SIMULATION = {
  approveAfter: 5, // admin verifies documents
  requestEvery: [6, 10], // a new booking request arrives (min, max)
  onlinePaymentAfter: 2, // customer pays by UPI/Card after the trip
  ratingAfter: 4, // customer rates the trip after paying
  hireOfferAfter: 8, // a customer sends a permanent job offer
};

const JAIPUR = { lat: 26.9124, lng: 75.7873 };
const now = () => new Date().toISOString();
const delay = (value, ms = 200) => new Promise((resolve) => setTimeout(() => resolve(value), ms));
const clone = (v) => JSON.parse(JSON.stringify(v));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const rand = (min, max) => min + Math.random() * (max - min);

// Sample customers — the first three match the admin panel's sample bookings.
const CUSTOMERS = [
  { id: 'u1', name: 'Ritika Sharma', phone: '9876501234' },
  { id: 'u2', name: 'Rahul Verma', phone: '9829011122' },
  { id: 'u3', name: 'Sneha Joshi', phone: '9414033344' },
  { id: 'u4', name: 'Arjun Mehta', phone: '9001255667' },
  { id: 'u5', name: 'Priya Singh', phone: '9785098765' },
  { id: 'u6', name: 'Vikram Rathore', phone: '9660123456' },
];
const PLACES = [
  'Vaishali Nagar, Jaipur',
  'Malviya Nagar, Jaipur',
  'C-Scheme, Jaipur',
  'Mansarovar, Jaipur',
  'Raja Park, Jaipur',
  'Bani Park, Jaipur',
  'Jagatpura, Jaipur',
  'Tonk Road, Jaipur',
  'Gopalpura, Jaipur',
  'MI Road, Jaipur',
];
const REVIEWS = ['Very polite and on time', 'Safe driving, thank you!', 'Knew all the routes', 'Great experience', 'Smooth ride, would book again'];

const db = {
  driver: null,
  documents: [],
  request: null, // the booking request currently offered to the driver
  bookings: [],
  hires: [], // permanent job offers from customers
  payments: [],
  ratings: [],
  notifications: [],
  origin: JAIPUR,
  seq: { booking: 500, hire: 0, document: 1, payment: 1, rating: 1, notification: 1, request: 1 },
};
const timers = { request: null, expire: null, hire: null };

// ── change listeners ──
const listeners = new Set();
export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = () => listeners.forEach((fn) => fn());

const notify = (message, type = 'Info') => {
  db.notifications.unshift({
    id: db.seq.notification++,
    user_id: null,
    driver_id: db.driver?.id ?? null,
    message,
    type,
    is_read: false,
    created_at: now(),
  });
};

const findBooking = (id) => {
  const b = db.bookings.find((x) => x.id === id);
  if (!b) throw new Error('Booking not found');
  return b;
};
const withRating = (b) => ({ ...b, rating: db.ratings.find((r) => r.booking_id === b.id) || null });

// ───────────────────────── profile ─────────────────────────
export const getProfile = (session) => {
  if (db.driver && session && db.driver.email !== session.email) return delay(null);
  return delay(db.driver ? clone(db.driver) : null);
};

export const saveProfile = (session, data) => {
  const isNew = !db.driver;
  db.driver = {
    ...(db.driver || {
      id: session?.uid || 'driver-local',
      email: session?.email || '',
      rating: 5.0,
      is_verified: false,
      verification_status: 'Not submitted',
      availability_status: 'Offline',
      open_to_permanent: false,
      expected_salary: null,
      preferred_shift: null,
      current_lat: null,
      current_lng: null,
      created_at: now(),
    }),
    name: data.name,
    phone: data.phone || db.driver?.phone || '',
    license_number: data.license_number,
    experience_years: Number(data.experience_years) || 0,
    vehicle_type: data.vehicle_type,
  };
  if (isNew) notify(`Welcome to MyDriver Partner, ${data.name.split(' ')[0]}! Upload your documents to start driving.`);
  emit();
  return delay(clone(db.driver));
};

// Logging out just takes the driver offline; their profile stays (like a real backend),
// so logging back in with the same number skips registration.
export const clearSession = () => {
  goOfflineTimers();
  db.request = null;
  if (db.driver) db.driver.availability_status = 'Offline';
  emit();
};

// ───────────────────────── documents ─────────────────────────
export const getDocuments = () => delay(clone(db.documents));

export const uploadDocument = (document_type, file) => {
  if (!db.driver) return Promise.reject(new Error('Please complete your profile first.'));
  db.documents = db.documents.filter((d) => d.document_type !== document_type);
  db.documents.push({
    id: db.seq.document++,
    driver_id: db.driver.id,
    document_type,
    document_url: file.uri,
    file_name: file.name,
    status: 'Uploaded',
    uploaded_at: now(),
  });
  if (db.driver.verification_status === 'Rejected') db.driver.verification_status = 'Not submitted';
  emit();
  return delay(clone(db.documents), 500);
};

export const submitForVerification = (requiredTypes) => {
  const missing = requiredTypes.filter((t) => !db.documents.some((d) => d.document_type === t));
  if (missing.length) return Promise.reject(new Error(`Please upload: ${missing.join(', ')}`));
  db.driver.verification_status = 'Under review';
  db.documents.forEach((d) => (d.status = 'Under review'));
  notify('Documents submitted. Our team will verify them shortly.', 'Info');
  emit();
  // Simulates the admin verifying the driver in the admin panel.
  setTimeout(() => {
    if (!db.driver || db.driver.verification_status !== 'Under review') return;
    db.driver.verification_status = 'Verified';
    db.driver.is_verified = true;
    db.documents.forEach((d) => (d.status = 'Verified'));
    notify('Your documents are verified. Go online to start receiving bookings!', 'Info');
    emit();
  }, SIMULATION.approveAfter * 1000);
  return delay(clone(db.driver));
};

// ───────────────────────── availability & requests ─────────────────────────
const goOfflineTimers = () => {
  clearTimeout(timers.request);
  clearTimeout(timers.expire);
  timers.request = null;
  timers.expire = null;
};

const hasBusyTrip = () =>
  db.bookings.some(
    (b) =>
      b.status === 'Ongoing' ||
      (b.status === 'Accepted' && new Date(b.scheduled_time).getTime() - Date.now() < 30 * 60 * 1000)
  );

// Simulates a customer nearby booking a driver.
const scheduleNextRequest = () => {
  clearTimeout(timers.request);
  if (!db.driver || db.driver.availability_status !== 'Online' || db.request || hasBusyTrip()) return;
  const [min, max] = SIMULATION.requestEvery;
  timers.request = setTimeout(() => {
    if (!db.driver || db.driver.availability_status !== 'Online' || db.request || hasBusyTrip()) return;
    const customer = pick(CUSTOMERS);
    const lat = db.origin.lat + rand(-0.03, 0.03);
    const lng = db.origin.lng + rand(-0.03, 0.03);
    const hours = pick(DURATIONS.slice(0, 4));
    const later = Math.random() < 0.3;
    const start = new Date(Date.now() + (later ? rand(3, 20) * 3600 * 1000 : 0));
    if (later) start.setMinutes(start.getMinutes() < 30 ? 0 : 30, 0, 0);
    const address = pick(PLACES);
    db.request = {
      id: db.seq.request++,
      expires_at: new Date(Date.now() + REQUEST_TIMEOUT * 1000).toISOString(),
      booking: {
        id: `BK${++db.seq.booking}`,
        user_id: customer.id,
        customer,
        driver_id: null,
        pickup_address: address,
        pickup_lat: lat,
        pickup_lng: lng,
        drop_address: address,
        drop_lat: lat,
        drop_lng: lng,
        scheduled_time: start.toISOString(),
        duration_hours: hours,
        vehicle_type: db.driver.vehicle_type,
        status: 'Pending',
        fare_amount: calcFare(db.driver.vehicle_type, hours),
        payment_method: pick(['Cash', 'Cash', 'UPI', 'Card']),
        payment_status: 'Unpaid',
        created_at: now(),
        distance_km: haversineKm(db.origin.lat, db.origin.lng, lat, lng),
      },
    };
    emit();
    timers.expire = setTimeout(() => {
      if (!db.request) return;
      db.request = null;
      notify('You missed a booking request. Stay online to get more.', 'Alert');
      emit();
      scheduleNextRequest();
    }, REQUEST_TIMEOUT * 1000);
  }, rand(min, max) * 1000);
};

export const setAvailability = (online, coords) => {
  if (!db.driver) return Promise.reject(new Error('Profile not found'));
  if (online && !db.driver.is_verified) {
    return Promise.reject(new Error('Your documents must be verified before you can go online.'));
  }
  db.driver.availability_status = online ? 'Online' : 'Offline';
  if (coords?.lat != null) updateLocationSync(coords.lat, coords.lng);
  if (online) scheduleNextRequest();
  else {
    goOfflineTimers();
    db.request = null;
  }
  emit();
  return delay(clone(db.driver));
};

const updateLocationSync = (lat, lng) => {
  if (!db.driver || lat == null) return;
  db.driver.current_lat = lat;
  db.driver.current_lng = lng;
  db.origin = { lat, lng };
};
export const updateLocation = (lat, lng) => {
  updateLocationSync(lat, lng);
  return delay(true, 50);
};

export const getRequest = () => delay(db.request ? clone(db.request) : null, 50);

export const acceptRequest = (id) => {
  if (!db.request || db.request.id !== id) return Promise.reject(new Error('This request is no longer available.'));
  clearTimeout(timers.expire);
  const b = { ...db.request.booking, driver_id: db.driver.id, status: 'Accepted', accepted_at: now() };
  delete b.distance_km;
  db.bookings.push(b);
  db.request = null;
  notify(`You accepted ${b.customer.name}'s booking ${b.id}.`);
  emit();
  scheduleNextRequest();
  return delay(clone(withRating(b)));
};

export const declineRequest = (id) => {
  if (db.request?.id === id) {
    clearTimeout(timers.expire);
    db.request = null;
    emit();
    scheduleNextRequest();
  }
  return delay(true, 50);
};

// ───────────────────────── trips ─────────────────────────
export const getBookings = () =>
  delay(
    db.bookings
      .slice()
      .sort((a, b) => new Date(b.scheduled_time) - new Date(a.scheduled_time))
      .map(withRating)
      .map(clone)
  );

export const getBooking = (id) => {
  const b = db.bookings.find((x) => x.id === id);
  return delay(b ? clone(withRating(b)) : null);
};

export const markArrived = (id) => {
  const b = findBooking(id);
  if (b.status !== 'Accepted') return Promise.reject(new Error('Trip is not waiting for pickup.'));
  b.arrived_at = now();
  emit();
  return delay(clone(withRating(b)));
};

export const startTrip = (id) => {
  const b = findBooking(id);
  if (b.status !== 'Accepted') return Promise.reject(new Error('Trip cannot be started.'));
  b.status = 'Ongoing';
  b.started_at = now();
  notify(`Trip ${b.id} started. Drive safe!`);
  emit();
  return delay(clone(withRating(b)));
};

const rateLater = (b) => {
  setTimeout(() => {
    if (db.ratings.some((r) => r.booking_id === b.id)) return;
    const stars = Math.random() < 0.75 ? 5 : 4;
    db.ratings.push({
      id: db.seq.rating++,
      booking_id: b.id,
      user_id: b.user_id,
      driver_id: b.driver_id,
      stars,
      comment: pick(REVIEWS),
      customer_name: b.customer.name,
      created_at: now(),
    });
    const all = db.ratings.map((r) => r.stars);
    db.driver.rating = Math.round(((5 * 5 + all.reduce((x, y) => x + y, 0)) / (5 + all.length)) * 10) / 10;
    notify(`${b.customer.name} rated you ${stars}★ for trip ${b.id}.`);
    emit();
  }, SIMULATION.ratingAfter * 1000);
};

const recordPayment = (b) => {
  db.payments.unshift({
    id: db.seq.payment++,
    booking_id: b.id,
    user_id: b.user_id,
    amount: b.fare_amount,
    payment_method: b.payment_method,
    status: 'Paid',
    payment_date: now(),
  });
  b.payment_status = 'Paid';
};

export const completeTrip = (id) => {
  const b = findBooking(id);
  if (b.status !== 'Ongoing') return Promise.reject(new Error('Trip is not in progress.'));
  b.status = 'Completed';
  b.completed_at = now();
  if (b.payment_method === 'Cash') {
    notify(`Trip ${b.id} completed. Collect ₹${b.fare_amount} in cash from ${b.customer.name}.`, 'Reminder');
  } else {
    notify(`Trip ${b.id} completed. Waiting for ${b.customer.name} to pay ₹${b.fare_amount} by ${b.payment_method}.`);
    // Simulates the customer paying online in the user app.
    setTimeout(() => {
      if (b.payment_status === 'Paid') return;
      recordPayment(b);
      notify(`${b.customer.name} paid ₹${b.fare_amount} by ${b.payment_method} for ${b.id}.`);
      emit();
      rateLater(b);
    }, SIMULATION.onlinePaymentAfter * 1000);
  }
  emit();
  scheduleNextRequest();
  return delay(clone(withRating(b)));
};

export const collectCash = (id) => {
  const b = findBooking(id);
  if (b.status !== 'Completed') return Promise.reject(new Error('Complete the trip first.'));
  if (b.payment_status !== 'Paid') {
    recordPayment(b);
    notify(`Cash payment of ₹${b.fare_amount} recorded for ${b.id}.`);
    emit();
    rateLater(b);
  }
  return delay(clone(withRating(b)));
};

export const cancelTrip = (id, reason) => {
  const b = findBooking(id);
  if (b.status !== 'Accepted') return Promise.reject(new Error('Only trips that have not started can be cancelled.'));
  b.status = 'Cancelled';
  b.cancel_reason = reason;
  b.cancelled_by = 'driver';
  notify(`You cancelled trip ${b.id}.`, 'Alert');
  emit();
  scheduleNextRequest();
  return delay(clone(withRating(b)));
};

// ───────────────────────── permanent job (monthly hire offers) ─────────────────────────
// While the driver is listed, a sample customer sends an offer a few seconds later
// (one at a time) so the flow can be tried without the user app.
const withCustomer = (h) => ({
  ...h,
  customer: { id: h.customer.id, name: h.customer.name, ...(h.status === 'Accepted' ? { phone: h.customer.phone } : {}) },
});

const scheduleHireOffer = () => {
  clearTimeout(timers.hire);
  timers.hire = setTimeout(() => {
    const d = db.driver;
    if (!d?.open_to_permanent || db.hires.some((h) => h.status === 'Requested')) return;
    const customer = pick(CUSTOMERS);
    const salary = Math.round((d.expected_salary + rand(-1000, 2500)) / 1000) * 1000;
    const hire = {
      id: `HR${++db.seq.hire}`,
      customer,
      driver_id: d.id,
      vehicle_type: d.vehicle_type,
      monthly_salary: Math.max(8000, salary),
      shift: d.preferred_shift,
      start_date: new Date(Date.now() + 7 * 86400000).toISOString(),
      work_location: pick(PLACES),
      notes: pick(['Sundays off', 'Daily office commute', 'Family trips on weekends', '']),
      status: 'Requested',
      created_at: now(),
    };
    db.hires.unshift(hire);
    notify(`${customer.name} offered you a permanent job: ₹${hire.monthly_salary.toLocaleString('en-IN')}/month (${hire.id}).`);
    emit();
  }, SIMULATION.hireOfferAfter * 1000);
};

export const setPermanentPreference = ({ open_to_permanent, expected_salary, preferred_shift }) => {
  const d = db.driver;
  if (!d) return Promise.reject(new Error('Profile not found'));
  if (open_to_permanent) {
    if (!d.is_verified) return Promise.reject(new Error('Your documents must be verified before you can look for a permanent job.'));
    d.open_to_permanent = true;
    d.expected_salary = expected_salary;
    d.preferred_shift = preferred_shift;
    scheduleHireOffer();
  } else {
    d.open_to_permanent = false;
    clearTimeout(timers.hire);
    db.hires.filter((h) => h.status === 'Requested').forEach((h) => (h.status = 'Declined'));
  }
  emit();
  return delay(clone(d));
};

export const getHires = () => delay(clone(db.hires.map(withCustomer)));

const findHire = (id) => {
  const h = db.hires.find((x) => x.id === id);
  if (!h) throw new Error('Job offer not found');
  if (h.status !== 'Requested') throw new Error('This offer is no longer available.');
  return h;
};

export const acceptHire = (id) => {
  let h;
  try {
    h = findHire(id);
  } catch (e) {
    return Promise.reject(e);
  }
  h.status = 'Accepted';
  db.driver.open_to_permanent = false; // hired
  clearTimeout(timers.hire);
  db.hires.filter((x) => x.status === 'Requested').forEach((x) => (x.status = 'Declined'));
  notify(`You accepted the permanent job offer ${h.id} (₹${h.monthly_salary.toLocaleString('en-IN')}/month).`);
  emit();
  return delay(clone(withCustomer(h)));
};

export const declineHire = (id) => {
  let h;
  try {
    h = findHire(id);
  } catch (e) {
    return Promise.reject(e);
  }
  h.status = 'Declined';
  emit();
  if (db.driver?.open_to_permanent) scheduleHireOffer(); // another customer may offer later
  return delay(clone(withCustomer(h)));
};

// ───────────────────────── ratings, payments, notifications ─────────────────────────
export const getRatings = () => delay(clone(db.ratings.slice().reverse()));
export const getPayments = () => delay(clone(db.payments));
export const getNotifications = () => delay(clone(db.notifications));
export const markNotificationRead = (id) => {
  db.notifications.forEach((n) => {
    if (id == null || n.id === id) n.is_read = true;
  });
  emit();
  return delay(true, 50);
};
