import { ItemView, WorkspaceLeaf, setIcon } from "obsidian";
import { normalizeFolderPath, scanContextFlowArticles } from "./indexer";
import {
  CaptureKind,
  FlashbackItem,
  ParsedArticle,
  getLocalDateKey,
  pickDailyFlashbacks,
  sanitizeHttpUrl,
} from "./parser";
import {
  CHROME_EXTENSION_URL,
  CONTEXTFLOW_DOCS_URL,
  ContextFlowSettings,
  INTERACTIVE_SANDBOX_URL,
} from "./settings";

export const VIEW_TYPE_CONTEXTFLOW_READING = "contextflow-reading-workbench";

export interface ReviewViewHost {
  settings: ContextFlowSettings;
}

const KIND_LABELS: Readonly<Record<CaptureKind, string>> = {
  highlight: "Highlight",
  annotation: "Margin note",
  explanation: "AI insight",
  summary: "Summary",
  translation: "Translation",
  note: "Note",
};

export class ReviewView extends ItemView {
  private readonly host: ReviewViewHost;
  private articles: ParsedArticle[] = [];
  private searchQuery = "";
  private renderGeneration = 0;
  private isLoading = false;
  private libraryListEl: HTMLElement | null = null;
  private libraryCountEl: HTMLElement | null = null;

  constructor(leaf: WorkspaceLeaf, host: ReviewViewHost) {
    super(leaf);
    this.host = host;
  }

  getViewType(): string {
    return VIEW_TYPE_CONTEXTFLOW_READING;
  }

  getDisplayText(): string {
    return "ContextFlow reading workbench";
  }

  getIcon(): string {
    return "book-open";
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass("cf-reading-view");
    await this.refresh();
  }

  onClose(): Promise<void> {
    this.renderGeneration++;
    this.libraryListEl = null;
    this.libraryCountEl = null;
    this.contentEl.empty();
    return Promise.resolve();
  }

  async refresh(): Promise<void> {
    const generation = ++this.renderGeneration;
    this.isLoading = true;

    if (this.articles.length === 0) {
      this.renderLoading();
    }

    const scanned = await scanContextFlowArticles(
      this.app,
      this.host.settings.notesFolder,
    );

    if (generation !== this.renderGeneration) {
      return;
    }

    this.articles = scanned;
    this.isLoading = false;
    this.render();
  }

  private renderLoading(): void {
    const container = this.contentEl;
    container.empty();
    const loadingEl = container.createDiv({ cls: "cf-reading-loading" });
    loadingEl.setText("Scanning ContextFlow reading notes...");
  }

  private render(): void {
    const container = this.contentEl;
    container.empty();
    this.libraryListEl = null;
    this.libraryCountEl = null;

    this.renderHeader(container);

    if (this.articles.length === 0) {
      this.renderEmptyState(container);
      return;
    }

    this.renderFlashbacksSection(container);
    this.renderLibrarySection(container);
  }

  private renderHeader(container: HTMLElement): void {
    const headerEl = container.createDiv({ cls: "cf-reading-header" });
    const titleGroup = headerEl.createDiv({ cls: "cf-reading-header-title-group" });

    const titleEl = titleGroup.createDiv({ cls: "cf-reading-title" });
    titleEl.setText("ContextFlow reading workbench");

    const totalCaptures = this.articles.reduce(
      (sum, article) => sum + article.items.length,
      0,
    );
    const statsEl = titleGroup.createDiv({ cls: "cf-reading-stats" });
    statsEl.setText(
      `${this.articles.length} ${this.articles.length === 1 ? "article" : "articles"} · ${totalCaptures} ${totalCaptures === 1 ? "capture" : "captures"}`,
    );

    const actionsEl = headerEl.createDiv({ cls: "cf-reading-header-actions" });

    const refreshBtn = actionsEl.createEl("button", {
      cls: "cf-reading-icon-btn",
      attr: {
        type: "button",
        "aria-label": "Refresh reading notes",
        title: "Refresh",
      },
    });
    const iconSpan = refreshBtn.createSpan({ cls: "cf-reading-btn-icon" });
    setIcon(iconSpan, "refresh-cw");
    refreshBtn.createSpan({ text: "Refresh" });
    refreshBtn.disabled = this.isLoading;
    refreshBtn.addEventListener("click", () => {
      void this.refresh();
    });

    const safeExtUrl = sanitizeHttpUrl(CHROME_EXTENSION_URL);
    if (safeExtUrl) {
      actionsEl.createEl("a", {
        cls: "external-link cf-reading-ext-link",
        text: "Open Chrome extension",
        attr: {
          href: safeExtUrl,
          target: "_blank",
          rel: "noopener noreferrer",
        },
      });
    }
  }

  private renderFlashbacksSection(container: HTMLElement): void {
    const sectionEl = container.createDiv({ cls: "cf-reading-section" });
    const sectionHead = sectionEl.createDiv({ cls: "cf-reading-section-header" });

    const headingEl = sectionHead.createDiv({ cls: "cf-reading-section-title" });
    headingEl.setText("Today's reading flashbacks");

    const dateKey = getLocalDateKey();
    const dateBadge = sectionHead.createSpan({ cls: "cf-reading-badge" });
    dateBadge.setText(dateKey);

    const flashbacks = pickDailyFlashbacks(this.articles, {
      count: this.host.settings.dailyFlashbackCount,
      dateKey,
    });

    if (flashbacks.length === 0) {
      const noneEl = sectionEl.createDiv({ cls: "cf-reading-muted-note" });
      noneEl.setText(
        "No highlights or margin notes extracted yet from your ContextFlow articles.",
      );
      return;
    }

    const cardsEl = sectionEl.createDiv({ cls: "cf-reading-flashback-list" });
    for (const flashback of flashbacks) {
      this.renderFlashbackCard(cardsEl, flashback);
    }
  }

  private renderFlashbackCard(parent: HTMLElement, flashback: FlashbackItem): void {
    const cardEl = parent.createDiv({ cls: "cf-reading-card" });

    const topRow = cardEl.createDiv({ cls: "cf-reading-card-top" });
    const kindBadge = topRow.createSpan({
      cls: `cf-reading-kind cf-reading-kind-${flashback.item.kind}`,
    });
    kindBadge.setText(KIND_LABELS[flashback.item.kind]);

    const articleLink = topRow.createEl("button", {
      cls: "cf-reading-note-link",
      text: flashback.articleTitle,
      attr: {
        type: "button",
        title: `Open note: ${flashback.articlePath}`,
      },
    });
    articleLink.addEventListener("click", () => {
      void this.app.workspace.openLinkText(flashback.articlePath, "", false);
    });

    if (flashback.item.question) {
      const questionEl = cardEl.createDiv({ cls: "cf-reading-card-question" });
      questionEl.setText(flashback.item.question);
    }

    if (flashback.item.quote) {
      const quoteEl = cardEl.createEl("blockquote", {
        cls: "cf-reading-card-quote",
      });
      quoteEl.setText(truncateText(flashback.item.quote, 260));
    }

    if (flashback.item.note) {
      const noteEl = cardEl.createDiv({ cls: "cf-reading-card-note" });
      noteEl.setText(truncateText(flashback.item.note, 260));
    }

    if (flashback.item.answer) {
      const answerEl = cardEl.createDiv({ cls: "cf-reading-card-answer" });
      answerEl.setText(
        truncateText(flashback.item.answer, flashback.item.note ? 180 : 240),
      );
    }

    const footerEl = cardEl.createDiv({ cls: "cf-reading-card-footer" });

    const openBtn = footerEl.createEl("button", {
      cls: "cf-reading-text-btn",
      text: "Open note",
      attr: { type: "button" },
    });
    openBtn.addEventListener("click", () => {
      void this.app.workspace.openLinkText(flashback.articlePath, "", false);
    });

    const safeJumpUrl = sanitizeHttpUrl(
      flashback.item.textFragmentUrl || flashback.sourceUrl,
    );
    if (safeJumpUrl) {
      footerEl.createEl("a", {
        cls: "external-link cf-reading-jump-link",
        text: "Jump to web passage ↗",
        attr: {
          href: safeJumpUrl,
          target: "_blank",
          rel: "noopener noreferrer",
        },
      });
    }
  }

  private renderLibrarySection(container: HTMLElement): void {
    const sectionEl = container.createDiv({ cls: "cf-reading-section" });
    const sectionHead = sectionEl.createDiv({ cls: "cf-reading-section-header" });

    const headingEl = sectionHead.createDiv({ cls: "cf-reading-section-title" });
    headingEl.setText("Reading library");

    this.libraryCountEl = sectionHead.createSpan({ cls: "cf-reading-badge" });

    const searchWrap = sectionEl.createDiv({ cls: "cf-reading-search-wrap" });
    const searchInput = searchWrap.createEl("input", {
      cls: "cf-reading-search-input",
      attr: {
        type: "search",
        placeholder: "Filter by title, highlight, or margin note...",
        "aria-label": "Filter reading library",
      },
    });
    searchInput.value = this.searchQuery;
    searchInput.addEventListener("input", () => {
      this.searchQuery = searchInput.value;
      this.renderLibraryItems();
    });

    this.libraryListEl = sectionEl.createDiv({ cls: "cf-reading-library-list" });
    this.renderLibraryItems();
  }

  private renderLibraryItems(): void {
    if (!this.libraryListEl || !this.libraryCountEl) return;

    const query = this.searchQuery.trim().toLowerCase();
    const filtered = query
      ? this.articles.filter((article) => matchesArticleQuery(article, query))
      : this.articles;

    this.libraryCountEl.setText(
      query
        ? `${filtered.length} of ${this.articles.length}`
        : String(this.articles.length),
    );

    this.libraryListEl.empty();

    if (filtered.length === 0) {
      const noMatch = this.libraryListEl.createDiv({ cls: "cf-reading-muted-note" });
      noMatch.setText("No matching articles found for this filter.");
      return;
    }

    for (const article of filtered) {
      const rowEl = this.libraryListEl.createDiv({ cls: "cf-reading-article-row" });

      const mainEl = rowEl.createDiv({ cls: "cf-reading-article-main" });
      const titleBtn = mainEl.createEl("button", {
        cls: "cf-reading-article-title",
        text: article.title,
        attr: {
          type: "button",
          title: article.path,
        },
      });
      titleBtn.addEventListener("click", () => {
        void this.app.workspace.openLinkText(article.path, "", false);
      });

      const metaEl = mainEl.createDiv({ cls: "cf-reading-article-meta" });
      metaEl.setText(buildArticleMetaSummary(article));

      if (query) {
        const snippet = findMatchingSnippet(article, query);
        if (snippet) {
          const snippetEl = mainEl.createDiv({ cls: "cf-reading-article-snippet" });
          snippetEl.setText(truncateText(snippet, 150));
        }
      }

      const actionsEl = rowEl.createDiv({ cls: "cf-reading-article-actions" });

      const noteBtn = actionsEl.createEl("button", {
        cls: "cf-reading-text-btn",
        text: "Open note",
        attr: { type: "button" },
      });
      noteBtn.addEventListener("click", () => {
        void this.app.workspace.openLinkText(article.path, "", false);
      });

      const safeSourceUrl = sanitizeHttpUrl(article.sourceUrl);
      if (safeSourceUrl) {
        actionsEl.createEl("a", {
          cls: "external-link cf-reading-source-link",
          text: "Source ↗",
          attr: {
            href: safeSourceUrl,
            target: "_blank",
            rel: "noopener noreferrer",
          },
        });
      }
    }
  }

  private renderEmptyState(container: HTMLElement): void {
    const emptyEl = container.createDiv({ cls: "cf-reading-empty" });

    const headingEl = emptyEl.createDiv({ cls: "cf-reading-empty-title" });
    headingEl.setText("No ContextFlow reading notes found yet");

    const vaultName = this.app.vault.getName();
    const folder = normalizeFolderPath(this.host.settings.notesFolder);
    const targetPath = folder ? `${vaultName}/${folder}` : `${vaultName} (entire vault)`;

    const subtitleEl = emptyEl.createEl("p", { cls: "cf-reading-empty-desc" });
    subtitleEl.setText(
      `Scanning "${targetPath}". Follow these two steps to bring your web highlights and margin notes into this vault:`,
    );

    const stepsEl = emptyEl.createEl("ol", { cls: "cf-reading-empty-steps" });

    const step1 = stepsEl.createEl("li");
    step1.appendText("Install the free ");
    step1.createEl("a", {
      cls: "external-link",
      text: "ContextFlow extension for Chrome or Edge",
      attr: {
        href: CHROME_EXTENSION_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });
    step1.appendText(" and highlight any webpage or ");
    step1.createEl("a", {
      cls: "external-link",
      text: "interactive sandbox article",
      attr: {
        href: INTERACTIVE_SANDBOX_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });
    step1.appendText(".");

    const step2 = stepsEl.createEl("li");
    step2.appendText("Pick this vault folder (");
    step2.createEl("code", { text: targetPath });
    step2.appendText(") in ContextFlow sync settings, or send a note directly from the extension.");

    const linksEl = emptyEl.createDiv({ cls: "cf-reading-empty-links" });
    linksEl.createEl("a", {
      cls: "external-link cf-reading-primary-link",
      text: "Install Chrome extension",
      attr: {
        href: CHROME_EXTENSION_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });
    linksEl.createEl("a", {
      cls: "external-link cf-reading-secondary-link",
      text: "Read setup guide",
      attr: {
        href: CONTEXTFLOW_DOCS_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });
  }
}

function matchesArticleQuery(article: ParsedArticle, lowerQuery: string): boolean {
  if (article.title.toLowerCase().includes(lowerQuery)) return true;
  if (article.sourceUrl.toLowerCase().includes(lowerQuery)) return true;
  for (const item of article.items) {
    if (item.quote.toLowerCase().includes(lowerQuery)) return true;
    if (item.note.toLowerCase().includes(lowerQuery)) return true;
    if (item.question.toLowerCase().includes(lowerQuery)) return true;
    if (item.answer.toLowerCase().includes(lowerQuery)) return true;
  }
  return false;
}

function findMatchingSnippet(article: ParsedArticle, lowerQuery: string): string {
  for (const item of article.items) {
    if (item.note.toLowerCase().includes(lowerQuery)) return item.note;
    if (item.quote.toLowerCase().includes(lowerQuery)) return item.quote;
    if (item.answer.toLowerCase().includes(lowerQuery)) return item.answer;
    if (item.question.toLowerCase().includes(lowerQuery)) return item.question;
  }
  return "";
}

function buildArticleMetaSummary(article: ParsedArticle): string {
  const parts: string[] = [];
  const total = article.items.length;
  parts.push(`${total} ${total === 1 ? "capture" : "captures"}`);

  const notesCount = article.items.filter((i) => i.note.trim().length > 0).length;
  if (notesCount > 0) {
    parts.push(`${notesCount} ${notesCount === 1 ? "note" : "notes"}`);
  }

  const insightsCount = article.items.filter((i) => i.kind === "explanation").length;
  if (insightsCount > 0) {
    parts.push(`${insightsCount} ${insightsCount === 1 ? "AI insight" : "AI insights"}`);
  }

  if (article.firstReadDate) {
    parts.push(article.firstReadDate);
  }

  return parts.join(" · ");
}

function truncateText(text: string, maxChars: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  const chars = Array.from(normalized);
  if (chars.length <= maxChars) return normalized;
  return `${chars.slice(0, maxChars).join("").trimEnd()}…`;
}
