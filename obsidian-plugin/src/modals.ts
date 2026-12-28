import { App, FuzzyMatch, FuzzySuggestModal } from "obsidian";
import { ParsedArticle } from "./parser";

export class ArticleSuggestModal extends FuzzySuggestModal<ParsedArticle> {
  private readonly articles: ParsedArticle[];

  constructor(app: App, articles: ParsedArticle[]) {
    super(app);
    this.articles = articles;
    this.setPlaceholder("Search annotated web articles by title or URL...");
  }

  getItems(): ParsedArticle[] {
    return this.articles;
  }

  getItemText(article: ParsedArticle): string {
    return `${article.title} ${article.sourceUrl} ${article.path}`;
  }

  renderSuggestion(match: FuzzyMatch<ParsedArticle>, el: HTMLElement): void {
    const article = match.item;
    el.addClass("cf-reading-suggest-item");

    const titleEl = el.createDiv({ cls: "cf-reading-suggest-title" });
    titleEl.setText(article.title);

    const metaParts: string[] = [];
    const itemCount = article.items.length;
    metaParts.push(`${itemCount} ${itemCount === 1 ? "capture" : "captures"}`);
    if (article.firstReadDate) {
      metaParts.push(article.firstReadDate);
    }
    if (article.sourceUrl) {
      metaParts.push(extractHostname(article.sourceUrl));
    }

    const metaEl = el.createDiv({ cls: "cf-reading-suggest-meta" });
    metaEl.setText(metaParts.join(" · "));
  }

  onChooseItem(article: ParsedArticle): void {
    void this.app.workspace.openLinkText(article.path, "", false);
  }
}

function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
