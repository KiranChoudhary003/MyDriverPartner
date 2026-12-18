// Email sign-in / registration for drivers.
//
// USE_MOCK_API = true  → demo only: no email, any 6-digit code works, nothing leaves the phone.
// USE_MOCK_API = false → logs in with the MyDriver backend (POST /auth/otp emails the code, /auth/verify checks it).
//                        A new email gets a new driver account. Until an email provider is set up
//                        there, the backend is in demo mode: any 6 digits work.
import axios from 'axios';
import { API_BASE_URL, USE_MOCK_API } from '../config';
import { loadSession, saveSession } from '../web/storage';

// Web: the signed-in driver is also kept in localStorage so a page reload doesn't sign out.
const SESSION_KEY = 'mydriver-partner.session';
const fromSession = (s) => (s ? { uid: s.uid, email: s.email, getIdToken: async () => s.token } : null);

let currentUser = USE_MOCK_API ? null : fromSession(loadSession(SESSION_KEY));

export const getCurrentUser = () => currentUser;

const backend = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });
const backendError = (e) =>
  new Error(e.response?.data?.message || (!e.response ? 'Cannot reach the server. Check your internet connection.' : e.message));

export const sendOtp = async (email) => {
  let resendAfter;
  let demo = USE_MOCK_API;
  if (!USE_MOCK_API) {
    try {
      const res = await backend.post('/auth/otp', { email });
      resendAfter = res.data?.resend_after; // seconds before a new code may be asked for
      demo = !!res.data?.demo;
    } catch (e) {
      throw backendError(e);
    }
  }
  return {
    resendAfter,
    demo,
    confirm: async (code) => {
      if (!/^\d{6}$/.test(code)) throw new Error('Enter the 6-digit code');
      if (USE_MOCK_API) {
        currentUser = {
          uid: `driver-${email}`,
          email,
          getIdToken: async () => 'demo-token',
        };
      } else {
        let res;
        try {
          res = await backend.post('/auth/verify', { email, code, role: 'driver' });
        } catch (e) {
          throw backendError(e);
        }
        const { token, profile } = res.data;
        const session = { uid: profile.id, email: profile.email, token };
        saveSession(SESSION_KEY, session);
        currentUser = fromSession(session);
      }
      return { user: currentUser };
    },
  };
};

export const signOutUser = async () => {
  currentUser = null;
  saveSession(SESSION_KEY, null);
};
