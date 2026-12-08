import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { trackedFetch } from './network';

// Keep only the origin, so a pasted path like /rest/v1/ or a trailing slash can't break requests.
const rawUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim().replace(/^["']|["']$/g, '');
export const SUPABASE_URL = (() => {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return '';
  }
})();
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const isConfigured = SUPABASE_URL.startsWith('http') && SUPABASE_ANON_KEY.length > 20;

// A placeholder URL keeps the client constructible when .env is missing; the app shows
// a setup screen instead of calling it (see App.tsx).
export const supabase = createClient(isConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co', isConfigured ? SUPABASE_ANON_KEY : 'placeholder', {
  global: { fetch: trackedFetch },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
