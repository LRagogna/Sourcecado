// While the guided tour runs, the app talks to this sandbox in place of the
// backend for the pages the tour visits. It answers from demoData.ts and keeps
// any change in memory, so nothing the person clicks during the tour reaches
// their real workspace. Turning the sandbox off drops all of it.
//
// Reads the tour does not cover (settings, connector status) still go to the
// backend; they only read. Any other write is refused with a plain message.
import {
  demoBoard,
  demoConversation,
  demoEnrichment,
  demoTasks,
  demoHeldActions,
  demoMemories,
  demoPerson,
  demoSchedule,
  demoSessions,
  demoSkills,
} from "./demoData";
import type { SessionListing } from "../api";

type Handler = (match: RegExpMatchArray, init: RequestInit | undefined, url: URL) => unknown;
type Route = { method: string; pattern: RegExp; handle: Handler };

let originalFetch: typeof fetch | null = null;
let state = freshState();

function freshState() {
  return {
    sessions: demoSessions() as SessionListing,
    heldActions: demoHeldActions(),
    newChats: 0,
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const ROUTES: Route[] = [
  { method: "GET", pattern: /^\/v1\/sessions$/, handle: () => state.sessions },
  {
    method: "POST",
    pattern: /^\/v1\/sessions$/,
    handle: () => {
      state.newChats += 1;
      const id = `tour-chat-new-${state.newChats}`;
      state.sessions = {
        ...state.sessions,
        sessions: [
          { session_id: id, title: null, n_msgs: 0, pinned: false, opened_at: new Date().toISOString(), updated_at: new Date().toISOString() },
          ...state.sessions.sessions,
        ],
      };
      return { id, title: null, n_msgs: 0 };
    },
  },
  {
    method: "GET",
    pattern: /^\/v1\/sessions\/([^/]+)\/telemetry\/current$/,
    handle: (m) => ({ version: 1, session_id: decodeURIComponent(m[1]), current_run: null }),
  },
  { method: "GET", pattern: /^\/v1\/sessions\/([^/]+)$/, handle: (m) => demoConversation(decodeURIComponent(m[1])) },
  {
    method: "PATCH",
    pattern: /^\/v1\/navigation$/,
    handle: (_m, init) => ({ destination: JSON.parse(String(init?.body ?? "{}")).destination ?? "#/" }),
  },
  { method: "GET", pattern: /^\/v1\/board$/, handle: () => demoBoard() },
  { method: "POST", pattern: /^\/v1\/crm\/refresh$/, handle: () => ({}) },
  { method: "GET", pattern: /^\/v1\/crm\/proposals$/, handle: () => ({ proposals: [], truncated: false }) },
  {
    method: "GET",
    pattern: /^\/v1\/crm\/tasks$/,
    handle: (_m, _init, url) => demoTasks(url.searchParams.get("person_id")),
  },
  {
    method: "GET",
    pattern: /^\/v1\/people\/([^/]+)\/enrichment$/,
    handle: (m) => demoEnrichment(decodeURIComponent(m[1])) ?? json({ error: "not found" }, 404),
  },
  {
    method: "GET",
    pattern: /^\/v1\/people\/([^/]+)$/,
    handle: (m) => demoPerson(decodeURIComponent(m[1])) ?? json({ error: "not found" }, 404),
  },
  { method: "GET", pattern: /^\/v1\/inbox$/, handle: () => ({ items: [] }) },
  { method: "GET", pattern: /^\/v1\/agent-run-effects\/quarantine$/, handle: () => ({ effects: state.heldActions }) },
  {
    method: "POST",
    pattern: /^\/v1\/agent-run-effects\/quarantine\/([^/]+)$/,
    handle: (m) => {
      const id = decodeURIComponent(m[1]);
      state.heldActions = state.heldActions.filter((effect) => effect.effect_id !== id);
      return { effect_id: id, status: "settled" };
    },
  },
  { method: "GET", pattern: /^\/v1\/schedule$/, handle: () => demoSchedule() },
  { method: "GET", pattern: /^\/v1\/skills$/, handle: () => ({ skills: demoSkills() }) },
  { method: "GET", pattern: /^\/v1\/memory$/, handle: () => ({ items: demoMemories(), max_chars: 140 }) },
  {
    method: "GET",
    pattern: /^\/v1\/memory\/classification$/,
    handle: () => {
      const items = demoMemories();
      const waiting = items.filter((item) => item.classification_status === null).length;
      return { needs_review: waiting, classified: items.length - waiting, items };
    },
  },
];

function requestPath(input: RequestInfo | URL): { path: string; external: boolean; url: URL } {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(raw, window.location.href);
  const supabase = import.meta.env.VITE_SUPABASE_URL;
  const external = Boolean(supabase && url.href.startsWith(supabase));
  return { path: url.pathname, external, url };
}

async function sandboxFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const real = originalFetch!;
  const { path, external, url } = requestPath(input);
  if (external || !path.startsWith("/v1/")) return real.call(window, input, init);
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  for (const route of ROUTES) {
    if (route.method !== method) continue;
    const match = path.match(route.pattern);
    if (!match) continue;
    const body = route.handle(match, init, url);
    return body instanceof Response ? body : json(body);
  }
  // Demo records exist only here, so the backend can't answer for them.
  if (/\/tour-/.test(path)) {
    return method === "GET" ? json({}, 404) : json({ error: "This is demo data from the tutorial." }, 409);
  }
  if (method === "GET" || method === "HEAD") return real.call(window, input, init);
  return json({ error: "This is demo data from the tutorial, so nothing was changed." }, 409);
}

export function tourSandboxActive(): boolean {
  return originalFetch !== null;
}

/** Serve the demo workspace. Safe to call twice. */
export function enableTourSandbox(): void {
  if (originalFetch) return;
  state = freshState();
  originalFetch = window.fetch;
  window.fetch = sandboxFetch;
}

/** Back to the real backend. Every demo change is dropped. */
export function disableTourSandbox(): void {
  if (!originalFetch) return;
  if (window.fetch === sandboxFetch) window.fetch = originalFetch;
  originalFetch = null;
  state = freshState();
}
