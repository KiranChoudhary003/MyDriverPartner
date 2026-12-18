import api from './api';
import { getCurrentUser } from './authUser';

// Where to go once we know who is signed in:
//   not signed in                 → Login
//   signed in, profile not filled → Register (name, mobile number, licence…)
//   profile, not yet verified     → Documents (upload / wait for approval)
//   verified                      → Layout (Home)
export const routeAfterAuth = async (navigation, setDriver) => {
  if (!getCurrentUser()) {
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    return;
  }
  let profile = null;
  try {
    profile = await api.getProfile();
  } catch (e) {
    console.warn('Could not load profile:', e.message);
  }
  // Web: the saved login was rejected (signed out in api.js) → log in again.
  if (!getCurrentUser()) {
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    return;
  }
  if (!profile?.name || !profile?.phone) {
    navigation.reset({ index: 0, routes: [{ name: 'Register' }] });
    return;
  }
  setDriver(profile);
  api.enablePush(); // booking requests etc. pop up on this device if notifications were allowed
  navigation.reset({
    index: 0,
    routes: [{ name: profile.is_verified ? 'Layout' : 'Documents' }],
  });
};
