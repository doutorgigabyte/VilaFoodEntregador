import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Only polyfill on native platforms (iOS/Android)
// On web, the browser's native URL and fetch implementations are better and faster.
if (Platform.OS !== 'web') {
  require('react-native-url-polyfill/auto');
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// On native, persist the Supabase session in the OS keychain via expo-secure-store
// instead of AsyncStorage. AsyncStorage is plaintext on disk and ends up in
// device backups, so a leaked backup would leak the driver's JWT. SecureStore
// values are encrypted at rest (Keychain on iOS, EncryptedSharedPreferences on
// Android). SecureStore has a ~2KB value limit on iOS, but Supabase sessions
// fit comfortably under that.
//
// SecureStore is not available on web — fall back to AsyncStorage, which the
// supabase-js web build already maps to localStorage internally.
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const storage = Platform.OS === 'web' ? AsyncStorage : secureStorage;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
