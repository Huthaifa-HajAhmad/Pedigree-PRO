import type { PedigreeNode } from "../../canvas/types";

/**
 * Helpers shared by every built-in template. Each template gets its own scope,
 * so all of its ids share one timestamp prefix and never clash with other pastes.
 */
export interface TemplateScope {
  /** Build a node id with this template's prefix. */
  n: (s: string) => string;
  /** Build an edge id with this template's prefix. */
  e: (s: string) => string;
  /** Build a node with default flags, then apply the overrides in `extra`. */
  node: (
    id: string,
    type: PedigreeNode["type"],
    label: string,
    x: number,
    y: number,
    extra?: Partial<PedigreeNode>,
  ) => PedigreeNode;
}

export function createTemplateScope(ts: number): TemplateScope {
  const n = (s: string) => `t${ts}_${s}`;
  const e = (s: string) => `te${ts}_${s}`;
  const node = (
    id: string,
    type: PedigreeNode["type"],
    label: string,
    x: number,
    y: number,
    extra: Partial<PedigreeNode> = {},
  ): PedigreeNode =>
    ({ id: n(id), type, affected: false, carrier: false, deceased: false, proband: false, label, age: "", x, y, ...extra });
  return { n, e, node };
}
