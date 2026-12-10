// The connection to FitLog's cloud (Supabase project "fitlog").
// The publishable key is meant to be inside the app: the database only lets each signed-in
// person read and change their own rows (see supabase/migrations).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

export const SUPABASE_URL = 'https://qdzxprqrtteavsblihqk.supabase.co';
const SUPABASE_KEY = 'sb_publishable_wuU8piD0lS64p4_ABlF15w_QE6XWqNO';

/** Turned on once the cloud can send emails (password reset codes). */
export const EMAIL_READY = false;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage, // keeps you signed in between app starts
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// On phones, only refresh the sign-in token while the app is open (as Supabase recommends).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', state => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
