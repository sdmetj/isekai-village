// 연구 코어 (V4 Phase 4D) — 3계열 × 6노드, 제국 금화 + 시간(오프라인 진행)
// 한 번에 한 노드만 착수한다. 계열 안에서 앞 노드를 끝내야 다음이 열린다.
import {
  RESEARCH, RESEARCH_BY_ID, RESEARCH_LINES, RESEARCH_COST, RESEARCH_HOURS, lineNodes, researchAgg,
} from '../data/research.js?v=4.2.0';
import { policyAgg } from '../data/policy.js?v=4.2.0';
import { G, touch } from './state.js?v=4.2.0';

const S = () => G.s;

export const RESEARCH_NODE_MAX = RESEARCH.length;

export function researchCost(id) {
  const node = RESEARCH_BY_ID[id];
  if (!node) return { imperial: 0, hours: 0 };
  return { imperial: RESEARCH_COST[node.tier - 1], hours: RESEARCH_HOURS[node.tier - 1] };
}

/** 연구 속도 — 학술 장려 칙령 +30% → 시간이 줄어든다 */
export function researchSpeed(s) {
  return 1 + Math.max(0, policyAgg(s).research);
}

export function researchTick(s, now = Date.now()) {
  if (!s) return null;
  const r = s.v4.research || (s.v4.research = { nodes: {}, running: null });
  if (!Array.isArray(r.queue)) r.queue = [];
  if (!r.running || !r.running.id) return null;
  if (now < r.running.endAt) return null;
  const id = r.running.id;
  if (!r.nodes[id]) r.nodes[id] = now;
  r.running = null;
  touch();
  return id;
}

export function startResearch(id) {
  const s = S();
  if (!s.domain.rank || s.domain.rank !== 'emperor') return { ok: false, reason: 'locked' };
  const node = RESEARCH_BY_ID[id];
  if (!node) return { ok: false, reason: 'bad' };
  if (s.v4.research.nodes[id]) return { ok: false, reason: 'done' };
  if (s.v4.research.running) return { ok: false, reason: 'busy' };
  const prev = lineNodes(node.line).filter((n) => n.tier < node.tier);
  for (const p of prev) if (!s.v4.research.nodes[p.id]) return { ok: false, reason: 'prev', need: p.id };
  const cost = researchCost(id);
  if ((s.imperial || 0) < cost.imperial) return { ok: false, reason: 'imperial', need: cost.imperial };
  const now = Date.now();
  const hours = cost.hours / researchSpeed(s);
  s.imperial -= cost.imperial;
  s.v4.research.running = { id, startAt: now, endAt: now + hours * 3600000 };
  touch();
  return { ok: true, node, hours, imperial: cost.imperial };
}

export function researchInfo(s0) {
  const s = s0 || S();
  if (!s) return null;
  const r = s.v4.research || { nodes: {}, running: null };
  const now = Date.now();
  const agg = researchAgg(s);
  const running = r.running ? {
    ...r.running,
    node: RESEARCH_BY_ID[r.running.id] || null,
    remain: Math.max(0, r.running.endAt - now),
    total: Math.max(1, r.running.endAt - r.running.startAt),
  } : null;
  const lines = RESEARCH_LINES.map((ln) => ({
    ...ln,
    nodes: lineNodes(ln.id).map((node) => {
      const done = !!r.nodes[node.id];
      const prev = lineNodes(node.line).filter((n) => n.tier < node.tier);
      const open = prev.every((p) => !!r.nodes[p.id]);
      const cost = researchCost(node.id);
      return {
        ...node, done, open, cost,
        running: !!(r.running && r.running.id === node.id),
        canStart: !done && open && !r.running && (s.imperial || 0) >= cost.imperial,
      };
    }),
  }));
  return { lines, running, done: agg.done, total: RESEARCH.length, agg };
}
