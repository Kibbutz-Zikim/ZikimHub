import { useState, type FormEvent } from 'react';
import {
  directionOf,
  useAppT,
  useCollection,
  useCurrentUser,
  useFormat,
  useSettings,
} from '@zikim/sdk';
import { Alert, Button, Section, SimpleGrid, Stack, Text, TextInput } from '@zikim/ui';
import type { CustomerSource } from '../customerSource';
import { PURCHASES, type Purchase } from '../data';
import { useMoney } from '../parts';
import { buildReport, dayOf, loadPurchases, rangeProblem, startOf, type Report } from '../report';
import { XLSX_TYPE, createXlsx, type Cell, type Sheet } from '../shared-candidate/xlsx';

type Result =
  | { kind: 'done'; customers: number; total: number; complete: boolean }
  | { kind: 'empty' }
  | { kind: 'failed' };

/** Choose dates and download everyone's purchases as an Excel file. */
export function ReportScreen({ customers: source }: { customers: CustomerSource }) {
  const { t } = useAppT();
  const { locale } = useSettings();
  const format = useFormat();
  const money = useMoney();
  const me = useCurrentUser();
  const purchases = useCollection<Purchase>(PURCHASES);
  const [to, setTo] = useState(() => dayOf(new Date()));
  const [from, setFrom] = useState(() => `${dayOf(new Date()).slice(0, 8)}01`);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const problem = rangeProblem(from, to);

  function sheets(report: Report): Sheet[] {
    const heading: Cell[][] = [
      [{ value: t('report.fileTitle'), style: 'title' }],
      [
        { value: t('report.from'), style: 'bold' },
        { value: startOf(from), style: 'date' },
      ],
      [
        { value: t('report.to'), style: 'bold' },
        { value: startOf(to), style: 'date' },
      ],
      [],
    ];
    const header = (...keys: string[]): Cell[] =>
      keys.map((key) => ({ value: t(`report.${key}`), style: 'bold' }));
    const rightToLeft = directionOf(locale) === 'rtl';
    return [
      {
        name: t('report.summarySheet'),
        rightToLeft,
        widths: [32, 16, 16],
        rows: [
          ...heading,
          header('name', 'count', 'amount'),
          ...report.customers.map((c): Cell[] => [
            { value: c.name },
            { value: c.count },
            { value: c.totalAgorot / 100, style: 'money' },
          ]),
          [
            { value: t('report.grandTotal'), style: 'bold' },
            { value: report.purchases.length, style: 'bold' },
            { value: report.totalAgorot / 100, style: 'moneyBold' },
          ],
        ],
      },
      {
        name: t('report.detailsSheet'),
        rightToLeft,
        widths: [20, 32, 60, 16],
        rows: [
          ...heading,
          header('date', 'name', 'items', 'amount'),
          ...report.purchases.map((p): Cell[] => [
            { value: p.at, style: 'dateTime' },
            { value: p.name },
            { value: p.items.map((line) => `${line.name} × ${line.qty}`).join(', ') },
            { value: p.totalAgorot / 100, style: 'money' },
          ]),
          [
            { value: t('report.grandTotal'), style: 'bold' },
            null,
            null,
            { value: report.totalAgorot / 100, style: 'moneyBold' },
          ],
        ],
      },
    ];
  }

  async function download(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    setResult(null);
    if (problem) return;
    setBusy(true);
    try {
      const { records, complete } = await loadPurchases(purchases, from, to);
      const report = buildReport(records, source.customers, locale, t('report.unknown'));
      if (report.purchases.length === 0) {
        setResult({ kind: 'empty' });
        return;
      }
      saveFile(createXlsx(sheets(report)), `zikim-pub-${from}-${to}.xlsx`);
      setResult({
        kind: 'done',
        customers: report.customers.length,
        total: report.totalAgorot,
        complete,
      });
    } catch {
      setResult({ kind: 'failed' });
    } finally {
      setBusy(false);
    }
  }

  const change = (set: (day: string) => void) => (day: string) => {
    set(day);
    setResult(null);
  };

  return (
    <Section title={t('report.title')} description={t('report.about')} icon="📊">
      {!me?.isAppAdmin && (
        <Alert color="blue" variant="light">
          <Text>{t('report.onlyYours')}</Text>
        </Alert>
      )}
      <form onSubmit={(e) => void download(e)} noValidate>
        <Stack gap="lg">
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
            <TextInput
              type="date"
              label={t('report.from')}
              value={from}
              onChange={(e) => change(setFrom)(e.currentTarget.value)}
            />
            <TextInput
              type="date"
              label={t('report.to')}
              value={to}
              onChange={(e) => change(setTo)(e.currentTarget.value)}
            />
          </SimpleGrid>
          {checked && problem && (
            <Alert color="red" variant="light" role="alert">
              <Text>{t(`report.problem.${problem}`)}</Text>
            </Alert>
          )}
          <Button type="submit" loading={busy} disabled={source.status === 'loading'}>
            {t('report.download')}
          </Button>
        </Stack>
      </form>
      <Stack gap="sm" aria-live="polite">
        {result?.kind === 'done' && (
          <Alert color="green" variant="light">
            <Text>
              {t('report.done', {
                total: money(result.total),
                count: result.customers,
                from: format.date(startOf(from), { dateStyle: 'medium' }),
                to: format.date(startOf(to), { dateStyle: 'medium' }),
              })}
            </Text>
          </Alert>
        )}
        {result?.kind === 'done' && !result.complete && (
          <Alert color="red" variant="light">
            <Text>{t('report.incomplete')}</Text>
          </Alert>
        )}
        {result?.kind === 'empty' && <Text>{t('report.empty')}</Text>}
        {result?.kind === 'failed' && (
          <Alert color="red" variant="light">
            <Text>{t('report.failed')}</Text>
          </Alert>
        )}
      </Stack>
    </Section>
  );
}

function saveFile(bytes: Uint8Array<ArrayBuffer>, fileName: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: XLSX_TYPE }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Not at once: some browsers start the download a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
