import { useEffect, useRef, useState, type ComponentType } from 'react';
import { SDK_VERSION, directionOf, useAppT, useSettings } from '@zikim/sdk';
import {
  AppTile,
  Badge,
  Box,
  Button,
  Group,
  Hero,
  Page,
  PageHeader,
  SimpleGrid,
  Text,
} from '@zikim/ui';
import { SECTIONS, type SectionId } from './sections';
import { AppSection } from './sections/AppSection';
import { TranslationsSection } from './sections/TranslationsSection';
import { FormattingSection } from './sections/FormattingSection';
import { SettingsSection } from './sections/SettingsSection';
import { GallerySection } from './sections/GallerySection';
import { StatesSection } from './sections/StatesSection';
import { SoonSection } from './sections/SoonSection';

/** Let long button labels wrap instead of being cut off (Portuguese at extra-large text). */
const WRAP = {
  root: { height: 'auto', minHeight: '3rem', paddingBlock: '0.5rem' },
  label: { whiteSpace: 'normal', textAlign: 'center' },
} as const;

const CATALOG_PATH = 'packages/sdk/CATALOG.md';

const CONTENT: Record<SectionId, ComponentType> = {
  app: AppSection,
  translations: TranslationsSection,
  formatting: FormattingSection,
  settings: SettingsSection,
  gallery: GallerySection,
  states: StatesSection,
  soon: SoonSection,
};

/**
 * The SDK tour: a home screen with one tile per section, and a screen per section.
 * Views switch with React state (the SDK has no in-app navigation yet).
 */
export default function SdkTourApp() {
  const [current, setCurrent] = useState<SectionId | null>(null);
  return current ? (
    <SectionScreen id={current} onNavigate={setCurrent} />
  ) : (
    <Home onOpen={setCurrent} />
  );
}

function Home({ onOpen }: { onOpen: (id: SectionId) => void }) {
  const { t } = useAppT();
  const { textSize } = useSettings();
  return (
    <Page>
      <Hero title={t('home.title')} subtitle={t('home.subtitle')}>
        <Group gap="xs">
          <Badge variant="white" color="zikim" tt="none" dir="ltr">
            {`SDK ${SDK_VERSION}`}
          </Badge>
          <Badge variant="white" color="zikim" tt="none">
            {t('home.sections', { count: SECTIONS.length })}
          </Badge>
        </Group>
      </Hero>
      <SimpleGrid cols={{ base: textSize === 'normal' ? 2 : 1, xs: 2, md: 3 }} spacing="md">
        {SECTIONS.map((s) => (
          <AppTile
            key={s.id}
            icon={s.icon}
            label={t(`sections.${s.id}.title`)}
            description={t(`sections.${s.id}.tile`)}
            onClick={() => onOpen(s.id)}
          />
        ))}
      </SimpleGrid>
      <Text c="dimmed" fz="sm">
        {t('home.footer')}{' '}
        <Text component="span" ff="monospace" dir="ltr" fz="sm">
          {CATALOG_PATH}
        </Text>
      </Text>
    </Page>
  );
}

function SectionScreen({
  id,
  onNavigate,
}: {
  id: SectionId;
  onNavigate: (id: SectionId | null) => void;
}) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const top = useRef<HTMLDivElement>(null);
  const index = SECTIONS.findIndex((s) => s.id === id);
  const prev = SECTIONS[index - 1];
  const next = SECTIONS[index + 1];
  const Content = CONTENT[id];
  // Arrows point in reading order: "next" is to the left in Hebrew.
  const rtl = directionOf(locale) === 'rtl';
  const forward = rtl ? '←' : '→';
  const backward = rtl ? '→' : '←';

  useEffect(() => {
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [id]);

  return (
    <Page>
      <Box ref={top} tabIndex={-1} style={{ outline: 'none' }}>
        <PageHeader
          title={t(`sections.${id}.title`)}
          description={t(`sections.${id}.description`, { version: SDK_VERSION })}
          onBack={() => onNavigate(null)}
          backLabel={t('nav.allSections')}
        />
      </Box>
      <Content />
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        {prev ? (
          <Button variant="default" styles={WRAP} onClick={() => onNavigate(prev.id)}>
            {t('nav.previous', { arrow: backward, title: t(`sections.${prev.id}.title`) })}
          </Button>
        ) : (
          <span />
        )}
        {next && (
          <Button variant="light" styles={WRAP} onClick={() => onNavigate(next.id)}>
            {t('nav.next', { arrow: forward, title: t(`sections.${next.id}.title`) })}
          </Button>
        )}
      </SimpleGrid>
    </Page>
  );
}
