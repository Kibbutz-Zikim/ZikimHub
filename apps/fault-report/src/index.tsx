import { useState } from 'react';
import { useApp, useAppT, useCurrentUser, useSettings } from '@zikim/sdk';
import { Hero, Page, Tabs } from '@zikim/ui';
import type { ReportRecord } from './data';
import { NO_FILTERS } from './logic';
import { Manage, NewReportsNotice, ReportDetails, type ListChoice } from './Manage';
import { MyReports, UpdatesNotice } from './MyReports';
import { ReportForm } from './ReportForm';
import { Tutorial } from './Tutorial';

type Screen = 'report' | 'mine' | 'manage';
const SCREEN_ICONS: Record<Screen, string> = { report: '✏️', mine: '🗂️', manage: '🛠️' };

/** Residents report something broken and follow it; the app's managers take care of the reports. */
export default function FaultReportApp() {
  const { t } = useAppT();
  const { manifest } = useApp();
  const { locale } = useSettings();
  const isManager = useCurrentUser()?.isAppAdmin === true;
  const [screen, setScreen] = useState<Screen>('report');
  // Kept here, so the managers' list is as they left it when they come back from a report.
  const [choice, setChoice] = useState<ListChoice>({ view: 'open', filters: NO_FILTERS });
  const [opened, setOpened] = useState<ReportRecord | null>(null);
  const screens: Screen[] = isManager ? ['report', 'mine', 'manage'] : ['report', 'mine'];

  if (isManager && opened) {
    return <ReportDetails record={opened} onChange={setOpened} onBack={() => setOpened(null)} />;
  }

  return (
    <Page>
      <Hero title={manifest.name[locale]} subtitle={manifest.description[locale]}>
        <Tutorial isManager={isManager} />
      </Hero>
      {isManager && screen !== 'manage' && <NewReportsNotice onOpen={() => setScreen('manage')} />}
      {screen !== 'mine' && <UpdatesNotice onOpen={() => setScreen('mine')} />}
      <Tabs
        value={screen}
        keepMounted={false}
        onChange={(value) => setScreen(screens.find((s) => s === value) ?? 'report')}
      >
        <Tabs.List mb="lg" grow>
          {screens.map((s) => (
            <Tabs.Tab key={s} value={s} mih={48} fz="md" px="xs">
              <span aria-hidden>{SCREEN_ICONS[s]} </span>
              {t(`tabs.${s}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="report">
          <ReportForm onShowMine={() => setScreen('mine')} />
        </Tabs.Panel>
        <Tabs.Panel value="mine">
          <MyReports onReport={() => setScreen('report')} />
        </Tabs.Panel>
        {isManager && (
          <Tabs.Panel value="manage">
            <Manage choice={choice} onChoice={setChoice} onOpen={setOpened} />
          </Tabs.Panel>
        )}
      </Tabs>
    </Page>
  );
}
