// Straightens one bent drop line by moving people apart, when there is no free space to use.
//
// This is a small "least movement" problem: find new positions as close as possible to the current
// ones that obey a list of rules (the line is straight, nobody overlaps or changes order, other
// straight lines stay straight, pinned people stay). It is solved with Hildreth's method: go through
// the rules again and again, each time moving people just enough to obey that one rule.

import { BEND_TOLERANCE, isBent, offset } from "./straighten-drops";
import type { Chart } from "./straighten-drops";
import type { FamilyGroup, LayoutNode } from "./layout-shared";

const MAX_SWEEPS = 5000;
const SETTLED = 0.001;
const ALLOWED_ERROR = 0.05;

/** Rule: the sum of (weight × x) must be equal to the target, or at least the target. */
interface Rule {
  terms: Array<{ node: LayoutNode; weight: number }>;
  target: number;
  exact: boolean;
  /** How hard the rule has pushed so far. A rule may take back its own push, but never pull. */
  pushed: number;
}

function centreRule(family: FamilyGroup, target: number, chart: Chart): Rule {
  const termsFor = (ids: string[], sign: number) =>
    ids.map((id) => ({ node: chart.nodeMap.get(id)!, weight: sign / ids.length }));
  return {
    terms: [...termsFor(family.parentIds, 1), ...termsFor(family.childIds, -1)],
    target,
    exact: true,
    pushed: 0,
  };
}

function rowRules(row: LayoutNode[], { options }: Chart): Rule[] {
  const sorted = [...row].sort((a, b) => a.x - b.x);
  const leftEdge = Math.min(options.genGrid, sorted[0]!.x);
  const rules: Rule[] = [{ terms: [{ node: sorted[0]!, weight: 1 }], target: leftEdge, exact: false, pushed: 0 }];
  for (let i = 1; i < sorted.length; i++) {
    const left = sorted[i - 1]!;
    const right = sorted[i]!;
    rules.push({
      terms: [
        { node: right, weight: 1 },
        { node: left, weight: -1 },
      ],
      target: Math.min(options.nodeGap, right.x - left.x),
      exact: false,
      pushed: 0,
    });
  }
  return rules;
}

const shortfall = (rule: Rule) => rule.target - rule.terms.reduce((sum, t) => sum + t.weight * t.node.x, 0);

const isBroken = (rule: Rule) => {
  const missing = shortfall(rule);
  return rule.exact ? Math.abs(missing) > ALLOWED_ERROR : missing > ALLOWED_ERROR;
};

/** Moves people just enough to obey one rule. Returns the largest movement. */
function applyRule(rule: Rule): number {
  const movable = rule.terms.filter((t) => !t.node.pinned);
  const strength = movable.reduce((sum, t) => sum + t.weight * t.weight, 0);
  if (strength === 0) return 0;
  const wanted = shortfall(rule) / strength;
  const push = rule.exact ? wanted : Math.max(-rule.pushed, wanted);
  rule.pushed += push;
  for (const t of movable) t.node.x += push * t.weight;
  return Math.abs(push);
}

/** Moves people in the chart (which must be a copy) and returns whether the line could be straightened. */
export function widenToStraighten(family: FamilyGroup, chart: Chart): boolean {
  const otherStraight = chart.families.filter((f) => f !== family && !isBent(f, chart));
  const rules = [
    centreRule(family, 0, chart),
    ...otherStraight.map((f) => {
      const current = offset(f, chart);
      return centreRule(f, Math.abs(current) < BEND_TOLERANCE ? 0 : current, chart);
    }),
    ...chart.rows.flatMap((row) => rowRules(row, chart)),
  ];
  for (let sweep = 0; sweep < MAX_SWEEPS; sweep++) {
    let largest = 0;
    for (const rule of rules) largest = Math.max(largest, applyRule(rule));
    if (largest < SETTLED) break;
  }
  return !rules.some(isBroken);
}
