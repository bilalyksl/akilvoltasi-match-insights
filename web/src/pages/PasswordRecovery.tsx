import { t, useLanguage } from '../lib/i18n';
import { useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../components/AuthBootstrap';
import NeonLayout, { neonButton, neonError, neonInput } from '../components/NeonLayout';
import { authErrorMessage } from '../services/authService';
import { authAttempts } from '../lib/authAttempts';
import { useAuthWait } from '../lib/useAuthWait';
import TurnstileChallenge from '../components/TurnstileChallenge';
import { useTurnstile } from '../lib/turnstile';

function Layout({ title, children }: { title: string; children: ReactNode }) {
  return <NeonLayout><main className="flex-1 w-full max-w-lg mx-auto px-4 py-10 md:py-16"><section className="bg-cardPop border-4 border-black rounded-3xl p-6 md:p-8 space-y-6 shadow-[6px_6px_0_#000]"><LockKeyhole className="w-12 h-12 text-neonCyan glow-cyan p-2 rounded-xl bg-black"/><h1 className="text-3xl font-black">{title}</h1>{children}</section></main></NeonLayout>;
}
export function ForgotPassword() {
  useLanguage();
  const wait = useAuthWait('recovery');
  const captcha = useTurnstile();
  const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState('');
  const lock=useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); if(lock.current) return;
    const email=String(new FormData(event.currentTarget).get('email')??'').trim();
    lock.current=true;setBusy(true);setError('');
    try {
      const captchaToken = captcha.takeToken();
      await authAttempts.run('recovery', async () => {
        const {error:failure}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:new URL('/reset-password',window.location.origin).href,captchaToken});
        if(failure) throw failure;
      });
      setSent(true);
    } catch(failure) { setError(authErrorMessage(failure)); }
    finally {captcha.reset();lock.current=false;setBusy(false);}
  }
  return <Layout title={t("ŞİFRENİ Mİ UNUTTUN?", "FORGOT YOUR PASSWORD?")}>
    <p className="text-sm text-zinc-300">{t("E-posta adresine şifreni yenileyebileceğin bir bağlantı gönderelim.", "We will email you a link to reset your password.")}</p>
    {error&&<p role="alert" className={neonError}>{error}</p>}
    {sent?<p role="status" className="rounded-xl border-2 border-neonGreen p-4 text-neonGreen">{t("Bu adresle bir hesap varsa sıfırlama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.", "If an account exists with this address, a reset link has been sent. Check your inbox and spam folder.")}</p>:<form onSubmit={submit} className="space-y-4"><label className="block text-sm font-bold">{t("E-posta", "Email")}<input name="email" type="email" autoComplete="email" required disabled={busy} className={`${neonInput} mt-2`}/></label><TurnstileChallenge key={captcha.generation} onToken={captcha.onToken} action="recovery" /><button disabled={!captcha.ready || busy || wait > 0} className={`${neonButton} w-full`}>{busy?t("GÖNDERİLİYOR…", "SENDING…"):wait > 0 ? t("{wait} SANİYE SONRA TEKRAR DENE", "TRY AGAIN IN {wait} SECONDS", {wait}) : t("SIFIRLAMA BAĞLANTISI GÖNDER", "SEND RESET LINK")}</button></form>}
    <Link to="/auth?tab=login" className="block text-neonCyan text-sm">{t("← Giriş ekranına dön", "← Back to sign in")}</Link>
  </Layout>;
}
export default function ResetPassword() {
  useLanguage();
  const {user}=useAuth();
  const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
  const location=useLocation();
  const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
  const invalidLink=query.has('error')||query.has('error_code')||hash.has('error')||hash.has('error_code');
  const lock=useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(lock.current) return;
    const form=event.currentTarget,fields=new FormData(form),password=String(fields.get('password')??'');
    if(password!==fields.get('confirmation')) {setError(t("Şifreler eşleşmiyor. İki alana da aynı şifreyi yaz.", "Passwords do not match. Enter the same password in both fields."));return;}
    if(password.length<8) {setError(t("Yeni şifren en az 8 karakter olmalı.", "Your new password must contain at least 8 characters."));return;}
    lock.current=true;setBusy(true);setError('');
    try {
      const {error:failure}=await supabase.auth.updateUser({password});
      if(failure) throw failure;
      form.reset();setDone(true);
    } catch(failure) {setError(authErrorMessage(failure));}
    finally {lock.current=false;setBusy(false);}
  }
  return <Layout title={t("YENİ ŞİFRENİ BELİRLE", "SET YOUR NEW PASSWORD")}>
    {done&&!invalidLink?<><p role="status" className="rounded-xl border-2 border-neonGreen p-4 text-neonGreen">{t("Şifren başarıyla yenilendi. Bundan sonra yeni şifrenle giriş yapabilirsin.", "Your password has been reset. You can now sign in with your new password.")}</p><Link to="/menu" className={neonButton}>{t("ANA MENÜYE DÖN", "BACK TO MAIN MENU")}</Link></>:invalidLink||!user||user.is_anonymous?<><p role="alert" className={neonError}>{t("Sıfırlama bağlantısı geçersiz, süresi dolmuş veya kullanılmamış. E-postandaki en yeni bağlantıyı aç ya da yeni bir bağlantı iste.", "The reset link is invalid, expired, or has not been used. Open the latest link in your email or request a new one.")}</p><Link to="/forgot-password" className={neonButton}>{t("YENİ BAĞLANTI İSTE", "REQUEST NEW LINK")}</Link></>:<>
      <p className="text-sm text-zinc-300">{t("En az 8 karakterden oluşan yeni bir şifre belirle.", "Choose a new password with at least 8 characters.")}</p>
      {error&&<p role="alert" className={neonError}>{error}</p>}
      <form onSubmit={submit} className="space-y-4"><fieldset disabled={busy} className="space-y-4"><label className="block text-sm font-bold">{t("Yeni şifre", "New password")}<input type="password" name="password" autoComplete="new-password" required minLength={8} className={`${neonInput} mt-2`}/></label><label className="block text-sm font-bold">{t("Yeni şifre tekrar", "Confirm new password")}<input type="password" name="confirmation" autoComplete="new-password" required minLength={8} className={`${neonInput} mt-2`}/></label><button disabled={busy} className={`${neonButton} w-full`}>{busy?t("KAYDEDİLİYOR…", "SAVING…"):t("ŞİFREMİ YENİLE", "RESET PASSWORD")}</button></fieldset></form>
    </>}
  </Layout>;
}
