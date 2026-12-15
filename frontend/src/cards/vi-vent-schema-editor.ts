// Editor schématu Rekuperace: editor Topení s částmi rekuperace, vložený do sekce Schéma editoru karty Rekuperace
// (jen obsah sekce Schéma, bez ostatních sekcí). Úpravy přes celou obrazovku (✎ Upravit schéma) jsou z Topení.
import { css, html, nothing } from "lit";
import { ViHeatingCardEditor } from "./vi-heating-card-editor";
import { AIR_KINDS, type NodeConfig, type PartType, type PipeKind } from "../parts/heat-schema";
import type { SectionId } from "../editor/editor-base";

export class ViVentSchemaEditor extends ViHeatingCardEditor {
  /** Texty Rekuperace mají přednost (klíč s příponou _vent). */
  protected t(key: string, vars?: Record<string, string>): string {
    const e = `${key}_vent`;
    const v = super.t(e, vars);
    return v && v !== e ? v : super.t(key, vars);
  }

  protected imageAllowed(): boolean {
    return false;
  }

  protected schemaKindChoice(): boolean {
    return false;
  }

  protected pushOnDrop(): boolean {
    return true;
  }

  protected partTypes(): PartType[] {
    return ["room_in", "room_out", "hrv", "outside", "valve", "label"];
  }

  /** Nový výstup (podržení na kraji dlaždice) má druh nejbližšího vzduchovodu na téže straně, jinak přívod. */
  protected newNodeKind(nodes: NodeConfig[], side: NodeConfig["side"], pos: number): PipeKind {
    const same = nodes.filter((n) => n.side === side && n.kind && AIR_KINDS.includes(n.kind));
    same.sort((a, b) => Math.abs((a.pos ?? 0.5) - pos) - Math.abs((b.pos ?? 0.5) - pos));
    return same[0]?.kind ?? (side === "r" ? "ax" : "as");
  }

  protected nodeKinds(): PipeKind[] {
    return AIR_KINDS;
  }

  protected sectionIds(): SectionId[] {
    return ["schema"];
  }

  /** Jen obsah sekce Schéma (sekci a její nadpis má editor karty Rekuperace). */
  protected baseRender() {
    return html`${this.renderSection("schema") ?? nothing}`;
  }

  // Vložený editor je o odsazení sekce užší: bloky uvnitř položek s menším okrajem (na telefonu nepřetečou).
  static styles = [
    ...(ViHeatingCardEditor.styles as unknown as unknown[]),
    css`
      .group {
        padding-left: 12px;
        padding-right: 12px;
      }
    `,
  ] as typeof ViHeatingCardEditor.styles;
}
