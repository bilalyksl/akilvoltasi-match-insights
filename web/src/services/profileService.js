import { t } from '../lib/i18n.js';
import { supabase } from '../lib/supabaseClient';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/**
 * @param {string} userId
 * @returns {Promise<{ id: string, username: string, avatar_url: string | null } | null>}
 */
export async function getProfile(userId) {
  if (!userId) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, avatar_url')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * @param {string} username
 */
export async function updateUsername(username) {
  const trimmed = username.trim();
  if (!/^[a-zA-Z0-9_]{2,24}$/.test(trimmed)) {
    throw new Error(t("Üye adı 2–24 karakter; harf, rakam ve _ kullanılabilir.","Usernames must have 2–24 characters: letters, numbers and _ are allowed."));
  }

  const user = (await supabase.auth.getUser()).data.user;
  if (!user) throw new Error(t('Oturum gerekli.', 'Sign in to continue.'));

  const { data, error } = await supabase
    .from('profiles')
    .update({ username: trimmed })
    .eq('id', user.id)
    .select('id, username, avatar_url')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(t("Bu üye adı zaten kullanılıyor.","This username is already taken."));
    }
    throw error;
  }

  await supabase.auth.updateUser({
    data: { username: trimmed, display_name: trimmed },
  });

  return data;
}

/**
 * @param {File} file
 * @returns {Promise<string>} public URL
 */
export async function uploadAvatar(file) {
  if (!file) throw new Error(t("Dosya seçilmedi.","No file selected."));
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error(t("JPEG, PNG, WebP veya GIF yükleyebilirsiniz.","You can upload JPEG, PNG, WebP or GIF files."));
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error(t('Avatar en fazla 2 MB olabilir.', 'The maximum avatar size is 2 MB.'));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error(t('Oturum gerekli.', 'Sign in to continue.'));

  const {data,error} = await supabase.functions.invoke('upload-avatar', {
    body:file, headers:{'Content-Type':file.type},
  });
  if(error) {
    const details = await error.context?.json?.().catch(() => null);
    throw new Error(details?.error || t("Avatar yüklenemedi. Sayfayı yenileyip tekrar dene.","Avatar upload failed. Refresh the page and try again."));
  }
  const publicUrl = data?.avatar_url;
  if(typeof publicUrl !== 'string' || !publicUrl.startsWith('https://')) throw new Error(t('Avatar kaydedilemedi.', 'Could not save your avatar.'));

  await supabase.auth.updateUser({
    data: { avatar_url: publicUrl },
  });

  return publicUrl;
}
