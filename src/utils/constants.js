// Same vehicle types, hourly rates and statuses as the user app and admin panel.
export const VEHICLE_TYPES = [
  { key: 'Two Wheeler', icon: 'motorbike', baseFare: 49, perHour: 79 },
  { key: 'Four Wheeler', icon: 'car-side', baseFare: 99, perHour: 149 },
  { key: 'Taxi', icon: 'taxi', baseFare: 99, perHour: 199 },
  { key: 'Truck', icon: 'truck', baseFare: 199, perHour: 299 },
];

export const getVehicle = (key) => VEHICLE_TYPES.find((v) => v.key === key) || VEHICLE_TYPES[1];

export const calcFare = (vehicleType, hours) => {
  const v = getVehicle(vehicleType);
  return v.baseFare + v.perHour * hours;
};

export const DURATIONS = [2, 4, 6, 8, 12];

export const ACTIVE_STATUSES = ['Accepted', 'Ongoing'];

// Documents a driver must upload before going online (Driver Documents table).
export const REQUIRED_DOCUMENTS = [
  { type: 'Driving Licence', icon: 'card-account-details-outline', hint: 'Front side, all details readable' },
  { type: 'ID Proof', icon: 'badge-account-horizontal-outline', hint: 'Aadhaar, PAN or Voter ID' },
  { type: 'Profile Photo', icon: 'account-box-outline', hint: 'Clear photo of your face' },
  { type: 'Address Proof', icon: 'home-city-outline', hint: 'Utility bill or rent agreement' },
];

export const DEFAULT_CENTER = { lat: 26.9124, lng: 75.7873 }; // Jaipur

// Permanent (monthly) job preference.
export const SHIFTS = [
  { key: 'Day', label: 'Day shift', hint: '8 AM – 6 PM' },
  { key: 'Night', label: 'Night shift', hint: '6 PM – 6 AM' },
  { key: 'Flexible', label: 'Flexible', hint: 'As needed' },
];
export const SALARY_STEP = 1000;
export const MIN_SALARY = 8000;
