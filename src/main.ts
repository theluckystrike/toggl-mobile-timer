import { Notice, Platform, Plugin, TFile, type Editor, type WorkspaceLeaf } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { createGitHubSponsors } from './license/github-obsidian';
import { TogglClient, obsidianHttp } from './client';
import { appSession, type TimerSession } from './lifecycle';
import { entrySeconds, findProject, formatClock, formatHours, formatWait, noteLogEdit, noteDescription, noteProjectRef, todaySummaryMarkdown } from './logic';
import { EditModal, StartModal } from './modals';
import { SPONSORS, bindPro, isPro, resetPro, proNotice } from './pro';
import { renderReport } from './report';
import { TimerService, emptyState, type StartRequest } from './service';
import { DEFAULT_SETTINGS, TogglMobileTimerSettingTab, type TogglMobileTimerSettings } from './settings';
import { TimerView, VIEW_ID } from './view';
import type { TimeEntry } from './logic';
import { setupHello } from './hello/index';
import WHATS_NEW from './whats-new.json';

/** How often to ask the license state whether a check is due. It sends a request only when signed in and due (7 days). */
const PRO_TICK_MS = 6 * 60 * 60 * 1000;
/** Wait before data.json is written after a change, so a burst of changes is one write. */
const SAVE_DELAY_MS = 400;

interface SavedData {
	settings?: Partial<TogglMobileTimerSettings>;
	state?: unknown;
}

export default class TogglMobileTimerPlugin extends Plugin {
	settings: TogglMobileTimerSettings = { ...DEFAULT_SETTINGS };
	/** GitHub Sponsors Pro state. Created in onload; null before that. */
	pro: SponsorsManager | null = null;
	service: TimerService = this.makeService(emptyState());
	private settingTab: TogglMobileTimerSettingTab | null = null;
	private statusEl: HTMLElement | null = null;
	private ribbonEl: HTMLElement | null = null;
	private saveTimer: number | null = null;
	private unloaded = false;
	private saving: Promise<void> = Promise.resolve();
	private session: TimerSession | null = null;
	private waiting = true;

	async onload(): Promise<void> {
		// First: "What's new" reads its state before the settings load (packages/hello). It does not wait.
		setupHello(this, WHATS_NEW);
		const session = await appSession(this.app, async () => (await this.loadData()) as SavedData | null);
		if (this.unloaded) return;
		this.session = session;
		this.settings = session.data.settings;
		this.service = this.makeService(session.data.state);
		// No request here: a request needs a GitHub sign in first (Settings, Pro, Sign in with GitHub).
		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		this.settingTab = new TogglMobileTimerSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);
		this.register(pro.onChange(() => this.onProChange()));
		this.register(this.service.onChange(() => this.refreshChrome()));
		this.registerView(VIEW_ID, (leaf) => new TimerView(leaf, this));
		this.ribbonEl = this.addRibbonIcon('timer', 'Toggl timer: start or stop', () => this.toggle());
		this.addCommands();
		this.registerMarkdownCodeBlockProcessor('toggl-report', (source, el, ctx) => renderReport(this, source, el, ctx));
		this.registerEvents();
		session.claim({
			settled: () => this.service.settled(),
			write: (data) => this.saveData(data),
			resume: () => {
				if (this.unloaded) return;
				this.waiting = false;
				this.refreshChrome();
				void this.service.refresh({ background: true });
			},
			failed: () => { if (!this.unloaded) new Notice('Timer save failed. Queued changes are kept in memory. Re-enable to retry.'); },
		});
		this.app.workspace.onLayoutReady(() => {
			if (this.unloaded) return;
			this.refreshChrome();
			void this.service.refresh({ background: true });
			void pro.refresh();
			this.registerInterval(window.setInterval(() => void pro.refresh(), PRO_TICK_MS));
			this.registerInterval(window.setInterval(() => this.tick(), 1000));
		});
	}

	onunload(): void {
		this.unloaded = true;
		this.service.dispose();
		if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
		this.saveTimer = null;
		this.statusEl = null;
		this.ribbonEl = null;
		void this.saveNow();
		resetPro();
	}

	private makeService(state: ReturnType<typeof emptyState>): TimerService {
		const client = new TogglClient({ getToken: () => this.token(), http: obsidianHttp, now: () => Date.now(), onBudget: () => this.scheduleSave(), canRequest: () => !this.waiting });
		return new TimerService(
			{
				client,
				now: () => Date.now(),
				tzOffsetMin: () => -new Date().getTimezoneOffset(),
				isPro: () => isPro(),
				isWaiting: () => this.waiting,
				hasToken: () => this.token() !== null,
				notify: (m) => new Notice(m),
				save: () => this.scheduleSave(),
				ttlMs: () => this.settings.refreshMinutes * 60_000,
				weekStart: () => (this.settings.weekStart === 'sunday' ? 0 : 1),
			},
			state,
		);
	}

	/** The API token from Obsidian secret storage. It is read for each request and never kept or logged. */
	private token(): string | null {
		try {
			const t = this.app.secretStorage.getSecret(this.settings.tokenSecretId);
			return t && t.trim() ? t.trim() : null;
		} catch {
			return null;
		}
	}

	// ------------------------------------------------------------ saving

	private scheduleSave(): void {
		if (this.unloaded) {
			// The response already in flight may settle after unload. Persist its progress without a new timer.
			void this.saveNow();
			return;
		}
		if (this.saveTimer !== null) return;
		this.saveTimer = window.setTimeout(() => {
			this.saveTimer = null;
			void this.saveNow();
		}, SAVE_DELAY_MS);
	}

	private async saveNow(): Promise<void> {
		// Every owner writes the shared current data through one App-scoped sequence.
		const save = this.session?.persist() ?? Promise.resolve();
		this.saving = save;
		await save;
	}

	async persist(): Promise<void> {
		await this.saveNow();
	}

	// ------------------------------------------------------------ commands, events

	private addCommands(): void {
		this.addCommand({ id: 'start', name: 'Start timer', callback: () => this.openStart('Start timer') });
		this.addCommand({ id: 'start-note', name: 'Start timer for this note', checkCallback: (c) => this.startForNote(c) });
		this.addCommand({ id: 'stop', name: 'Stop timer', callback: () => void this.service.stop() });
		this.addCommand({ id: 'switch', name: 'Switch timer', callback: () => this.openStart('Switch timer') });
		this.addCommand({ id: 'toggle', name: 'Start or stop timer', callback: () => this.toggle() });
		this.addCommand({ id: 'refresh', name: 'Refresh timer', callback: () => void this.service.refresh({ force: true }) });
		this.addCommand({ id: 'open-panel', name: 'Open timer panel', callback: () => void this.openPanel() });
		this.addCommand({ id: 'log-today', name: 'Log today to this note', editorCallback: (editor) => this.logToday(editor) });
		this.addCommand({ id: 'copy-today-summary', name: 'Copy today summary', callback: () => void this.copyTodaySummary() });
		this.addCommand({ id: 'send-queue', name: 'Send queued changes', callback: () => this.sendQueue() });
	}

	private registerEvents(): void {
		// A phone suspends the app: the elapsed time is derived from the start time on Toggl, and the data is refreshed
		// only when the cache is older than the refresh setting.
		this.registerDomEvent(this.app.workspace.containerEl.doc, 'visibilitychange', () => {
			if (this.app.workspace.containerEl.doc.visibilityState === 'visible') void this.service.refresh({ background: true });
		});
		this.registerDomEvent(window, 'online', () => void this.service.refresh({ force: true, background: true }));
		this.registerDomEvent(window, 'offline', () => this.refreshChrome());
	}

	private sendQueue(): void {
		if (!isPro()) {
			this.needsPro('The offline queue');
			return;
		}
		void this.service.flushQueue();
	}

	needsPro(feature: string): void {
		proNotice(`${feature} is a pro feature.`);
	}

	private onProChange(): void {
		this.settingTab?.update();
		this.refreshChrome();
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_ID)) if (leaf.view instanceof TimerView) leaf.view.render();
		if (isPro()) void this.service.flushQueue();
	}

	// ------------------------------------------------------------ actions

	/** Writes from the cache through the editor. This command sends no request. */
	logToday(editor: Editor): void {
		const svc = this.service;
		const edit = noteLogEdit(editor.getValue(), svc.noteLogEntries(), svc.deps.now(), svc.deps.tzOffsetMin(), this.settings.noteLogHeading);
		if (edit.blocked) {
			new Notice('This note has an unclosed code block or frontmatter. Close it, then log again.');
			return;
		}
		if (edit.count === 0) {
			new Notice('No new finished entries today in the cache. Refresh the timer if entries are missing.');
			return;
		}
		editor.replaceRange(edit.text, editor.offsetToPos(edit.offset));
		new Notice(`Added ${edit.count} finished ${edit.count === 1 ? 'entry' : 'entries'} to this note.`);
	}

	/** Copies a Markdown summary of today's cached entries by project. Sends no request. */
	async copyTodaySummary(): Promise<void> {
		const svc = this.service;
		const summary = todaySummaryMarkdown(svc.todayEntries(), svc.deps.now(), svc.deps.tzOffsetMin());
		if (summary.totalSeconds === 0) {
			new Notice('No tracked time today in the cache. Refresh the timer if entries are missing.');
			return;
		}
		try {
			await navigator.clipboard.writeText(summary.markdown);
			new Notice(`Copied today's summary (${formatHours(summary.totalSeconds)}).`);
		} catch {
			new Notice('Could not copy today summary. Try the command again.');
		}
	}

	toggle(): void {
		if (this.service.current()) void this.service.stop();
		else this.openStart('Start timer');
	}

	/** The project for a timer that starts from a note: Pro property "toggl-project", else the default project. */
	projectForNote(file: TFile | null): number | null {
		if (file && isPro()) {
			const ref = noteProjectRef(this.app.metadataCache.getFileCache(file)?.frontmatter);
			const hit = ref ? findProject(this.service.state.projects, ref) : null;
			if (hit) return hit.id;
		}
		return this.defaultProjectId();
	}

	private defaultProjectId(): number | null {
		const n = Number(this.settings.defaultProjectId);
		return this.settings.defaultProjectId !== '' && Number.isInteger(n) && n > 0 ? n : null;
	}

	private startForNote(checking: boolean): boolean {
		const file = this.app.workspace.getActiveFile();
		if (!file) return false;
		if (!checking) {
			const req: StartRequest = { description: noteDescription(file.basename, this.settings.useNoteTitle), projectId: this.projectForNote(file), tags: [] };
			void this.service.start(req);
		}
		return true;
	}

	openStart(title: string): void {
		const file = this.app.workspace.getActiveFile();
		const projectId = this.projectForNote(file);
		const svc = this.service;
		if (isPro()) {
			void svc.loadProjects();
			void svc.loadTags();
		}
		const def = svc.state.projects.find((p) => p.id === this.defaultProjectId());
		new StartModal(this.app, {
			title,
			description: noteDescription(file?.basename, this.settings.useNoteTitle),
			projects: svc.state.projects,
			projectId,
			defaultProjectName: def?.name ?? '',
			tagNames: svc.state.tags,
			onSubmit: (req) => void (title === 'Switch timer' ? svc.switchTo(req) : svc.start(req)),
		}).open();
	}

	editEntry(e: TimeEntry): void {
		if (!isPro()) {
			this.needsPro('Editing entries');
			return;
		}
		void this.service.loadProjects().then((projects) => {
			if (this.unloaded) return;
			new EditModal(
				this.app,
				e,
				projects,
				(r) => void this.service.editEntry(e.id, r),
				() => void this.service.deleteEntry(e.id),
			).open();
		});
	}

	async checkConnection(): Promise<void> {
		const r = await this.service.deps.client.me();
		if (this.unloaded) return;
		new Notice(r.ok ? `Connected to Toggl as ${r.data.fullname}.` : r.message);
		if (r.ok) {
			this.service.state.workspaceId = r.data.default_workspace_id;
			this.scheduleSave();
		}
	}

	async openPanel(): Promise<void> {
		const { workspace } = this.app;
		let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(VIEW_ID)[0] ?? null;
		if (!leaf) {
			leaf = Platform.isMobile ? workspace.getLeaf('tab') : workspace.getRightLeaf(false);
			await leaf?.setViewState({ type: VIEW_ID, active: true });
		}
		if (leaf) await workspace.revealLeaf(leaf);
	}

	// ------------------------------------------------------------ chrome: status bar, ribbon, tick

	/** Text of the pill: the running timer, or the reason there is none. */
	pillText(): string {
		const svc = this.service;
		const status = svc.status();
		if (status === 'waiting') return 'Previous Toggl request or save pending; changes stay queued';
		if (status === 'nolink') return 'Add your Toggl API token in settings';
		if (status === 'limited') return `Toggl limit reached, retry in ${formatWait(svc.waitMs())}`;
		const run = svc.current();
		if (!run) return status === 'offline' ? 'Offline, no timer' : 'No timer running';
		const proj = run.project_name ? `${run.project_name}: ` : '';
		return `${proj}${run.description || '(no description)'}`;
	}

	refreshChrome(): void {
		if (this.unloaded) return;
		const svc = this.service;
		const run = svc.current();
		const want = Platform.isDesktop && this.settings.showStatusBar;
		if (want && !this.statusEl) {
			this.statusEl = this.addStatusBarItem();
			this.statusEl.addClass('tmt-status');
			this.statusEl.setAttribute('role', 'button');
			this.statusEl.setAttribute('tabindex', '0');
			this.statusEl.addEventListener('click', () => void this.openPanel());
			this.statusEl.addEventListener('keydown', (e) => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					void this.openPanel();
				}
			});
		}
		if (!want && this.statusEl) {
			this.statusEl.remove();
			this.statusEl = null;
		}
		this.ribbonEl?.toggleClass('tmt-ribbon-running', run !== null);
		this.ribbonEl?.setAttribute('aria-label', run ? 'Stop Toggl timer' : 'Start Toggl timer');
		this.tick();
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_ID)) if (leaf.view instanceof TimerView) leaf.view.render();
	}

	/** Each second while the app is visible: clock and day total from the start time on Toggl. No request. */
	tick(): void {
		if (this.unloaded || this.app.workspace.containerEl.doc.hidden) return;
		const svc = this.service;
		const run = svc.current();
		if (this.statusEl) {
			const clock = run ? `${formatClock(entrySeconds(run, this.service.deps.now()))} ` : '';
			this.statusEl.setText(`${run ? '● ' : ''}${clock}${this.pillText().slice(0, 40)} | ${formatHours(svc.todaySeconds())}`);
			this.statusEl.setAttribute('aria-label', 'Toggl timer. Select to open the timer panel.');
		}
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_ID)) if (leaf.view instanceof TimerView) leaf.view.tick();
	}
}
