import { App, PluginSettingTab, Setting } from "obsidian";
import { normalizeFolderPath } from "./indexer";

export const CHROME_EXTENSION_URL =
  "https://chromewebstore.google.com/detail/contextflow/aemncphfnlpbhlddifhohpgegejjejfm";
export const EDGE_EXTENSION_URL =
  "https://microsoftedge.microsoft.com/addons/detail/ccfceamocjajbcjaaghhkelkhimhgfnb";
export const INTERACTIVE_SANDBOX_URL =
  "https://pengheliu.github.io/ContextFlow/en/try.html";
export const CONTEXTFLOW_DOCS_URL =
  "https://pengheliu.github.io/ContextFlow/en/";

export interface ContextFlowSettings {
  notesFolder: string;
  dailyFlashbackCount: number;
}

export const DEFAULT_SETTINGS: ContextFlowSettings = {
  notesFolder: "ContextFlow",
  dailyFlashbackCount: 3,
};

export interface SettingsHostPlugin {
  settings: ContextFlowSettings;
  saveSettings(): Promise<void>;
  refreshOpenViews(): void;
}

export class ContextFlowSettingTab extends PluginSettingTab {
  private readonly hostPlugin: SettingsHostPlugin;

  constructor(app: App, plugin: SettingsHostPlugin & ConstructorParameters<typeof PluginSettingTab>[1]) {
    super(app, plugin);
    this.hostPlugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Reading library")
      .setHeading();

    new Setting(containerEl)
      .setName("Reading notes folder")
      .setDesc(
        "Vault folder containing ContextFlow reading notes. Leave blank to scan the entire vault.",
      )
      .addText((text) =>
        text
          .setPlaceholder("ContextFlow")
          .setValue(this.hostPlugin.settings.notesFolder)
          .onChange(async (value) => {
            this.hostPlugin.settings.notesFolder = value.trim();
            await this.hostPlugin.saveSettings();
            this.hostPlugin.refreshOpenViews();
            this.updateFolderPreview(folderPreviewEl);
          }),
      );

    new Setting(containerEl)
      .setName("Daily flashback count")
      .setDesc(
        "Number of highlights, margin notes, and AI insights resurfaced each day (1 to 10).",
      )
      .addSlider((slider) =>
        slider
          .setLimits(1, 10, 1)
          .setValue(this.hostPlugin.settings.dailyFlashbackCount)
          .onChange(async (value) => {
            this.hostPlugin.settings.dailyFlashbackCount = value;
            await this.hostPlugin.saveSettings();
            this.hostPlugin.refreshOpenViews();
          }),
      );

    new Setting(containerEl)
      .setName("Browser extension setup")
      .setHeading();

    const vaultName = this.app.vault.getName();

    new Setting(containerEl)
      .setName("Current vault")
      .setDesc(`Select "${vaultName}" when configuring sync in the ContextFlow extension or desktop companion.`);

    const folderSetting = new Setting(containerEl)
      .setName("Configured folder path");
    const folderPreviewEl = folderSetting.descEl.createSpan();
    this.updateFolderPreview(folderPreviewEl);

    const extensionSetting = new Setting(containerEl)
      .setName("Chrome and Edge extension")
      .setDesc(
        "Capture web highlights, inline margin notes, and AI insights directly into Markdown files in this vault.",
      );
    const extLinksWrap = extensionSetting.controlEl.createDiv({
      cls: "cf-reading-setting-links",
    });
    extLinksWrap.createEl("a", {
      cls: "external-link cf-reading-setting-link",
      text: "Chrome Web Store",
      attr: {
        href: CHROME_EXTENSION_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });
    extLinksWrap.createEl("a", {
      cls: "external-link cf-reading-setting-link",
      text: "Microsoft Edge Add-ons",
      attr: {
        href: EDGE_EXTENSION_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });

    const sandboxSetting = new Setting(containerEl)
      .setName("Interactive sandbox and documentation")
      .setDesc("Try highlighting in the browser or read the Obsidian sync guide.");
    const linksWrap = sandboxSetting.controlEl.createDiv({
      cls: "cf-reading-setting-links",
    });
    linksWrap.createEl("a", {
      cls: "external-link cf-reading-setting-link",
      text: "Try interactive sandbox",
      attr: {
        href: INTERACTIVE_SANDBOX_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });
    linksWrap.createEl("a", {
      cls: "external-link cf-reading-setting-link",
      text: "Read documentation",
      attr: {
        href: CONTEXTFLOW_DOCS_URL,
        target: "_blank",
        rel: "noopener noreferrer",
      },
    });
  }

  private updateFolderPreview(targetEl: HTMLElement): void {
    const vaultName = this.app.vault.getName();
    const folder = normalizeFolderPath(this.hostPlugin.settings.notesFolder);
    const displayPath = folder ? `${vaultName}/${folder}` : `${vaultName} (entire vault)`;
    targetEl.setText(`Target sync folder: ${displayPath}`);
  }
}
