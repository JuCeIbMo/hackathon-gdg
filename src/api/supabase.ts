import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'anon-key-missing';

const isWeb = Platform.OS === 'web';
const hasWindow = typeof window !== 'undefined';

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: isWeb && hasWindow ? window.localStorage : undefined,
    persistSession: isWeb && hasWindow,
    autoRefreshToken: true,
    detectSessionInUrl: isWeb && hasWindow,
  },
});
