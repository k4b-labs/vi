// Editor schématu Bazénu (návrh 36): editor Topení s částmi bazénu. Editor karty Bazén ho ukáže místo svých
// sekcí, když je zvolené Schéma Potrubí nebo Obrázek (změny převádí zpět do nastavení karty Bazén).
import { html, nothing } from "lit";
import { ViHeatingCardEditor } from "./vi-heating-card-editor";
import type { PartType } from "../parts/heat-schema";
import type { TemplateResult } from "lit";
import type { SectionId } from "../editor/editor-base";

export class ViPoolSchemaEditor extends ViHeatingCardEditor {
  private top?: TemplateResult;
  /** Volba Žádné / Potrubí / Obrázek z editoru Bazénu, nahoře v sekci Schéma (komenty 482, 484). */
  set schemaTop(v: TemplateResult | undefined) {
    this.top = v;
    this.requestUpdate();
  }

  protected renderSection(id: SectionId): TemplateResult | undefined {
    const b = super.renderSection(id);
    return id === "schema" && this.top ? html`${this.top}${b ?? nothing}` : b;
  }

  /** Texty Bazénu mají přednost (klíč s příponou _pool). */
  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_pool`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  /** Úpravy na fotce jen u schématu Obrázek; Potrubí má editor Topení beze změny. */
  protected imageAllowed(): boolean {
    return (this.config as { schema?: string } | undefined)?.schema === "image";
  }

  protected imageLitAllowed(): boolean {
    return true;
  }

  protected schemaKindChoice(): boolean {
    return false;
  }

  protected pushOnDrop(): boolean {
    return true;
  }

  protected partTypes(): PartType[] {
    return ["pool", "pump", "filter", "source", "valve", "label"];
  }
}
