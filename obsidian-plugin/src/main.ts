import { Editor, Notice, Plugin, TAbstractFile, WorkspaceLeaf } from "obsidian";
import {
  isPathInFolder,
  isWatchedMarkdownFile,
  scanContextFlowArticles,
} from "./indexer";
import { ArticleSuggestModal } from "./modals";
import {
  formatFlashbackMarkdown,
  getLocalDateKey,
  pickDailyFlashbacks,
} from "./parser";
import { ReviewView, VIEW_TYPE_CONTEXTFLOW_READING } from "./review-view";
import {
  ContextFlowSettingTab,
  ContextFlowSettings,
  DEFAULT_SETTINGS,
} from "./settings";

const REFRESH_DEBOUNCE_MS = 800;

export default class ContextFlowReadingPlugin extends Plugin {
  settings: ContextFlowSettings = { ...DEFAULT_SETTINGS };
  private refreshTimerId: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(
      VIEW_TYPE_CONTEXTFLOW_READING,
      (leaf: WorkspaceLeaf) => new ReviewView(leaf, this),
    );

    this.addRibbonIcon(
      "book-open",
      "Open ContextFlow reading workbench",
      () => {
        void this.activateDashboardView();
      },
    );

    this.addCommand({
      id: "open-reading-dashboard",
      name: "Open reading dashboard",
      callback: () => {
        void this.activateDashboardView();
      },
    });

    this.addCommand({
      id: "open-annotated-article",
      name: "Open annotated web article",
      callback: () => {
        void this.openArticleQuickSwitcher();
      },
    });

    this.addCommand({
      id: "insert-daily-flashback",
      name: "Insert today's reading flashback into active note",
      editorCallback: (editor: Editor) => {
        void this.insertDailyFlashbackIntoEditor(editor);
      },
    });

    this.addSettingTab(new ContextFlowSettingTab(this.app, this));

    this.registerEvent(
      this.app.vault.on("create", (file) => this.handleVaultChange(file)),
    );
    this.registerEvent(
      this.app.vault.on("modify", (file) => this.handleVaultChange(file)),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => this.handleVaultChange(file)),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) =>
        this.handleVaultChange(file, oldPath),
      ),
    );
  }

  onunload(): void {
    // Do not detach workspace leaves here so Obsidian preserves user layout across reloads.
    if (this.refreshTimerId !== null) {
      window.clearTimeout(this.refreshTimerId);
      this.refreshTimerId = null;
    }
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<ContextFlowSettings> | null;
    const count =
      typeof saved?.dailyFlashbackCount === "number" &&
      Number.isFinite(saved.dailyFlashbackCount)
        ? Math.max(1, Math.min(10, Math.round(saved.dailyFlashbackCount)))
        : DEFAULT_SETTINGS.dailyFlashbackCount;

    this.settings = {
      notesFolder:
        typeof saved?.notesFolder === "string"
          ? saved.notesFolder
          : DEFAULT_SETTINGS.notesFolder,
      dailyFlashbackCount: count,
    };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async activateDashboardView(): Promise<void> {
    const { workspace } = this.app;
    const existingLeaves = workspace.getLeavesOfType(VIEW_TYPE_CONTEXTFLOW_READING);
    let leaf: WorkspaceLeaf | null = existingLeaves[0] ?? null;

    if (!leaf) {
      leaf = workspace.getRightLeaf(false) ?? workspace.getLeaf(true);
      await leaf.setViewState({
        type: VIEW_TYPE_CONTEXTFLOW_READING,
        active: true,
      });
    }

    await workspace.revealLeaf(leaf);
  }

  refreshOpenViews(): void {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_CONTEXTFLOW_READING);
    for (const leaf of leaves) {
      if (leaf.view instanceof ReviewView) {
        void leaf.view.refresh();
      }
    }
  }

  private handleVaultChange(file: TAbstractFile, oldPath?: string): void {
    const matchesCurrent = isWatchedMarkdownFile(file, this.settings.notesFolder);
    const matchesPrevious = Boolean(
      oldPath &&
        oldPath.toLowerCase().endsWith(".md") &&
        isPathInFolder(oldPath, this.settings.notesFolder),
    );
    if (!matchesCurrent && !matchesPrevious) {
      return;
    }

    const openLeaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_CONTEXTFLOW_READING);
    if (openLeaves.length === 0) {
      return;
    }

    if (this.refreshTimerId !== null) {
      window.clearTimeout(this.refreshTimerId);
    }

    this.refreshTimerId = window.setTimeout(() => {
      this.refreshTimerId = null;
      this.refreshOpenViews();
    }, REFRESH_DEBOUNCE_MS);
  }

  private async openArticleQuickSwitcher(): Promise<void> {
    const articles = await scanContextFlowArticles(
      this.app,
      this.settings.notesFolder,
    );
    if (articles.length === 0) {
      new Notice("No ContextFlow reading notes found in the configured folder.");
      return;
    }
    new ArticleSuggestModal(this.app, articles).open();
  }

  private async insertDailyFlashbackIntoEditor(editor: Editor): Promise<void> {
    const articles = await scanContextFlowArticles(
      this.app,
      this.settings.notesFolder,
    );
    const flashbacks = pickDailyFlashbacks(articles, {
      count: 1,
      dateKey: getLocalDateKey(),
    });

    if (flashbacks.length === 0) {
      new Notice("No ContextFlow highlights or margin notes available to insert.");
      return;
    }

    editor.replaceSelection(formatFlashbackMarkdown(flashbacks[0]));
  }
}
