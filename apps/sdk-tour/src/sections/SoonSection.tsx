import { useAppT } from '@zikim/sdk';
import { Badge, Group, IconBubble, SimpleGrid, Stack, Text } from '@zikim/ui';
import { Demo, Fact } from '../parts';

const ITEMS = [
  { id: 'user', icon: '🙂' },
  { id: 'data', icon: '🗄️' },
  { id: 'navigation', icon: '🧭' },
  { id: 'media', icon: '🖼️' },
  { id: 'notifications', icon: '🔔' },
  { id: 'components', icon: '🧱' },
] as const;

const STANDIN_CODE = `// src/data.ts: stand-ins with the shape of the coming APIs
export interface CurrentUser {
  id: string;
  displayName: string;
  avatar: string | null;
  // never email or phone
  roles: ('member' | 'child')[];
}

export async function getCurrentUser(): Promise<CurrentUser> {
  return { id: 'demo-1', displayName: 'Demo resident', avatar: null, roles: ['member'] };
}

// localStorage keys start with zikim.app.<slug>.
const KEY = 'zikim.app.<slug>.items';
export async function listItems(): Promise<Item[]> {
  return JSON.parse(localStorage.getItem(KEY) ?? '[]');
}`;

export function SoonSection() {
  const { t } = useAppT();
  return (
    <Stack gap="xl">
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        {ITEMS.map((item) => (
          <Demo key={item.id} icon={item.icon} title={t(`soon.items.${item.id}.title`)}>
            <Stack gap="md">
              <Group>
                <Badge variant="light" color="sunset" tt="none">
                  {t('soon.badge')}
                </Badge>
              </Group>
              <Fact label={t('soon.coming')}>
                <Text fw={400}>{t(`soon.items.${item.id}.coming`)}</Text>
              </Fact>
              <Fact label={t('soon.meanwhile')}>
                <Text fw={400}>{t(`soon.items.${item.id}.meanwhile`)}</Text>
              </Fact>
            </Stack>
          </Demo>
        ))}
      </SimpleGrid>
      <Demo
        icon="🧪"
        title={t('soon.standins.title')}
        description={t('soon.standins.description')}
        code={STANDIN_CODE}
      >
        <Group gap="md" wrap="nowrap" align="flex-start">
          <IconBubble size="md" color="sand">
            💡
          </IconBubble>
          <Text>{t('soon.standins.tip')}</Text>
        </Group>
      </Demo>
    </Stack>
  );
}
