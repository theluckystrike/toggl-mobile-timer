import { App } from 'obsidian';
import { describe, expect, it } from 'vitest';
import { EditModal, StartModal, timeOnDay } from '../src/modals';
import type { StartRequest } from '../src/service';

function open(): { input: HTMLInputElement; sent: StartRequest[] } {
	const sent: StartRequest[] = [];
	const modal = new StartModal(App.createConfigured__({ files: {} }), { title: 'Start timer', description: 'Note', projects: [], projectId: null, defaultProjectName: '', tagNames: [], onSubmit: (r) => sent.push(r) });
	modal.open();
	const input = modal.contentEl.querySelector('input');
	if (!input) throw new Error('no description box');
	return { input, sent };
}

describe('StartModal', () => {
	it('Enter starts the timer', () => {
		const { input, sent } = open();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
		expect(sent).toEqual([{ description: 'Note', projectId: null, tags: [] }]);
	});

	it('Enter that confirms an input method word does not start the timer', () => {
		const { input, sent } = open();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }));
		expect(sent).toEqual([]);
	});
});

describe('timeOnDay', () => {
	const day = new Date(2026, 4, 15, 12, 0, 0, 0).getTime();

	it('parses HH:mm and HH:mm:ss time values', () => {
		const hm = timeOnDay(day, '09:30');
		expect(hm).not.toBeNull();
		expect(new Date(hm!).getHours()).toBe(9);
		expect(new Date(hm!).getMinutes()).toBe(30);
		expect(new Date(hm!).getSeconds()).toBe(0);

		const hms = timeOnDay(day, '14:05:42');
		expect(hms).not.toBeNull();
		expect(new Date(hms!).getHours()).toBe(14);
		expect(new Date(hms!).getMinutes()).toBe(5);
		expect(new Date(hms!).getSeconds()).toBe(42);
	});

	it('rejects out-of-range, malformed, or non-finite day timestamps', () => {
		expect(timeOnDay(day, '24:00')).toBeNull();
		expect(timeOnDay(day, '10:60')).toBeNull();
		expect(timeOnDay(day, '10:30:60')).toBeNull();
		expect(timeOnDay(day, 'invalid')).toBeNull();
		expect(timeOnDay(Number.NaN, '09:30')).toBeNull();
	});
});

describe('EditModal', () => {
	const baseEntry = {
		id: 1,
		description: 'Review',
		start: '2026-05-15T09:00:00.000Z',
		stop: '2026-05-15T10:00:00.000Z',
		duration: 3600,
		project_id: null,
		tags: [],
	};

	it('renders an accessible alert container for validation errors', () => {
		const modal = new EditModal(
			App.createConfigured__({ files: {} }),
			baseEntry,
			[],
			() => undefined,
			() => undefined,
		);
		modal.open();
		const err = modal.contentEl.querySelector('.tmt-error');
		expect(err?.getAttribute('role')).toBe('alert');
		expect(err?.getAttribute('aria-live')).toBe('polite');
	});

	it('saves on Enter when not composing and ignores IME Enter', () => {
		const saved: unknown[] = [];
		const modal = new EditModal(
			App.createConfigured__({ files: {} }),
			baseEntry,
			[],
			(r) => saved.push(r),
			() => undefined,
		);
		modal.open();
		const input = modal.contentEl.querySelector('input');
		if (!input) throw new Error('no input');
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }));
		expect(saved).toHaveLength(0);
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
		expect(saved).toHaveLength(1);
	});

	it('guards against invalid entry timestamps without producing NaN times', () => {
		const saved: unknown[] = [];
		const modal = new EditModal(
			App.createConfigured__({ files: {} }),
			{ ...baseEntry, start: 'not-a-date', stop: 'also-invalid' },
			[],
			(r) => saved.push(r),
			() => undefined,
		);
		modal.open();
		const inputs = Array.from(modal.contentEl.querySelectorAll('input'));
		expect(inputs.every((i) => !i.value.includes('NaN'))).toBe(true);
		inputs[0]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
		expect(saved).toHaveLength(0);
		const err = modal.contentEl.querySelector('.tmt-error');
		expect(err?.textContent).toContain('Enter the start and stop time');
	});
});
