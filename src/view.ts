import { ItemView, setIcon, type WorkspaceLeaf } from 'obsidian';
import { entrySeconds, formatClock, formatHours, formatWait } from './logic';
import { isPro } from './pro';
import type { TimeEntry } from './logic';
import type TogglMobileTimerPlugin from './main';

export const VIEW_ID = 'toggl-mobile-timer-panel';
const MAX_ROWS = 25;

const pad2 = (n: number): string => String(n).padStart(2, '0');
const hhmm = (ms: number): string => `${pad2(new Date(ms).getHours())}:${pad2(new Date(ms).getMinutes())}`;

/** The timer panel. It works on phone, tablet and desktop: the status bar does not exist on a phone, so the panel is the pill there. */
export class TimerView extends ItemView {
	private plugin: TogglMobileTimerPlugin;
	private clockEl: HTMLElement | null = null;
	private todayEl: HTMLElement | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: TogglMobileTimerPlugin) {
		super(leaf);
		this.plugin = plugin;
		this.navigation = false;
	}

	getViewType(): string {
		return VIEW_ID;
	}

	getDisplayText(): string {
		return 'Toggl timer';
	}

	getIcon(): string {
		return 'timer';
	}

	onOpen(): Promise<void> {
		this.contentEl.addClass('tmt-panel');
		this.addAction('refresh-cw', 'Refresh from Toggl', () => void this.plugin.service.refresh({ force: true }));
		this.render();
		void this.plugin.service.refresh({ background: true });
		return Promise.resolve();
	}

	onClose(): Promise<void> {
		this.clockEl = null;
		this.todayEl = null;
		this.contentEl.empty();
		return Promise.resolve();
	}

	/** Called each second by the plugin while the app is visible: updates the clock and the day total with no request. */
	tick(): void {
		const svc = this.plugin.service;
		const run = svc.current();
		if (run && this.clockEl) this.clockEl.setText(formatClock(entrySeconds(run, svc.deps.now())));
		if (this.todayEl) this.todayEl.setText(`Today ${formatHours(svc.todaySeconds())}`);
	}

	render(): void {
		const el = this.contentEl;
		el.empty();
		const svc = this.plugin.service;
		const run = svc.current();
		const status = svc.status();
		const pill = el.createDiv({ cls: `tmt-pill tmt-${status}`, attr: { role: 'status', 'aria-live': 'polite' } });
		pill.createSpan({ cls: 'tmt-dot', attr: { 'aria-hidden': 'true' } });
		pill.createSpan({ cls: 'tmt-pill-text', text: this.plugin.pillText() });
		this.clockEl = el.createDiv({
			cls: 'tmt-clock',
			text: run ? formatClock(entrySeconds(run, svc.deps.now())) : '0:00:00',
			attr: { role: 'timer', 'aria-label': 'Running timer' },
		});
		this.todayEl = el.createDiv({ cls: 'tmt-today', text: `Today ${formatHours(svc.todaySeconds())}` });
		this.buttons(el, run !== null);
		this.meta(el);
		this.list(el);
	}

	private buttons(el: HTMLElement, running: boolean): void {
		const row = el.createDiv({ cls: 'tmt-buttons' });
		if (running) {
			const stop = row.createEl('button', { cls: 'mod-warning', text: 'Stop' });
			stop.addEventListener('click', () => void this.plugin.service.stop());
			const sw = row.createEl('button', { text: 'Switch' });
			sw.addEventListener('click', () => this.plugin.openStart('Switch timer'));
		} else {
			const start = row.createEl('button', { cls: 'mod-cta', text: 'Start' });
			start.addEventListener('click', () => this.plugin.openStart('Start timer'));
		}
	}

	private meta(el: HTMLElement): void {
		const svc = this.plugin.service;
		const meta = el.createDiv({ cls: 'tmt-meta' });
		const wait = svc.waitMs();
		const status = svc.status();
		const parts = [`${svc.requestsLeft()} of 30 requests left this hour`];
		if (status === 'limited' && wait > 0) parts.unshift(`Toggl asks us to wait ${formatWait(wait)}`);
		if (status === 'offline') parts.unshift('No connection to Toggl');
		meta.createDiv({ text: parts.join('. ') + '.' });
		const queued = svc.pending();
		if (queued > 0) {
			const q = meta.createDiv({ cls: 'tmt-queue', text: `${queued} ${queued === 1 ? 'change waits' : 'changes wait'} to be sent. ` });
			q.createEl('a', { text: 'Send now', href: '#' }).addEventListener('click', (e) => {
				e.preventDefault();
				void svc.flushQueue();
			});
		}
	}

	private list(el: HTMLElement): void {
		const rows = this.plugin.service.todayEntries().filter((e) => e.stop !== null || e.id < 0);
		const box = el.createDiv({ cls: 'tmt-list', attr: rows.length > 0 ? { role: 'list', 'aria-label': 'Finished entries today' } : {} });
		if (rows.length === 0) {
			box.createDiv({ cls: 'tmt-empty', text: 'No finished entries today.' });
			return;
		}
		for (const e of rows.slice(0, MAX_ROWS)) this.row(box, e);
		if (!isPro()) box.createDiv({ cls: 'tmt-hint', text: 'Pro: edit or delete an entry.' });
	}

	private row(box: HTMLElement, e: TimeEntry): void {
		const r = box.createDiv({ cls: 'tmt-row', attr: { role: 'listitem' } });
		const start = Date.parse(e.start);
		const stop = e.stop ? Date.parse(e.stop) : Number.NaN;
		const startLabel = Number.isFinite(start) ? hhmm(start) : '--:--';
		const stopLabel = e.stop ? (Number.isFinite(stop) ? hhmm(stop) : '--:--') : '...';
		r.createSpan({ cls: 'tmt-time', text: `${startLabel}-${stopLabel}` });
		const dot = r.createSpan({ cls: 'tmt-proj-dot', attr: { 'aria-hidden': 'true' } });
		if (e.project_color) dot.setCssProps({ '--tmt-color': e.project_color });
		const desc = e.description || '(no description)';
		r.createSpan({ cls: 'tmt-desc', text: desc });
		r.createSpan({ cls: 'tmt-dur', text: formatHours(entrySeconds(e, this.plugin.service.deps.now())) });
		if (isPro() && e.id > 0) {
			const b = r.createEl('button', { cls: 'clickable-icon tmt-edit', attr: { 'aria-label': `Edit entry ${desc}` } });
			setIcon(b, 'pencil');
			b.addEventListener('click', () => this.plugin.editEntry(e));
		}
	}
}
