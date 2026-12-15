// Sdílený díl editoru (Fotorámeček): výběr složek z Médií HA procházením (nemusí se psát cesta).
// Vybrané složky jsou řádky s ×; „Vybrat složku“ otevře seznam podsložek, kterým se prochází dolů.
import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";
import type { HomeAssistant } from "../core/types";
import { localize } from "../core/localize";
import { browseMedia, resolveMedia, type MediaItem } from "../parts/camera-events";
import { folderId } from "../parts/photo-source";

export const MEDIA_FOLDERS = "vi-media-folders";
/** Kolik náhledů se ukáže najednou (slabý tablet). */
const PAGE = 60;

/** Označení složky config/www ve výběru (soubory v ní mají adresu /local/…). */
const WWW = "vi-www:";

/** Obsah složky www přes integraci Vi; null = nejde (starší integrace, není správce). */
async function browseWww(hass: HomeAssistant | undefined, id: string, title: string): Promise<MediaItem | null> {
  const path = id.slice(WWW.length);
  const res = await hass?.callWS?.<{ dirs: string[]; files: string[] }>({ type: "vi/www/list", path })?.catch(() => null);
  if (!res) return null;
  const at = (name: string) => (path ? `${path}/${name}` : name);
  const item = (name: string, dir: boolean): MediaItem => ({
    title: name,
    media_content_id: dir ? WWW + at(name) : `/local/${at(name)}`,
    media_class: dir ? "directory" : "image",
    can_expand: dir,
    can_play: false,
  });
  return { ...item(title, true), media_content_id: id, children: [...res.dirs.map((d) => item(d, true)), ...res.files.map((f) => item(f, false))] };
}

/** Čitelný název složky z cesty media-source. */
export function folderLabel(id: string): string {
  const path = id.replace(/^media-source:\/\/(media_source\/)?/, "").replace(/(\/\.)?\/*$/, "");
  // Výchozí složka „local“ se nepíše, když je za ní ještě cesta.
  const rest = path.replace(/^local\/(?=.)/, "");
  try {
    return decodeURIComponent(rest) || "media";
  } catch {
    return rest;
  }
}

export class ViMediaFolders extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ attribute: false }) value: string[] = [];
  @state() private path: MediaItem[] = [];
  @state() private open = false;
  @state() private busy = false;
  /** Místo složek se vybírají jednotlivé fotky (náhledy, zaškrtnout víc najednou). */
  @property({ type: Boolean }) files = false;
  /** Jen jeden soubor (Obrázková karta): ťuknutí na náhled ho rovnou vybere. */
  @property({ type: Boolean }) single = false;
  /** Ve složce Médií nabídnout nahrání fotek z počítače nebo telefonu (Fotorámeček). */
  @property({ type: Boolean }) upload = false;
  @state() private uploading = "";
  @state() private notice = "";
  /** Psaní názvu nové složky (null = zavřeno). */
  @state() private newName: string | null = null;
  @state() private picked: string[] = [];
  @state() private limit = PAGE;
  private thumbs = new Map<string, string>();

  /** Náhled: obrázek z Médií se podepíše až ve chvíli, kdy je vidět. */
  private thumb(m: MediaItem): string {
    const id = m.media_content_id;
    if (id.startsWith("/local/")) return encodeURI(id);
    const have = this.thumbs.get(id);
    if (have !== undefined) return have;
    this.thumbs.set(id, "");
    void resolveMedia(this.hass, id).then((url) => {
      if (!url) return;
      this.thumbs.set(id, url);
      this.requestUpdate();
    });
    return "";
  }

  private renderFiles(list: MediaItem[]) {
    if (!list.length) return nothing;
    return html`<div class="grid">
        ${list.slice(0, this.limit).map((m) => {
          const id = m.media_content_id;
          const added = this.value.includes(id);
          const on = added || this.picked.includes(id);
          const url = this.thumb(m);
          return html`<button
            type="button"
            class="file ${on ? "on" : ""}"
            aria-pressed=${on ? "true" : "false"}
            title=${m.title}
            ?disabled=${added}
            @click=${() => {
              if (this.single) {
                this.emit([id]);
                this.open = false;
              } else this.picked = on ? this.picked.filter((x) => x !== id) : [...this.picked, id];
            }}
          >
            ${url ? html`<img src=${url} alt="" loading="lazy" />` : nothing}
            <span>${on ? "✓ " : ""}${m.title}</span>
          </button>`;
        })}
      </div>
      ${list.length > this.limit ? html`<button type="button" class="dir" @click=${() => (this.limit += PAGE)}>${this.t("photo.ed_file_more")}<span aria-hidden="true">›</span></button>` : nothing}`;
  }

  private t(key: string): string {
    return localize(this.hass, key);
  }

  private emit(list: string[]): void {
    this.dispatchEvent(new CustomEvent("folders-changed", { detail: { value: list }, bubbles: false }));
  }

  private async go(id: string, keep: MediaItem[]): Promise<void> {
    this.busy = true;
    const dir = id.startsWith(WWW) ? await browseWww(this.hass, id, id.split("/").pop()!.replace(WWW, "") || "www") : await browseMedia(this.hass, id);
    this.busy = false;
    this.limit = PAGE;
    this.path = dir ? [...keep, dir] : keep;
  }

  private chooseFiles(): void {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "image/jpeg,image/png,image/webp,image/gif";
    input.addEventListener("change", () => void this.send([...(input.files ?? [])]));
    input.click();
  }

  /** Nahraje fotky do otevřené složky Médií (zůstane název i datum). Stejně pojmenovanou fotku nepřepíše. */
  private async send(files: File[]): Promise<void> {
    const cur = this.path[this.path.length - 1];
    if (!cur || !files.length) return;
    const have = new Set((cur.children ?? []).map((x) => x.title));
    const done: string[] = [];
    let skipped = 0;
    let failed = 0;
    this.notice = "";
    for (const [i, file] of files.entries()) {
      this.uploading = `${i + 1} / ${files.length}`;
      if (have.has(file.name)) {
        skipped++;
        continue;
      }
      const body = new FormData();
      body.append("media_content_id", cur.media_content_id);
      body.append("file", file);
      const res = await this.hass?.fetchWithAuth?.("/api/media_source/local_source/upload", { method: "POST", body }).catch(() => undefined);
      if (res?.ok) done.push(file.name);
      else failed++;
    }
    this.uploading = "";
    this.notice = [skipped ? `${this.t("photo.ed_upload_skipped")}: ${skipped}` : "", failed ? `${this.t("photo.ed_upload_failed")}: ${failed}` : ""].filter(Boolean).join(" · ");
    await this.go(cur.media_content_id, this.path.slice(0, -1));
    // Ve výběru jednotlivých fotek se nahrané rovnou zaškrtnou.
    if (this.files) {
      const now = this.path[this.path.length - 1]?.children ?? [];
      this.picked = [...new Set([...this.picked, ...now.filter((x) => done.includes(x.title)).map((x) => x.media_content_id)])];
    }
  }

  /** Nová složka v otevřené (každý fotorámeček tak může mít vlastní fotky); rovnou se do ní vejde. */
  private async makeFolder(): Promise<void> {
    const cur = this.path[this.path.length - 1];
    const name = this.newName?.trim();
    if (!cur || !name) return;
    this.notice = "";
    try {
      const res = await this.hass!.callWS!<{ media_content_id: string }>({ type: "vi/media/mkdir", parent: cur.media_content_id, name });
      this.newName = null;
      await this.go(res.media_content_id, this.path);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      this.notice = this.t(code === "exists" ? "photo.ed_newdir_exists" : code === "invalid_name" ? "photo.ed_newdir_name" : "photo.ed_newdir_failed");
    }
  }

  private async start(): Promise<void> {
    this.open = true;
    this.picked = [];
    this.notice = "";
    this.newName = null;
    // Začíná se ve složkách médií HA (s jedinou složkou rovnou v ní); když nejdou, v kořeni všech zdrojů.
    await this.go("media-source://media_source", []);
    if (!this.path.length) await this.go("media-source://", []);
  }

  private async up(): Promise<void> {
    if (this.path.length > 1) {
      this.path = this.path.slice(0, -1);
      return;
    }
    await this.go("media-source://", []);
  }

  render() {
    const cur = this.path[this.path.length - 1];
    const dirs = (cur?.children ?? []).filter((x) => x.can_expand);
    // Jeden obrázek (Obrázková karta): na začátku výběru je i složka config/www.
    if (this.single && cur && this.path.length === 1) dirs.push({ title: this.t("picture.ed_www"), media_content_id: WWW, media_class: "directory", can_expand: true, can_play: false });
    const pictures = (cur?.children ?? []).filter((x) => !x.can_expand && x.media_class === "image");
    const images = pictures.length;
    // Složky médií se v HA můžou jmenovat stejně (dvakrát „media“): pak se za název dá jejich označení.
    const label = (d: MediaItem) => (dirs.filter((x) => x.title === d.title).length > 1 ? `${d.title} (${folderLabel(d.media_content_id)})` : d.title);
    const canAdd = !this.files && !!cur && cur.media_content_id !== "media-source://";
    return html`
      ${(this.files ? [] : this.value).map(
        (id, i) => html`<div class="row">
          <span class="name">${folderLabel(folderId(id))}</span>
          <button type="button" class="x" aria-label=${this.t("photo.ed_folder_remove")} title=${this.t("photo.ed_folder_remove")} @click=${() => this.emit(this.value.filter((_, j) => j !== i))}>×</button>
        </div>`,
      )}
      ${!this.open
        ? html`<button type="button" class="add" @click=${() => void this.start()}>+ ${this.t(this.single ? "picture.ed_pick" : this.files ? "photo.ed_file_pick" : "photo.ed_folder_pick")}</button>`
        : html`<div class="browser">
            <div class="row head">
              <button type="button" class="x" aria-label=${this.t("photo.ed_folder_up")} title=${this.t("photo.ed_folder_up")} ?disabled=${cur?.media_content_id === "media-source://"} @click=${() => void this.up()}>‹</button>
              <span class="name">${cur?.title ?? "…"}</span>
              <button type="button" class="x" aria-label=${this.t("photo.ed_folder_close")} title=${this.t("photo.ed_folder_close")} @click=${() => (this.open = false)}>×</button>
            </div>
            <div class="list">
              ${dirs.map((d) => html`<button type="button" class="dir" @click=${() => void this.go(d.media_content_id, this.path)}>${label(d)}<span aria-hidden="true">›</span></button>`)}
              ${!this.busy && !dirs.length && !(this.files && images) ? html`<span class="none">${this.t(this.files ? "photo.ed_file_none" : "photo.ed_folder_nosub")}</span>` : nothing}
            </div>
            ${this.files ? this.renderFiles(pictures) : nothing}
            ${this.upload && cur?.media_content_id.startsWith("media-source://media_source/")
              ? html`<button type="button" class="add" ?disabled=${!!this.uploading} @click=${() => this.chooseFiles()}>
                  ⬆ ${this.uploading ? `${this.t("photo.ed_uploading")} ${this.uploading}` : this.t("photo.ed_upload")}
                </button>`
              : nothing}
            ${this.upload && cur?.media_content_id.startsWith("media-source://media_source/")
              ? this.newName === null
                ? html`<button type="button" class="add" @click=${() => ((this.newName = ""), (this.notice = ""))}>+ ${this.t("photo.ed_newdir")}</button>`
                : html`<div class="row">
                    <input
                      type="text"
                      maxlength="80"
                      aria-label=${this.t("photo.ed_newdir_label")}
                      placeholder=${this.t("photo.ed_newdir_label")}
                      .value=${this.newName}
                      @input=${(e: Event) => (this.newName = (e.target as HTMLInputElement).value)}
                      @keydown=${(e: KeyboardEvent) => {
                        e.stopPropagation();
                        if (e.key === "Enter") void this.makeFolder();
                      }}
                    />
                    <button type="button" class="x" aria-label=${this.t("photo.ed_newdir_create")} title=${this.t("photo.ed_newdir_create")} @click=${() => void this.makeFolder()}>✓</button>
                    <button type="button" class="x" aria-label=${this.t("photo.ed_folder_close")} title=${this.t("photo.ed_folder_close")} @click=${() => (this.newName = null)}>×</button>
                  </div>`
              : nothing}
            ${this.notice ? html`<span class="none" role="alert">${this.notice}</span>` : nothing}
            ${this.files && this.picked.length
              ? html`<button
                  type="button"
                  class="add"
                  @click=${() => {
                    this.emit([...this.value, ...this.picked]);
                    this.open = false;
                  }}
                >
                  ✓ ${this.t("photo.ed_file_use")} (${this.picked.length})
                </button>`
              : nothing}
            ${canAdd
              ? html`<button
                  type="button"
                  class="add"
                  @click=${() => {
                    const id = cur!.media_content_id;
                    if (!this.value.map(folderId).includes(id)) this.emit([...this.value, id]);
                    this.open = false;
                  }}
                >
                  ✓ ${this.t("photo.ed_folder_use")}${images ? ` (${images})` : ""}
                </button>`
              : nothing}
          </div>`}
    `;
  }

  static styles = css`
    :host {
      display: grid;
      gap: 6px;
      min-width: 0;
    }
    .browser {
      display: grid;
      gap: 6px;
      padding: 8px;
      border: 1px solid var(--divider-color, #444);
      border-radius: 8px;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .list {
      display: grid;
      gap: 4px;
      max-height: 260px;
      overflow: auto;
    }
    button {
      min-height: 44px;
      border: 1px solid var(--divider-color, #444);
      border-radius: 8px;
      background: transparent;
      color: var(--primary-text-color, inherit);
      font: inherit;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    .x {
      flex: 0 0 44px;
    }
    input {
      flex: 1;
      min-width: 0;
      min-height: 44px;
      padding: 0 12px;
      border: 1px solid var(--divider-color, #444);
      border-radius: 8px;
      background: transparent;
      color: var(--primary-text-color, inherit);
      font: inherit;
    }
    .dir {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 0 12px;
      text-align: left;
      overflow-wrap: anywhere;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
      gap: 6px;
      max-height: 340px;
      overflow: auto;
    }
    .file {
      display: grid;
      grid-template-rows: 72px auto;
      gap: 4px;
      padding: 4px;
      min-width: 0;
    }
    .file img {
      grid-row: 1;
      width: 100%;
      height: 72px;
      object-fit: cover;
      border-radius: 4px;
    }
    .file span {
      grid-row: 2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 0.8em;
    }
    .file.on {
      border: 2px solid var(--primary-color, #03a9f4);
      padding: 3px;
    }
    .file:disabled {
      opacity: 0.55;
    }
    .add {
      color: var(--primary-color, #03a9f4);
      border-style: dashed;
    }
    .none {
      color: var(--secondary-text-color, #999);
      font-size: 0.9em;
      padding: 8px;
    }
  `;
}
