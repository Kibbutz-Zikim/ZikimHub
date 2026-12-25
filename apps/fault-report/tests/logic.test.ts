import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLocalDataBackend, type Collection, type RecordData } from '@zikim/sdk';
import {
  isPhoto,
  isReport,
  PHOTOS,
  REPORTS,
  type Photo,
  type Report,
  type ReportRecord,
} from '../src/data';
import {
  filterReports,
  isUpdate,
  latest,
  markReport,
  missingFields,
  NO_FILTERS,
  sendReport,
  urgentFirst,
} from '../src/logic';

const REPORT: Report = {
  category: 'plumbing',
  urgency: 'normal',
  location: 'Next to the example building',
  description: 'A tap is leaking',
  lang: 'en',
  status: 'new',
  open: true,
  photoId: null,
};
const record = (data: Partial<Report>, updatedAt = '2026-01-02T10:00:00Z'): ReportRecord => ({
  id: JSON.stringify(data),
  data: { ...REPORT, ...data },
  ownerId: 'u1',
  ownerName: 'Tester One',
  isMine: true,
  visibility: 'private',
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt,
});

let backend = createLocalDataBackend('u1', 'Tester One');
function collection<T extends RecordData>(name: string): Collection<T> {
  return {
    list: (options = {}) => backend.list('test', name, options),
    get: (id) => backend.get('test', name, id),
    add: (data, options) => backend.add('test', name, data, options?.visibility ?? 'members'),
    update: (id, data) => backend.update('test', name, id, data),
    remove: (id) => backend.remove('test', name, id),
  } as Collection<T>;
}
const reports = collection<Report>(REPORTS);
const photos = collection<Photo>(PHOTOS);
const DRAFT = {
  category: 'electricity',
  urgency: 'urgent',
  location: ' Example path ',
  position: null,
  description: ' A lamp is out ',
} as const;
const PICTURE = 'data:image/jpeg;base64,AAAA';

beforeEach(() => {
  localStorage.clear();
  backend = createLocalDataBackend('u1', 'Tester One');
});

describe('sending a report', () => {
  it('names the fields that are missing, in screen order', () => {
    expect(
      missingFields({
        category: null,
        urgency: 'normal',
        location: '  ',
        position: null,
        description: '',
      }),
    ).toEqual(['category', 'location', 'description']);
    expect(missingFields(DRAFT)).toEqual([]);
  });

  it('saves the report and its picture privately', async () => {
    await sendReport(reports, photos, DRAFT, PICTURE, 'he');
    const [saved] = await reports.list();
    const [picture] = await photos.list();
    expect(saved).toMatchObject({
      visibility: 'private',
      data: {
        location: 'Example path',
        description: 'A lamp is out',
        status: 'new',
        open: true,
        photoId: picture?.id,
      },
    });
    expect(picture?.visibility).toBe('private');
  });

  it('saves the exact location only when it was added', async () => {
    const position = { latitude: 10.12345, longitude: 20.54321, accuracy: 8 };
    await sendReport(reports, photos, DRAFT, null, 'he');
    await sendReport(reports, photos, { ...DRAFT, position }, null, 'he');
    const saved = (await reports.list()).map((r) => r.data.position);
    expect(saved).toHaveLength(2);
    expect(saved).toEqual(expect.arrayContaining([undefined, position]));
  });

  it('leaves no picture behind when the report fails', async () => {
    const failing = { ...reports, add: vi.fn().mockRejectedValue(new Error('offline')) };
    await expect(sendReport(failing, photos, DRAFT, PICTURE, 'he')).rejects.toThrow('offline');
    expect(await photos.list()).toEqual([]);
  });
});

describe('managing reports', () => {
  it('changes only the status, and whether the report is open', async () => {
    const { id } = await reports.add(REPORT);
    expect((await markReport(reports, id, 'handled')).data).toEqual({
      ...REPORT,
      status: 'handled',
      open: false,
    });
    expect((await markReport(reports, id, 'read')).data.open).toBe(true);
  });

  it('filters by type, urgency and status together', () => {
    const wanted = record({ category: 'home', urgency: 'urgent', status: 'read' });
    const all = [wanted, record({ category: 'home' }), record({ urgency: 'urgent' })];
    expect(filterReports(all, NO_FILTERS)).toHaveLength(3);
    expect(filterReports(all, { ...NO_FILTERS, category: 'home' })).toHaveLength(2);
    expect(filterReports(all, { category: 'home', urgency: 'urgent', status: 'read' })).toEqual([
      wanted,
    ]);
  });

  it('puts urgent reports first', () => {
    const sorted = urgentFirst([
      record({ urgency: 'low' }),
      record({ urgency: 'normal' }),
      record({ urgency: 'urgent' }),
    ]);
    expect(sorted.map((r) => r.data.urgency)).toEqual(['urgent', 'normal', 'low']);
  });
});

describe('updates for the resident', () => {
  it('counts a change after they last looked, but not their own new report', () => {
    const read = record({ status: 'read' });
    expect(isUpdate(read, '')).toBe(true);
    expect(isUpdate(read, '2026-01-02T09:00:00Z')).toBe(true);
    expect(isUpdate(read, '2026-01-02T10:00:00Z')).toBe(false);
    expect(isUpdate(record({ status: 'new' }), '')).toBe(false);
  });

  it('compares times written in different ways', () => {
    expect(latest(['2026-01-02T10:00:00+00:00', '2026-01-02T11:30:00+02:00'])).toBe(
      '2026-01-02T10:00:00+00:00',
    );
    expect(latest([])).toBe('');
  });
});

it('skips records that do not fit', () => {
  expect(isReport(REPORT)).toBe(true);
  expect(isReport({ ...REPORT, category: 'something else' })).toBe(false);
  expect(isReport({})).toBe(false);
  expect(isReport({ ...REPORT, position: { latitude: 10, longitude: 20, accuracy: 5 } })).toBe(
    true,
  );
  expect(isReport({ ...REPORT, position: { latitude: 'x', longitude: 20, accuracy: 5 } })).toBe(
    false,
  );
  expect(isPhoto({ dataUrl: PICTURE })).toBe(true);
  expect(isPhoto({ dataUrl: 'https://example.test/a.jpg' })).toBe(false);
});
