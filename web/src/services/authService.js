import { t } from '../lib/i18n.js';
import { supabase } from '../lib/supabaseClient';
import { getProfile } from './profileService';
import { authAttempts } from '../lib/authAttempts';
import { leavePresence, resumePresence } from '../lib/presence';
import { requireCaptchaToken } from '../lib/turnstile';

const DISPLAY_NAME_KEY = 'display_name';
const USERNAME_KEY = 'username';

export function authErrorMessage(error) {
  if (error?.status === 429) return t("Çok fazla deneme yapıldı. Bekleme süresi dolunca tekrar dene.","Too many attempts. Try again when the wait time ends.");
  const messages = {
    invalid_credentials: t("E-posta veya şifre hatalı.","Incorrect email or password."),
    email_not_confirmed: t("Giriş yapmadan önce e-posta adresini doğrulamalısın.","Verify your email address before signing in."),
    user_already_exists: t("Bu e-posta adresi zaten kayıtlı. Giriş yapmayı deneyebilirsin.","This email address is already registered. Try signing in."),
    weak_password: t("Şifren yeterince güçlü değil. Daha uzun bir şifre kullan.","Your password is not strong enough. Use a longer password."),
    same_password: t("Yeni şifren eski şifrenden farklı olmalı.","Your new password must differ from your old password."),
    otp_expired: t("Bağlantının süresi dolmuş veya daha önce kullanılmış. Yeni bir sıfırlama bağlantısı iste.","The link has expired or was already used. Request a new reset link."),
    session_not_found: t("Sıfırlama oturumu sona erdi. E-postandan yeni bir bağlantı aç.","The reset session has ended. Open a new link from your email."),
    over_request_rate_limit: t("Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.","Too many attempts. Wait a little and try again."),
    over_email_send_rate_limit: t("E-posta gönderim sınırına ulaşıldı. Biraz sonra tekrar dene.","The email sending limit was reached. Try again later."),
    captcha_failed: t("Güvenlik doğrulaması geçersiz veya süresi dolmuş. Yeniden doğrulayıp tekrar dene.","Security verification is invalid or expired. Verify again and retry."),
    anonymous_provider_disabled: t("Misafir girişi şu anda kapalı. Lütfen üye girişi yap veya daha sonra tekrar dene.","Guest sign-in is currently unavailable. Sign in as a member or try again later."),
  };
  const legacyCodes = { 'CAPTCHA verification failed': 'captcha_failed', 'Invalid login credentials': 'invalid_credentials', 'Email not confirmed': 'email_not_confirmed', 'Anonymous sign-ins are disabled': 'anonymous_provider_disabled' };
  return messages[error?.code || legacyCodes[error?.message]] || (error?.message === 'Failed to fetch' ? t("Bağlantı kurulamadı. İnternet bağlantını kontrol edip tekrar dene.","Could not connect. Check your internet connection and try again.") : error?.message) || t("İşlem tamamlanamadı. Lütfen tekrar dene.","The action could not be completed. Please try again.");
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * @param {import('@supabase/supabase-js').User | null | undefined} user
 */
export function isRegisteredUser(user) {
  return Boolean(user && !user.is_anonymous);
}

/**
 * @param {number} [maxAttempts]
 * @param {number} [delayMs]
 * @returns {Promise<import('@supabase/supabase-js').User | null>}
 */
export async function waitForAuthUser(maxAttempts = 12, delayMs = 120) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const user = await getCurrentUser();
    if (user) return user;
    await delay(delayMs);
  }
  return null;
}

/**
 * @returns {Promise<import('@supabase/supabase-js').User | null>}
 */
export function waitForAuthReady() {
  return new Promise((resolve) => {
    let settled = false;

    const finish = (user) => {
      if (settled) return;
      settled = true;
      subscription.unsubscribe();
      clearTimeout(timeoutId);
      resolve(user ?? null);
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        event === 'INITIAL_SESSION' ||
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED'
      ) {
        finish(session?.user ?? null);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) finish(data.session.user);
    });

    const timeoutId = setTimeout(() => finish(null), 4000);
  });
}

/**
 * @returns {Promise<import('@supabase/supabase-js').User | null>}
 */
export async function getCurrentUser() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (!sessionError && sessionData.session?.user) {
    return sessionData.session.user;
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (!userError && userData.user) {
    return userData.user;
  }

  return null;
}

/**
 * Misafir oturumu — mevcut üye oturumunu bozmaz; üye varsa aynı oturum döner.
 * @param {string} [displayName]
 * @returns {Promise<import('@supabase/supabase-js').User>}
 */
let anonymousRequest;
export function ensureAnonymousSession(displayName, captchaToken) {
  anonymousRequest ??= createAnonymousSession(displayName, captchaToken).finally(() => { anonymousRequest = null; });
  return anonymousRequest;
}

async function createAnonymousSession(displayName, captchaToken) {
  const trimmed = displayName?.trim() || `Misafir_${crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000}`;

  let user = await waitForAuthUser(3, 50);
  if (user) {
    if (isRegisteredUser(user)) {
      return user;
    }
    if (!user.user_metadata?.[DISPLAY_NAME_KEY]) return updateDisplayName(trimmed);
    return user;
  }

  const { data, error } = await supabase.auth.signInAnonymously({
    options: { data: { [DISPLAY_NAME_KEY]: trimmed }, captchaToken: requireCaptchaToken(captchaToken) },
  });

  if (error) throw error;
  if (!data.session || !data.user) {
    throw new Error(t("Anonim giriş başarısız.","Guest sign-in failed."));
  }

  await supabase.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });

  user = await waitForAuthUser(15, 120);
  if (!user) {
    throw new Error(
      t("Oturum kaydedilemedi. Tarayıcıda çerez / site verisi engellenmiş olabilir.","Could not save the session. Cookies or site data may be blocked in your browser.")
    );
  }

  return user;
}

/**
 * @param {{ email: string; password: string; username: string }} params
 */
export async function signUpWithEmail({ email, password, username, captchaToken }) {
  const trimmedUsername = username.trim();
  if (!/^[a-zA-Z0-9_]{2,24}$/.test(trimmedUsername)) {
    throw new Error(t("Üye adı 2–24 karakter; harf, rakam ve _ kullanılabilir.","Usernames must have 2–24 characters: letters, numbers and _ are allowed."));
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      captchaToken: requireCaptchaToken(captchaToken),
      data: {
        [USERNAME_KEY]: trimmedUsername,
        [DISPLAY_NAME_KEY]: trimmedUsername,
      },
    },
  });

  if (error) throw error;

  if (!data.user) throw new Error(t("Kayıt oluşturulamadı. Lütfen tekrar deneyin.","Could not create your account. Please try again."));

  if (data.user && !data.session) {
    return {
      user: data.user,
      needsEmailConfirmation: true,
    };
  }

  return {
    user: data.user,
    session: data.session,
    needsEmailConfirmation: false,
  };
}

/**
 * @param {{ email: string; password: string }} params
 */
export async function signInWithEmail({ email, password, captchaToken }) {
  const { data } = await authAttempts.run('login', async () => {
    const response = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
    options: { captchaToken: requireCaptchaToken(captchaToken) },
    });
    if (response.error) throw response.error;
    return response;
  });
  if (!data.user) throw new Error(t("Giriş başarısız.","Sign-in failed."));

  if (data.session) {
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  }

  return data.user;
}

/**
 * Oyuna girmeden önce oturum — üye varsa anında döner, misafir için anonim açar.
 * @param {string} [displayName]
 */
export async function ensurePlaySession(displayName, captchaToken) {
  const user = await getCurrentUser();
  if (user) {
    if (!isRegisteredUser(user) && displayName?.trim()) {
      await updateDisplayName(displayName.trim());
    }
    return user;
  }

  return ensureAnonymousSession(displayName, captchaToken);
}

export async function signOut() {
  await leavePresence();
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } catch (error) {
    resumePresence();
    throw error;
  }
}

/**
 * Üye oturumundan misafir moduna geçmek için çıkış yapar.
 */
export async function signOutForGuestPlay() {
  await signOut();
}

/**
 * @param {string} displayName
 */
export async function updateDisplayName(displayName) {
  const trimmed = displayName.trim();
  if (!trimmed) throw new Error(t("İsim boş olamaz.","Name cannot be empty."));

  const user = await waitForAuthUser(5, 80);
  if (!user) {
    throw new Error(t("Oturum bulunamadı. Lütfen tekrar deneyin.","Session not found. Please try again."));
  }

  const { data, error } = await supabase.auth.updateUser({
    data: { [DISPLAY_NAME_KEY]: trimmed },
  });

  if (error) throw error;
  return data.user;
}

/**
 * @param {import('@supabase/supabase-js').User | null | undefined} user
 * @returns {string}
 */
export function getDisplayName(user) {
  return (
    user?.user_metadata?.[DISPLAY_NAME_KEY]?.trim() ||
    user?.user_metadata?.[USERNAME_KEY]?.trim() ||
    'Oyuncu'
  );
}

/**
 * @param {import('@supabase/supabase-js').User | null | undefined} user
 * @param {{ username?: string | null; avatar_url?: string | null } | null} [profile]
 * @returns {string | null}
 */
export function getAvatarUrl(user, profile) {
  return (
    profile?.avatar_url?.trim() ||
    user?.user_metadata?.avatar_url?.trim() ||
    user?.user_metadata?.picture?.trim() ||
    null
  );
}

/**
 * Lobi/oyun için görünen ad ve avatar (üye → profil, misafir → form adı).
 * @param {import('@supabase/supabase-js').User} user
 * @param {string} [guestDisplayName] Misafir formundan gelen takma ad
 * @returns {Promise<{ displayName: string; avatarUrl: string | null }>}
 */
/**
 * @param {import('@supabase/supabase-js').User} user
 * @param {string} [guestDisplayName]
 * @param {{ username?: string; avatar_url?: string | null } | null} [cachedProfile]
 */
export async function resolvePlayerIdentity(user, guestDisplayName, cachedProfile) {
  if (isRegisteredUser(user)) {
    const profile = cachedProfile ?? (await getProfile(user.id));
    const displayName =
      guestDisplayName?.trim() ||
      profile?.username ||
      getDisplayName(user);
    return {
      displayName,
      avatarUrl: getAvatarUrl(user, profile),
      profile,
    };
  }

  const name = guestDisplayName?.trim() || getDisplayName(user);
  return {
    displayName: name,
    avatarUrl: null,
    profile: null,
  };
}
