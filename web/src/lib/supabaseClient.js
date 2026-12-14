import { createClient } from '@supabase/supabase-js';
import { authStorage } from './authStorage';
import { createRequestGuard } from './requestGuard';
import { createMfaFetch } from './mfaReauth';
import { createGatewayFetch } from './gatewayFetch';

const supabaseUrl = 'https://demo.example.invalid';
const supabaseAnonKey = 'offline-demo';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Supabase ortam değişkenleri eksik. .env dosyasına VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY ekleyin.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: createRequestGuard(createMfaFetch(createGatewayFetch({supabaseUrl,origin:window.location.origin,enabled:false,fetcher:async()=>new Response(JSON.stringify({message:"Local demo only"}),{status:503})}))) },
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storage: authStorage,
  },
  realtime: {
    params: {
      eventsPerSecond: 40,
    },
    timeout: 30000,
    heartbeatIntervalMs: 3000,
  },
});
