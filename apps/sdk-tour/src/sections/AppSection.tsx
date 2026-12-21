import {
  SDK_VERSION,
  SUPPORTED_LOCALES,
  LOCALE_NATIVE_NAMES,
  directionOf,
  useApp,
  useAppT,
  useSettings,
} from '@zikim/sdk';
import { Badge, Group, SimpleGrid, Stack, Text } from '@zikim/ui';
import { CodeSample, Demo, Fact } from '../parts';

const APP_CODE = `import { useApp, SDK_VERSION } from '@zikim/sdk';

const { manifest, basePath } = useApp();
// the tile name in the resident's language
manifest.name[locale];
// ['member'] or ['member', 'child']
manifest.roles;
// '/apps/<slug>'
basePath;
// put this in manifest.json "sdkVersion"
SDK_VERSION;`;

const NAME_CODE = `const { locale } = useSettings();
<Text lang={l} dir={directionOf(l)}>{manifest.name[l]}</Text>`;

export function AppSection() {
  const { t } = useAppT();
  const { manifest, basePath } = useApp();
  const { locale } = useSettings();
  const upToDate = manifest.sdkVersion === SDK_VERSION;

  return (
    <Stack gap="xl">
      <Demo icon="🧩" title={t('app.context.title')} description={t('app.context.description')}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
          <Fact label={t('app.context.name')}>
            {manifest.icon} {manifest.name[locale]}
          </Fact>
          <Fact label={t('app.context.descriptionLabel')}>{manifest.description[locale]}</Fact>
          <Fact label={t('app.context.path')}>
            <Text component="span" ff="monospace" dir="ltr">
              {basePath}
            </Text>
          </Fact>
          <Fact label={t('app.context.roles')}>
            <Group gap="xs">
              {manifest.roles.map((role) => (
                <Badge key={role} variant="light" tt="none">
                  {t(`app.roles.${role}`)}
                </Badge>
              ))}
            </Group>
          </Fact>
          <Fact label={t('app.context.environments')}>
            <Group gap="xs">
              {manifest.environments.map((env) => (
                <Badge key={env} variant="light" color="sunset" tt="none">
                  {t(`app.environments.${env}`)}
                </Badge>
              ))}
            </Group>
          </Fact>
          <Fact label={t('app.context.sdk')}>
            <Group gap="xs">
              <Text component="span" ff="monospace" dir="ltr">
                {manifest.sdkVersion}
              </Text>
              <Badge variant="light" color={upToDate ? 'green' : 'yellow'} tt="none">
                {upToDate ? t('app.context.upToDate') : t('app.context.outdated', { SDK_VERSION })}
              </Badge>
            </Group>
          </Fact>
        </SimpleGrid>
        <CodeSample code={APP_CODE} />
      </Demo>

      <Demo
        icon="🌍"
        title={t('app.names.title')}
        description={t('app.names.description')}
        code={NAME_CODE}
      >
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
          {SUPPORTED_LOCALES.map((l) => (
            <Fact key={l} label={LOCALE_NATIVE_NAMES[l]}>
              <Text component="span" lang={l} dir={directionOf(l)} fw={600}>
                {manifest.name[l]}
              </Text>
            </Fact>
          ))}
        </SimpleGrid>
      </Demo>

      <Demo icon="📄" title={t('app.manifest.title')} description={t('app.manifest.description')}>
        <CodeSample code={JSON.stringify(manifest, null, 2)} />
      </Demo>
    </Stack>
  );
}
