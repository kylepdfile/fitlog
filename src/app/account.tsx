// ACCOUNT: sign in or create an account (so your data is backed up and synced between devices),
// and reset a forgotten password with a code sent by email.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Input, Row, Screen, Segmented, toast, Txt } from '@/components/ui';
import { resetWithCode, sendResetCode, signIn, signUp, type AccountError } from '@/sync/account';
import { EMAIL_READY } from '@/sync/supabase';
import { colors, space } from '@/theme';

type Mode = 'signIn' | 'create' | 'forgot';
type Problem = AccountError | 'typeEmail' | 'typePassword' | 'typeCode';

/** How many digits the reset code has (set to match the Supabase "Email OTP length" setting). */
const CODE_DIGITS = 6;

const looksLikeEmail = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim());

/** A password box with a Show / Hide button. */
function PasswordInput({ value, onChange, isNew, label, onSubmit }: { value: string; onChange: (v: string) => void; isNew: boolean; label: string; onSubmit: () => void }) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <Row style={{ alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Input
          value={value}
          onChangeText={onChange}
          accessibilityLabel={label}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          textContentType={isNew ? 'newPassword' : 'password'}
          returnKeyType="go"
          onSubmitEditing={onSubmit}
        />
      </View>
      <Button variant="ghost" small title={show ? t('account.hidePassword') : t('account.showPassword')} onPress={() => setShow(v => !v)} />
    </Row>
  );
}

export default function Account() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Problem | null>(null);

  const switchTo = (m: Mode) => {
    setMode(m);
    setError(null);
    setPassword('');
    setCode('');
    setCodeSent(false);
  };

  const done = (message: string) => {
    toast(message);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  /** Run an account action with the button showing it's busy; returns true when it worked. */
  const run = async (action: () => Promise<AccountError | null>) => {
    setBusy(true);
    setError(null);
    const err = await action();
    setBusy(false);
    if (err) setError(err);
    return !err;
  };

  const submit = async () => {
    if (busy) return;
    if (!looksLikeEmail(email)) return setError(email.trim() ? 'errEmail' : 'typeEmail');

    if (mode === 'forgot') {
      if (!codeSent) {
        if (await run(() => sendResetCode(email))) setCodeSent(true);
        return;
      }
      if (code.trim().length < CODE_DIGITS) return setError('typeCode');
      if (password.length < 8) return setError(password ? 'errWeak' : 'typePassword');
      if (await run(() => resetWithCode(email, code, password))) done(t('account.passwordChanged'));
      return;
    }

    if (!password) return setError('typePassword');
    if (mode === 'create' && password.length < 8) return setError('errWeak');
    const ok = await run(() => (mode === 'signIn' ? signIn(email, password) : signUp(email, password)));
    if (ok) done(t(mode === 'signIn' ? 'account.welcome' : 'account.created'));
  };

  const emailBox = (
    <>
      <Txt muted small style={{ marginBottom: space.xs }}>
        {t('account.email')}
      </Txt>
      <Input
        value={email}
        onChangeText={v => {
          setEmail(v);
          if (mode === 'forgot') setCodeSent(false);
        }}
        placeholder="you@example.com"
        accessibilityLabel={t('account.email')}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        inputMode="email"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType={mode === 'forgot' && !codeSent ? 'send' : 'next'}
        onSubmitEditing={mode === 'forgot' && !codeSent ? submit : undefined}
        style={{ marginBottom: space.md }}
      />
    </>
  );

  const problem = error && (
    <Txt small style={{ color: colors.critical, marginTop: space.md }}>
      {t(`account.${error}`)}
    </Txt>
  );

  if (mode === 'forgot') {
    return (
      <Screen title={t('account.resetTitle')} back>
        <Card>
          <Txt muted style={{ marginBottom: space.md }}>
            {t('account.resetIntro')}
          </Txt>
          {emailBox}
          {codeSent && (
            <>
              <Txt style={{ marginBottom: space.md }}>{t('account.codeSent', { email: email.trim(), digits: CODE_DIGITS })}</Txt>
              <Txt muted small style={{ marginBottom: space.xs }}>
                {t('account.code')}
              </Txt>
              <Input
                value={code}
                onChangeText={v => setCode(v.replace(/[^0-9]/g, '').slice(0, CODE_DIGITS))}
                placeholder={'0'.repeat(CODE_DIGITS)}
                accessibilityLabel={t('account.code')}
                keyboardType="number-pad"
                inputMode="numeric"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                style={{ marginBottom: space.md, letterSpacing: 6, fontSize: 22 }}
              />
              <Txt muted small style={{ marginBottom: space.xs }}>
                {t('account.newPassword')}
              </Txt>
              <PasswordInput value={password} onChange={setPassword} isNew label={t('account.newPassword')} onSubmit={submit} />
              <Txt muted small style={{ marginTop: space.xs }}>
                {t('account.passwordRule')}
              </Txt>
            </>
          )}
          {problem}
          <Button
            title={busy ? '…' : codeSent ? t('account.setPassword') : t('account.sendCode')}
            onPress={submit}
            disabled={busy}
            style={{ marginTop: space.lg }}
          />
          {codeSent && (
            <Button
              variant="ghost"
              small
              title={t('account.resendCode')}
              disabled={busy}
              onPress={() => void run(() => sendResetCode(email))}
              style={{ marginTop: space.sm }}
            />
          )}
        </Card>
        <Button variant="ghost" title={t('account.backToSignIn')} onPress={() => switchTo('signIn')} />
      </Screen>
    );
  }

  return (
    <Screen title={t('account.title')} back>
      <Card>
        <Segmented<'signIn' | 'create'>
          value={mode}
          onChange={switchTo}
          options={[
            { value: 'signIn', label: t('account.signIn') },
            { value: 'create', label: t('account.createAccount') },
          ]}
        />
        {emailBox}
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('account.password')}
        </Txt>
        <PasswordInput value={password} onChange={setPassword} isNew={mode === 'create'} label={t('account.password')} onSubmit={submit} />
        {mode === 'create' && (
          <Txt muted small style={{ marginTop: space.xs }}>
            {t('account.passwordRule')}
          </Txt>
        )}
        {problem}
        <Button
          title={busy ? '…' : mode === 'signIn' ? t('account.signIn') : t('account.createAccount')}
          onPress={submit}
          disabled={busy}
          style={{ marginTop: space.lg }}
        />
        {mode === 'signIn' && EMAIL_READY && (
          <Button variant="ghost" small title={t('account.forgot')} onPress={() => switchTo('forgot')} style={{ marginTop: space.sm }} />
        )}
      </Card>

      <Txt muted small style={{ marginBottom: space.sm }}>
        {t('account.mergeNote')}
      </Txt>
      <Txt muted small style={{ marginBottom: space.sm }}>
        {t('account.privacyNote')}
      </Txt>
      {mode === 'signIn' && !EMAIL_READY && (
        <Txt muted small>
          {t('account.forgotSoon')}
        </Txt>
      )}
    </Screen>
  );
}
