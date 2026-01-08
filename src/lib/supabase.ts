import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

// Only create a real client if credentials are provided
const hasCredentials = supabaseUrl && supabaseAnonKey &&
    supabaseUrl !== 'https://your-project.supabase.co';

export const supabase = createClient(
    hasCredentials ? supabaseUrl : 'https://placeholder.supabase.co',
    hasCredentials ? supabaseAnonKey : 'placeholder-key',
    {
        auth: {
            storage: AsyncStorage,
            autoRefreshToken: hasCredentials,
            persistSession: hasCredentials,
            detectSessionInUrl: false,
        },
    }
);

export const isConfigured = hasCredentials;
