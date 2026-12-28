import { App, TAbstractFile, TFile, normalizePath } from "obsidian";
import { ParsedArticle, parseContextFlowMarkdown } from "./parser";

export function normalizeFolderPath(folder: string): string {
  const trimmed = folder.trim();
  if (!trimmed || trimmed === "/") return "";
  const normalized = normalizePath(trimmed).replace(/^\/+|\/+$/g, "");
  return normalized === "." ? "" : normalized;
}

export function isPathInFolder(filePath: string, folder: string): boolean {
  const normalizedFolder = normalizeFolderPath(folder);
  if (!normalizedFolder) return true;
  const normalizedFile = normalizePath(filePath);
  return (
    normalizedFile === normalizedFolder ||
    normalizedFile.startsWith(`${normalizedFolder}/`)
  );
}

export function isWatchedMarkdownFile(file: TAbstractFile, folder: string): boolean {
  if (!(file instanceof TFile)) return false;
  if (file.extension.toLowerCase() !== "md") return false;
  return isPathInFolder(file.path, folder);
}

export async function scanContextFlowArticles(
  app: App,
  folder: string,
): Promise<ParsedArticle[]> {
  const files = app.vault
    .getMarkdownFiles()
    .filter((file) => isPathInFolder(file.path, folder));

  const parsedResults = await Promise.all(
    files.map(async (file): Promise<ParsedArticle | null> => {
      try {
        const content = await app.vault.cachedRead(file);
        return parseContextFlowMarkdown(content, {
          path: file.path,
          updatedAt: file.stat.mtime,
        });
      } catch {
        return null;
      }
    }),
  );

  const articles = parsedResults.filter(
    (article): article is ParsedArticle => article !== null,
  );

  articles.sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) {
      return b.updatedAt - a.updatedAt;
    }
    if (b.firstReadDate !== a.firstReadDate) {
      return b.firstReadDate.localeCompare(a.firstReadDate);
    }
    return a.title.localeCompare(b.title);
  });

  return articles;
}
