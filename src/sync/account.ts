// Signing in and out, creating and deleting accounts.
import type { AuthError } from '@supabase/supabase-js';

import { useApp } from '@/store/useApp';
import { supabase } from './supabase';
import { hasUnsent, isNetworkError, syncNow, useSync } from './sync';

/** Which message to show for a failed sign-in or sign-up (an i18n key under `account.`). */
export type AccountError = 'errWrong' | 'errExists' | 'errWeak' | 'errSamePassword' | 'errCode' | 'errEmail' | 'errTooMany' | 'errOffline' | 'errOther';

function explain(e: AuthError | Error | unknown): AccountError {
  const code = (e as AuthError)?.code ?? '';
  if (code === 'invalid_credentials') return 'errWrong';
  if (code === 'user_already_exists' || code === 'email_exists') return 'errExists';
  if (code === 'weak_password') return 'errWeak';
  if (code === 'same_password') return 'errSamePassword';
  if (code === 'otp_expired' || code === 'otp_disabled') return 'errCode';
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'errEmail';
  if (code.startsWith('over_')) return 'errTooMany';
  if (isNetworkError(e) || (e as AuthError)?.status === 0) return 'errOffline';
  return 'errOther';
}

export async function signIn(email: string, password: string): Promise<AccountError | null> {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return explain(error);
    // The sync engine notices the new account, checks the data on this device belongs to it, and syncs.
    useSync.setState({ session: data.session });
    return null;
  } catch (e) {
    return explain(e);
  }
}

export async function signUp(email: string, password: string): Promise<AccountError | null> {
  try {
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) return explain(error);
    if (!data.session || !data.user) return 'errOther';
    // The sync engine notices the new account, checks the data on this device belongs to it, and syncs.
    useSync.setState({ session: data.session });
    return null;
  } catch (e) {
    return explain(e);
  }
}

/**
 * Forgot password, step 1: email a reset code. For privacy the answer is the same
 * whether or not an account exists for this email.
 */
export async function sendResetCode(email: string): Promise<AccountError | null> {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    return error ? explain(error) : null;
  } catch (e) {
    return explain(e);
  }
}

/** Forgot password, step 2: check the emailed code, set the new password, and sign in. */
export async function resetWithCode(email: string, code: string, newPassword: string): Promise<AccountError | null> {
  try {
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
    if (error) return explain(error);
    const upd = await supabase.auth.updateUser({ password: newPassword });
    if (upd.error) return explain(upd.error);
    useSync.setState({ session: data.session });
    return null;
  } catch (e) {
    return explain(e);
  }
}

/**
 * Sign out and remove the data from this device (it stays safe in the account).
 * Returns 'unsent' when some changes couldn't be sent first and `force` wasn't given.
 */
export async function signOut(force = false): Promise<'ok' | 'unsent'> {
  if (!force) {
    await syncNow();
    if (hasUnsent()) return 'unsent';
  }
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  useSync.setState({ session: null, status: 'idle', error: undefined });
  useApp.getState().clearLocal();
  return 'ok';
}

/** Delete the account and everything in it, then clear this device. */
export async function deleteAccount(): Promise<AccountError | null> {
  try {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return explain(error);
    await signOut(true);
    return null;
  } catch (e) {
    return explain(e);
  }
}

/** Start listening for sign-in changes (called once when the app starts). Returns a stop function. */
export function startAuth() {
  supabase.auth
    .getSession()
    .then(({ data }) => useSync.setState({ session: data.session, ready: true }))
    .catch(() => useSync.setState({ ready: true }));
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    // Only store it here; Supabase asks not to call it again from inside this callback.
    useSync.setState({ session, ready: true });
  });
  return () => data.subscription.unsubscribe();
}
