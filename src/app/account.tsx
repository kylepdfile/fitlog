// ACCOUNT: sign in or create an account, so your data is backed up and synced between devices.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Input, Row, Screen, Segmented, toast, Txt } from '@/components/ui';
import { signIn, signUp, type AccountError } from '@/sync/account';
import { colors, space } from '@/theme';

type Mode = 'signIn' | 'create';

export default function Account() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountError | 'typeEmail' | 'typePassword' | 'errWeak' | null>(null);

  const submit = async () => {
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(email.trim() ? 'errEmail' : 'typeEmail');
    if (!password) return setError('typePassword');
    if (mode === 'create' && password.length < 8) return setError('errWeak');
    setBusy(true);
    setError(null);
    const err = mode === 'signIn' ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (err) return setError(err);
    toast(t(mode === 'signIn' ? 'account.welcome' : 'account.created'));
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen title={t('account.title')} back>
      <Card>
        <Segmented<Mode>
          value={mode}
          onChange={m => {
            setMode(m);
            setError(null);
          }}
          options={[
            { value: 'signIn', label: t('account.signIn') },
            { value: 'create', label: t('account.createAccount') },
          ]}
        />
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('account.email')}
        </Txt>
        <Input
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          accessibilityLabel={t('account.email')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          inputMode="email"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          style={{ marginBottom: space.md }}
        />
        <Txt muted small style={{ marginBottom: space.xs }}>
          {t('account.password')}
        </Txt>
        <Row style={{ alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Input
              value={password}
              onChangeText={setPassword}
              accessibilityLabel={t('account.password')}
              secureTextEntry={!show}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
              textContentType={mode === 'create' ? 'newPassword' : 'password'}
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          </View>
          <Button
            variant="ghost"
            small
            title={show ? t('account.hidePassword') : t('account.showPassword')}
            onPress={() => setShow(v => !v)}
          />
        </Row>
        {mode === 'create' && (
          <Txt muted small style={{ marginTop: space.xs }}>
            {t('account.passwordRule')}
          </Txt>
        )}

        {error && (
          <Txt small style={{ color: colors.critical, marginTop: space.md }}>
            {t(`account.${error}`)}
          </Txt>
        )}

        <Button
          title={busy ? '…' : mode === 'signIn' ? t('account.signIn') : t('account.createAccount')}
          onPress={submit}
          disabled={busy}
          style={{ marginTop: space.lg }}
        />
      </Card>

      <Txt muted small style={{ marginBottom: space.sm }}>
        {t('account.mergeNote')}
      </Txt>
      <Txt muted small style={{ marginBottom: space.sm }}>
        {t('account.privacyNote')}
      </Txt>
      {mode === 'signIn' && (
        <Txt muted small>
          {t('account.forgotSoon')}
        </Txt>
      )}
    </Screen>
  );
}
