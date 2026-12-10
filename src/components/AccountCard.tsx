// The "Account" card at the top of Settings: sign in, see sync status, sign out, delete account.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Card, CardTitle, confirm, Row, toast, Txt } from '@/components/ui';
import { deviceLocale } from '@/i18n';
import { useApp } from '@/store/useApp';
import { deleteAccount, signOut } from '@/sync/account';
import { syncNow, useSync } from '@/sync/sync';
import { useNow } from '@/timers/useTimers';
import { colors, space } from '@/theme';

function syncedText(lastSync: number | null, now: number, t: (k: 'account.justNow') => string) {
  if (!lastSync) return null;
  if (now - lastSync < 60_000) return t('account.justNow');
  const d = new Date(lastSync);
  const time = d.toLocaleTimeString(deviceLocale(), { hour: '2-digit', minute: '2-digit' });
  return new Date(now).toDateString() === d.toDateString() ? time : `${d.toLocaleDateString(deviceLocale(), { day: 'numeric', month: 'short' })} ${time}`;
}

export function AccountCard() {
  const { t } = useTranslation();
  const session = useSync(s => s.session);
  const status = useSync(s => s.status);
  const error = useSync(s => s.error);
  const lastSync = useApp(s => s.sync.lastSync);
  const unsent = useApp(s => Object.keys(s.sync.dirty).length);
  const now = useNow(!!session, 30_000);
  const [busy, setBusy] = useState(false);

  if (!session) {
    return (
      <Card>
        <CardTitle icon="account">{t('account.title')}</CardTitle>
        <Txt muted style={{ marginBottom: space.md }}>
          {t('account.signedOutHint')}
        </Txt>
        <Button title={t('account.openSignIn')} onPress={() => router.push('/account')} />
      </Card>
    );
  }

  const when = syncedText(lastSync, now, t);
  const line =
    status === 'syncing'
      ? t('account.syncing')
      : status === 'offline'
        ? t('account.offline')
        : status === 'error'
          ? t('account.syncError', { msg: error ?? '' })
          : unsent
            ? t('account.unsent', { count: unsent })
            : when
              ? t('account.syncedAt', { when })
              : t('account.notSynced');

  const doSignOut = async () => {
    setBusy(true);
    let r = await signOut();
    if (r === 'unsent' && (await confirm(t('account.signOutUnsent'), t('account.signOut'), t('common.cancel')))) r = await signOut(true);
    setBusy(false);
    if (r === 'ok') {
      toast(t('account.signedOut'));
      router.replace('/');
    }
  };

  const doDelete = async () => {
    if (!(await confirm(t('account.deleteConfirm'), t('account.deleteAccount'), t('common.cancel')))) return;
    setBusy(true);
    const err = await deleteAccount();
    setBusy(false);
    if (err) return toast(t(`account.${err}`));
    toast(t('account.deleted'));
    router.replace('/');
  };

  return (
    <Card>
      <CardTitle icon="account">{t('account.title')}</CardTitle>
      <Txt style={{ marginBottom: space.xs }}>{t('account.signedInAs', { email: session.user.email ?? '' })}</Txt>
      <Txt small muted={status !== 'error'} style={[{ marginBottom: space.md }, status === 'error' && { color: colors.critical }]}>
        {line}
      </Txt>
      <Row>
        <Button variant="ghost" title={t('account.syncNow')} onPress={() => void syncNow()} disabled={busy || status === 'syncing'} style={{ flex: 1 }} />
        <Button variant="ghost" title={t('account.signOut')} onPress={doSignOut} disabled={busy} style={{ flex: 1 }} />
      </Row>
      <Txt muted small style={{ marginTop: space.sm, marginBottom: space.md }}>
        {t('account.signOutNote')}
      </Txt>
      <Button variant="danger" small title={t('account.deleteAccount')} onPress={doDelete} disabled={busy} />
    </Card>
  );
}
