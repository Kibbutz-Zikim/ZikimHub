import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useSettings } from '@zikim/sdk';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Group,
  Modal,
  OptionCard,
  Page,
  PageHeader,
  Section,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@zikim/ui';
import type { RegisteredApp } from '../apps/registeredApp';
import { useAuth } from '../auth/AuthProvider';
import { squarePhoto } from './resizeImage';

const EMOJI = [
  '🐢',
  '🐬',
  '🦊',
  '🐱',
  '🐶',
  '🦉',
  '🐝',
  '🦋',
  '🌻',
  '🌵',
  '🍉',
  '🍋',
  '⚽',
  '🎨',
  '🎸',
  '🚲',
  '⭐',
  '🌊',
];
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

type Mode = 'initials' | 'emoji' | 'photo';
type Notice = { kind: 'ok' | 'error'; text: string } | null;

/** The signed-in person's own page: picture, name, roles and signing out. */
export function Profile({ apps }: { apps: RegisteredApp[] }) {
  const { t } = useTranslation('hub');
  const navigate = useNavigate();
  const { locale, textSize } = useSettings();
  const { user, client, refresh, signOut } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user?.displayName ?? '');
  const [busy, setBusy] = useState<'name' | 'picture' | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [nameError, setNameError] = useState(false);
  const [choosingEmoji, setChoosingEmoji] = useState(false);
  const [confirmEverywhere, setConfirmEverywhere] = useState(false);

  if (!user || !client) return null;
  const me = user;
  const profiles = client.schema('hub').from('profiles');
  const photos = client.storage.from('avatars');
  const isChild = me.kind === 'child';
  const mode: Mode = me.avatarUrl ? 'photo' : me.avatarEmoji ? 'emoji' : 'initials';
  const cols = textSize === 'xlarge' ? 1 : isChild ? 2 : 3;

  async function save(change: Record<string, unknown>, ok: string) {
    setBusy('picture');
    setNotice(null);
    const { error } = await profiles.update(change).eq('id', me.id);
    setBusy(null);
    if (error) {
      setNotice({ kind: 'error', text: t('profile.saveFailed') });
      return false;
    }
    setNotice({ kind: 'ok', text: ok });
    refresh();
    return true;
  }

  async function removePhotoFiles() {
    const { data } = await photos.list(me.id);
    if (data && data.length > 0) await photos.remove(data.map((f) => `${me.id}/${f.name}`));
  }

  async function chooseInitials() {
    setChoosingEmoji(false);
    if (await save({ avatar_emoji: null, avatar_path: null }, t('profile.pictureSaved'))) {
      await removePhotoFiles();
    }
  }

  async function pickEmoji(emoji: string) {
    if (await save({ avatar_emoji: emoji, avatar_path: null }, t('profile.pictureSaved'))) {
      setChoosingEmoji(false);
      await removePhotoFiles();
    }
  }

  async function uploadPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > MAX_PHOTO_BYTES) {
      setNotice({ kind: 'error', text: t('profile.photoNotImage') });
      return;
    }
    setBusy('picture');
    setNotice(null);
    try {
      const blob = await squarePhoto(file);
      const path = `${me.id}/avatar.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
      await removePhotoFiles();
      const { error } = await photos.upload(path, blob, { upsert: true, contentType: blob.type });
      if (error) throw error;
      setBusy(null);
      await save({ avatar_path: path, avatar_emoji: null }, t('profile.pictureSaved'));
      setChoosingEmoji(false);
    } catch {
      setBusy(null);
      setNotice({ kind: 'error', text: t('profile.photoFailed') });
    }
  }

  async function saveName(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 60) {
      setNameError(true);
      return;
    }
    setNameError(false);
    setBusy('name');
    setNotice(null);
    const { error } = await profiles.update({ display_name: trimmed }).eq('id', me.id);
    setBusy(null);
    setNotice(
      error
        ? { kind: 'error', text: t('profile.saveFailed') }
        : { kind: 'ok', text: t('profile.nameSaved') },
    );
    if (!error) refresh();
  }

  const appName = (slug: string) =>
    apps.find((a) => a.manifest.slug === slug)?.manifest.name[locale] ?? slug;

  return (
    <Page>
      <PageHeader title={t('profile.title')} onBack={() => navigate('/')} />

      {notice && (
        <Alert color={notice.kind === 'ok' ? 'green' : 'red'} variant="light" role="status">
          <Text>{notice.text}</Text>
        </Alert>
      )}

      <Section title={t('profile.picture')} description={t('profile.pictureHint')} icon="🖼️">
        <Stack gap="lg">
          <Group gap="md" wrap="nowrap">
            <Avatar
              name={me.displayName}
              seed={me.id}
              src={me.avatarUrl}
              emoji={me.avatarEmoji}
              size="xl"
            />
            <Text fz="xl" fw={700} dir="auto">
              {me.displayName}
            </Text>
          </Group>

          <SimpleGrid cols={cols} spacing="sm" role="group" aria-label={t('profile.picture')}>
            <OptionCard
              selected={mode === 'initials' && !choosingEmoji}
              onClick={() => void chooseInitials()}
            >
              <Stack gap={6} align="center">
                <Avatar name={me.displayName} seed={me.id} size="sm" />
                <Text component="span" fw={600}>
                  {t('profile.useInitials')}
                </Text>
              </Stack>
            </OptionCard>
            <OptionCard
              selected={mode === 'emoji' || choosingEmoji}
              onClick={() => setChoosingEmoji(true)}
            >
              <Stack gap={6} align="center">
                <Avatar
                  name={me.displayName}
                  seed={me.id}
                  emoji={me.avatarEmoji ?? '🐢'}
                  size="sm"
                />
                <Text component="span" fw={600}>
                  {t('profile.useEmoji')}
                </Text>
              </Stack>
            </OptionCard>
            {!isChild && (
              <OptionCard
                selected={mode === 'photo' && !choosingEmoji}
                onClick={() => fileInput.current?.click()}
              >
                <Stack gap={6} align="center">
                  <Avatar name={me.displayName} seed={me.id} emoji="📷" size="sm" />
                  <Text component="span" fw={600}>
                    {mode === 'photo' ? t('profile.changePhoto') : t('profile.usePhoto')}
                  </Text>
                </Stack>
              </OptionCard>
            )}
          </SimpleGrid>

          {!isChild && (
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              aria-label={t('profile.usePhoto')}
              onChange={(e) => void uploadPhoto(e)}
            />
          )}
          {busy === 'picture' && <Text c="dimmed">{t('profile.saving')}</Text>}
          {isChild && <Text c="dimmed">{t('profile.childNoPhoto')}</Text>}

          {choosingEmoji && (
            <SimpleGrid
              cols={{ base: textSize === 'xlarge' ? 3 : 4, sm: 6 }}
              spacing="sm"
              role="group"
              aria-label={t('profile.chooseEmoji')}
            >
              {EMOJI.map((emoji) => (
                <Button
                  key={emoji}
                  variant={me.avatarEmoji === emoji ? 'light' : 'default'}
                  aria-pressed={me.avatarEmoji === emoji}
                  aria-label={t('profile.emojiLabel', { emoji })}
                  fz="1.75rem"
                  h="3.5rem"
                  onClick={() => void pickEmoji(emoji)}
                  disabled={busy !== null}
                >
                  {emoji}
                </Button>
              ))}
            </SimpleGrid>
          )}
        </Stack>
      </Section>

      <Section title={t('profile.name')} description={t('profile.nameHint')} icon="✏️">
        <form onSubmit={saveName} noValidate>
          <Stack gap="md">
            <TextInput
              label={t('profile.nameLabel')}
              dir="auto"
              maxLength={60}
              autoComplete="nickname"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              error={nameError ? t('profile.nameInvalid') : undefined}
            />
            <Button
              type="submit"
              loading={busy === 'name'}
              disabled={name.trim() === me.displayName}
            >
              {t('profile.saveName')}
            </Button>
          </Stack>
        </form>
      </Section>

      <Section title={t('profile.roles')} icon="🏷️">
        <Group gap="sm">
          <Badge size="lg" tt="none" variant="light">
            {isChild ? t('profile.roleChild') : t('profile.roleMember')}
          </Badge>
          {me.isHubAdmin && (
            <Badge size="lg" tt="none" color="sunset" variant="light">
              {t('profile.roleHubAdmin')}
            </Badge>
          )}
          {me.appAdminOf.map((slug) => (
            <Badge key={slug} size="lg" tt="none" color="green" variant="light">
              {t('profile.roleAppAdmin', { app: appName(slug) })}
            </Badge>
          ))}
        </Group>
      </Section>

      <Section title={t('profile.signOutTitle')} description={t('profile.signOutHint')} icon="🚪">
        <Stack gap="sm">
          <Button variant="light" onClick={() => void signOut()}>
            {t('profile.signOut')}
          </Button>
          <Button variant="subtle" color="red" onClick={() => setConfirmEverywhere(true)}>
            {t('profile.signOutEverywhere')}
          </Button>
        </Stack>
      </Section>

      <Button variant="subtle" onClick={() => navigate('/settings')}>
        {t('profile.toSettings')}
      </Button>

      <Modal
        opened={confirmEverywhere}
        onClose={() => setConfirmEverywhere(false)}
        title={t('profile.everywhereTitle')}
        closeButtonProps={{ 'aria-label': t('profile.cancel') }}
      >
        <Stack gap="md">
          <Text>{t('profile.everywhereText')}</Text>
          <Button color="red" onClick={() => void signOut(true)}>
            {t('profile.signOutEverywhere')}
          </Button>
          <Button variant="default" onClick={() => setConfirmEverywhere(false)}>
            {t('profile.cancel')}
          </Button>
        </Stack>
      </Modal>
    </Page>
  );
}
