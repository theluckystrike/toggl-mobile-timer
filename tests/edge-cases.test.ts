import { describe, expect, it } from 'vitest';
import {
	clippedSeconds,
	decimalHours,
	entrySeconds,
	formatWait,
	noteLogEdit,
	noteProjectRef,
	reportMarkdown,
	type TimeEntry,
} from '../src/logic';
import { cleanEntry, normalizeState } from '../src/service';

const NOW = Date.parse('2026-10-12T14:00:00Z');
const baseEntry = (patch: Partial<TimeEntry> = {}): TimeEntry => ({
	id: 10,
	workspace_id: 5,
	description: 'Focus session',
	project_id: null,
	project_name: 'Docs',
	start: '2026-10-12T08:30:00Z',
	stop: '2026-10-12T09:15:00Z',
	duration: 2700,
	...patch,
});

describe('defensive edge cases', () => {
	it('handles NaN and Infinity safely in decimalHours and formatWait', () => {
		expect(decimalHours(Number.NaN)).toBe('0.00');
		expect(decimalHours(Number.POSITIVE_INFINITY)).toBe('0.00');
		expect(decimalHours(Number.NEGATIVE_INFINITY)).toBe('0.00');
		expect(decimalHours(-120)).toBe('0.00');
		expect(formatWait(Number.NaN)).toBe('1 s');
		expect(formatWait(Number.POSITIVE_INFINITY)).toBe('1 s');
		expect(formatWait(-5000)).toBe('1 s');
	});

	it('handles non-finite timestamps and durations in entrySeconds and clippedSeconds', () => {
		const running = baseEntry({ stop: null, duration: -1 });
		expect(entrySeconds(running, Number.NaN)).toBe(0);
		expect(entrySeconds(baseEntry({ stop: null, duration: Number.NaN }), NOW)).toBe(0);
		expect(entrySeconds(baseEntry({ stop: null, duration: Number.POSITIVE_INFINITY }), NOW)).toBe(0);
		expect(clippedSeconds(baseEntry(), NOW, Number.NaN, NOW)).toBe(0);
		expect(clippedSeconds(baseEntry(), NOW, NOW, Number.NaN)).toBe(0);
		expect(clippedSeconds(baseEntry(), NOW, NOW, NOW - 1000)).toBe(0);
	});

	it('rejects non-finite numeric project refs in frontmatter', () => {
		expect(noteProjectRef({ 'toggl-project': Number.NaN })).toBeNull();
		expect(noteProjectRef({ 'toggl-project': Number.POSITIVE_INFINITY })).toBeNull();
		expect(noteProjectRef({ 'toggl-project': 42 })).toBe('42');
	});

	it('flattens newlines in reportMarkdown keys so tables stay valid', () => {
		const md = reportMarkdown([{ key: 'Line 1\r\nLine 2 | pipe', seconds: 3600, color: null }], 'description');
		const rows = md.split('\n');
		expect(rows).toHaveLength(4);
		expect(rows[2]).toBe('| Line 1 Line 2 \\| pipe | 1.00 |');
	});

	it('detects frontmatter and line-0 headings when a note starts with a UTF-8 BOM', () => {
		const withBomFm = '\uFEFF---\ntitle: Daily\n---\n\n## Time tracking\n\n## Next\n';
		const editFm = noteLogEdit(withBomFm, [baseEntry()], NOW, 0, 'Time tracking');
		expect(editFm.blocked).toBeUndefined();
		expect(editFm.count).toBe(1);
		expect(editFm.offset).toBe(withBomFm.indexOf('## Next'));

		const withBomHeading = '\uFEFF## Time tracking\n\n## Next\n';
		const editHeading = noteLogEdit(withBomHeading, [baseEntry()], NOW, 0, 'Time tracking');
		expect(editHeading.count).toBe(1);
		expect(editHeading.text).not.toContain('## Time tracking');
		expect(editHeading.offset).toBe(withBomHeading.indexOf('## Next'));
	});

	it('drops NaN and Infinity values in cleanEntry and normalizeState', () => {
		expect(cleanEntry({ id: Number.NaN, start: '2026-10-12T08:30:00Z' })).toBeNull();
		expect(cleanEntry({ id: Number.POSITIVE_INFINITY, start: '2026-10-12T08:30:00Z' })).toBeNull();

		const state = normalizeState({
			projects: [{ id: Number.NaN, name: 'Bad' }, { id: 1, name: 'Good' }],
			queue: [{ kind: 'stop', atMs: Number.NaN }, { kind: 'stop', atMs: NOW }],
			queueBase: { id: 1, workspaceId: Number.NaN, startMs: NOW },
			budget: { user: { sent: [NOW, Number.NaN, Number.POSITIVE_INFINITY] } },
		});
		expect(state.projects).toHaveLength(1);
		expect(state.projects[0]?.id).toBe(1);
		expect(state.queue).toHaveLength(1);
		expect(state.queueBase).toBeNull();
		expect(state.budget.user.sent).toEqual([NOW]);
	});
});
