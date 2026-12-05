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

	it('rejects out-of-range or malformed time strings', () => {
		expect(timeOnDay(day, '24:00')).toBeNull();
		expect(timeOnDay(day, '10:60')).toBeNull();
		expect(timeOnDay(day, '10:30:60')).toBeNull();
		expect(timeOnDay(day, 'invalid')).toBeNull();
	});
});

describe('EditModal', () => {
	it('renders an accessible alert container for validation errors', () => {
		const entry = {
			id: 1,
			description: 'Review',
			start: '2026-05-15T09:00:00.000Z',
			stop: '2026-05-15T10:00:00.000Z',
			duration: 3600,
			project_id: null,
			tags: [],
		};
		const modal = new EditModal(
			App.createConfigured__({ files: {} }),
			entry,
			[],
			() => undefined,
			() => undefined,
		);
		modal.open();
		const err = modal.contentEl.querySelector('.tmt-error');
		expect(err?.getAttribute('role')).toBe('alert');
		expect(err?.getAttribute('aria-live')).toBe('polite');
	});
});
