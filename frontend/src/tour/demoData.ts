// Demo workspace for the guided tour. Everything here is made up and lives
// only in the browser while the tour runs (see sandbox.ts). It is shaped like
// the backend's JSON so the real pages render it unchanged.
import type { BoardPerson, BriefClaim, LivingBrief, PersonFile } from "../api";

const now = Date.now();
const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();
const daysAhead = (days: number) => new Date(now + days * 86_400_000).toISOString();

type DemoPerson = {
  id: string;
  first: string;
  last: string;
  title: string;
  company: string;
  lane: "open" | "in_conversation" | "done";
  why: string;
  learned: string[];
  lastContactDays: number | null;
  replied?: boolean;
  followUp?: boolean;
  timeline: Array<{ kind: string; summary: string; daysAgo: number }>;
};

const PEOPLE: DemoPerson[] = [
  {
    id: "tour-maya-chen",
    first: "Maya",
    last: "Chen",
    title: "Head of Talent",
    company: "Lumen Robotics",
    lane: "open",
    why: "Runs university hiring for a robotics startup that sponsors student projects.",
    learned: ["Hired 12 Berkeley interns last summer.", "Speaks at campus career fairs every fall."],
    lastContactDays: null,
    timeline: [{ kind: "added", summary: "Found in a chat about robotics sponsors.", daysAgo: 2 }],
  },
  {
    id: "tour-ethan-park",
    first: "Ethan",
    last: "Park",
    title: "Recruiting Lead",
    company: "Northwind Energy",
    lane: "open",
    why: "Looking for student engineers for a grid-storage research program.",
    learned: ["Posted three internship roles this month."],
    lastContactDays: null,
    timeline: [{ kind: "added", summary: "Found in a chat about clean-energy companies.", daysAgo: 1 }],
  },
  {
    id: "tour-priya-raman",
    first: "Priya",
    last: "Raman",
    title: "VP of Product",
    company: "Cobalt Learning",
    lane: "in_conversation",
    why: "Wants a student panel for a new learning product.",
    learned: ["Replied asking for a call next week.", "Prefers email over LinkedIn."],
    lastContactDays: 3,
    replied: true,
    followUp: true,
    timeline: [
      { kind: "email_sent", summary: "Intro email sent.", daysAgo: 6 },
      { kind: "email_received", summary: "Priya replied: happy to talk next week.", daysAgo: 3 },
    ],
  },
  {
    id: "tour-daniel-okafor",
    first: "Daniel",
    last: "Okafor",
    title: "Engineering Manager",
    company: "Brightpath Health",
    lane: "in_conversation",
    why: "Could mentor members on health-data projects.",
    learned: ["Alumnus of the club."],
    lastContactDays: 5,
    timeline: [{ kind: "email_sent", summary: "Intro email sent.", daysAgo: 5 }],
  },
  {
    id: "tour-marco-rossi",
    first: "Marco",
    last: "Rossi",
    title: "CTO",
    company: "Verde Agritech",
    lane: "done",
    why: "Agreed to judge the spring hackathon.",
    learned: ["Confirmed for April 12."],
    lastContactDays: 10,
    replied: true,
    timeline: [
      { kind: "email_sent", summary: "Invited to judge the hackathon.", daysAgo: 14 },
      { kind: "email_received", summary: "Marco said yes.", daysAgo: 10 },
    ],
  },
];

function claim(id: string, text: string, state: BriefClaim["state"] = "current"): BriefClaim {
  return { id, text, state, authority: "assistant", updated_at: daysAgo(1), truncated: false, source_refs: [] };
}

function boardPerson(person: DemoPerson): BoardPerson {
  return {
    person_id: person.id,
    first_name: person.first,
    last_name: person.last,
    last_name_status: "known",
    title: person.title,
    company: person.company,
    target: person.why,
    sequence_state: person.lane,
    board_lane: person.lane,
    last_contact_at: person.lastContactDays === null ? null : daysAgo(person.lastContactDays),
    last_contact_direction: person.replied ? "inbound" : person.lastContactDays === null ? null : "outbound",
    replied: Boolean(person.replied),
    replied_at: person.replied && person.lastContactDays !== null ? daysAgo(person.lastContactDays) : null,
    follow_up: { needed: Boolean(person.followUp), reason: person.followUp ? "reply_unanswered" : null },
    version: 1,
    next_action: demoTasks(person.id).tasks[0] ?? null,
  };
}

function brief(person: DemoPerson): LivingBrief {
  const name = `${person.first} ${person.last}`;
  const identity = claim(`identity:${person.id}`, `${name}, ${person.title} at ${person.company}`);
  return {
    version: "living-brief-v1",
    who: `${name}, ${person.title} at ${person.company}`,
    why: person.why,
    learned: person.learned,
    missing: [],
    sources: ["demo"],
    identity,
    target: claim(`target:${person.id}`, person.why),
    state: { sequence: person.lane, claim: claim(`sequence:${person.id}`, `Sequence: ${person.lane}`) },
    outcome:
      person.lane === "done"
        ? claim(`outcome:${person.id}`, person.learned[0] ?? "Done.")
        : claim(`outcome:${person.id}`, "No outcome yet.", "missing"),
    last_contact: {
      at: person.lastContactDays === null ? null : daysAgo(person.lastContactDays),
      direction: person.replied ? "inbound" : person.lastContactDays === null ? null : "outbound",
      replied: Boolean(person.replied),
      follow_up: { needed: Boolean(person.followUp), reason: person.followUp ? "reply_unanswered" : null },
      claim: null,
    },
    wants: claim(`wants:${person.id}`, person.why),
    evidence: person.learned.map((text, i) => claim(`evidence:${person.id}:${i}`, text)),
    conflicts: [],
    gaps: [],
    artifacts: [],
    claims: [identity],
    source_refs: [],
    restricted_source_count: 0,
    partial: false,
    partial_sources: [],
    omitted: 0,
    handoff: {
      who: name,
      wanted: person.why,
      happened: person.timeline.map((event) => event.summary).join(" "),
      they_want: person.why,
      generated: true,
      source_refs: [],
      version: 1,
      saved_at: null,
      stale: false,
      stale_fields: [],
      truncated_fields: [],
      freshness_unknown: false,
    },
    person_version: 1,
  };
}

export function demoBoard() {
  const lane = (name: DemoPerson["lane"]) => PEOPLE.filter((p) => p.lane === name).map(boardPerson);
  return { backlog: [], open: lane("open"), in_conversation: lane("in_conversation"), done: lane("done") };
}

/** Open tasks, as /v1/crm/tasks returns them. */
export function demoTasks(personId: string | null) {
  const tasks = [
    {
      task_id: "tour-task-priya",
      person_id: "tour-priya-raman",
      title: "Reply to Priya about a call time",
      details: "She offered next week. Suggest Tuesday or Wednesday afternoon.",
      due_date: new Date(now).toISOString().slice(0, 10),
      due_timezone: "America/Los_Angeles",
      state: "open" as const,
      origin: "assistant" as const,
      protected_fields: [],
      version: 1,
      created_at: daysAgo(3),
      updated_at: daysAgo(3),
      completed_at: null,
    },
  ].filter((task) => personId === null || task.person_id === personId);
  return { tasks, truncated: false, timezone: "America/Los_Angeles", today: new Date(now).toISOString().slice(0, 10) };
}

export function demoEnrichment(id: string) {
  const person = PEOPLE.find((p) => p.id === id);
  if (!person) return null;
  return {
    person: {
      person_id: id,
      name: `${person.first} ${person.last}`,
      title: person.title,
      company: person.company,
      version: 1,
      identity_revision: 1,
    },
    known: { email: null, phone: null, linkedin_url: null },
    match: null,
    credits_estimated: null,
    session_id: null,
    status: "not_enriched",
    latest: null,
    pending: null,
    can_request: false,
    problem: "apollo_not_configured",
    attempts: [],
  };
}

export function demoPerson(id: string): PersonFile | null {
  const person = PEOPLE.find((p) => p.id === id);
  if (!person) return null;
  return {
    person: { ...boardPerson(person), sources: [], knowledge_gaps: [] },
    brief: brief(person),
    timeline: person.timeline.map((event, i) => ({
      event_id: `${person.id}:event:${i}`,
      source: "demo",
      kind: event.kind,
      summary: event.summary,
      payload: {},
      created_at: daysAgo(event.daysAgo),
    })),
    sourcing_chat: null,
  };
}

export const DEMO_CHAT_ID = "tour-chat-robotics";

export function demoSessions() {
  return {
    sessions: [
      {
        session_id: DEMO_CHAT_ID,
        title: "Robotics sponsors for spring",
        n_msgs: 2,
        pinned: false,
        opened_at: daysAgo(2),
        updated_at: daysAgo(2),
      },
      {
        session_id: "tour-chat-hackathon",
        title: "Hackathon judges",
        n_msgs: 2,
        pinned: false,
        opened_at: daysAgo(14),
        updated_at: daysAgo(10),
      },
    ],
    open_id: null,
    last_destination: null,
  };
}

const CHATS: Record<string, { title: string; ask: string; answer: string }> = {
  [DEMO_CHAT_ID]: {
    title: "Robotics sponsors for spring",
    ask: "Find robotics companies that hire Berkeley students and might sponsor our spring project.",
    answer:
      "I found 4 good fits. **Maya Chen** (Head of Talent, Lumen Robotics) is the strongest: her team hired 12 Berkeley interns last summer. I saved her to Contacts. Want me to draft an intro email?",
  },
  "tour-chat-hackathon": {
    title: "Hackathon judges",
    ask: "Who could judge our spring hackathon?",
    answer: "Marco Rossi (CTO, Verde Agritech) said yes for April 12. I moved him to Done.",
  },
};

export function demoConversation(id: string) {
  const chat = CHATS[id];
  return {
    id,
    title: chat?.title ?? null,
    messages: chat
      ? [
          { role: "user", content: chat.ask, message_id: `${id}:1` },
          { role: "assistant", content: chat.answer, message_id: `${id}:2` },
        ]
      : [],
    events: [],
    queue: [],
    queue_paused: false,
  };
}

export function demoSchedule() {
  return {
    jobs: [
      {
        id: 9001,
        name: "Weekly sourcing",
        template_id: "weekly_sourcing",
        cadence: "weekly",
        cron: "0 9 * * 1",
        prompt: "Find new people who match our open targets and draft intros for the best three.",
        created_at: daysAgo(20),
        next_run_at: daysAhead(3),
        enabled: true,
      },
    ],
    runs: [
      {
        id: 9101,
        job_id: 9001,
        status: "waiting_approval",
        result: "",
        summary: "Found 3 new people and drafted 2 intro emails. They're waiting for your OK.",
        created_at: daysAgo(4),
        started_at: daysAgo(4),
        finished_at: daysAgo(4),
        duration_ms: 84_000,
        session_id: DEMO_CHAT_ID,
        waiting_approval_count: 2,
        artifacts: [],
      },
      {
        id: 9100,
        job_id: 9001,
        status: "success",
        result: "",
        summary: "Found 2 new people and saved them to Contacts.",
        created_at: daysAgo(11),
        started_at: daysAgo(11),
        finished_at: daysAgo(11),
        duration_ms: 71_000,
        session_id: "tour-chat-hackathon",
        waiting_approval_count: 0,
        artifacts: [],
      },
    ],
    templates: [
      {
        id: "weekly_sourcing",
        name: "Weekly sourcing",
        description: "Find new people for your open targets every week.",
        cadences: ["weekly"],
        default_prompt: "Find new people who match our open targets.",
      },
    ],
    cadences: [{ id: "weekly", label: "Every week" }],
  };
}

/** Held actions for the Inbox. The tour lets the person settle one; nothing is sent. */
export function demoHeldActions() {
  return [
    {
      effect_id: "tour-effect-priya",
      run_id: "tour-run-1",
      tool_name: "gmail_send",
      approval_id: "tour-approval-1",
      dispatched_at: daysAgo(1),
      reason: "Gmail took too long to answer, so I can't tell whether the follow-up to Priya Raman went out.",
      status: "quarantined",
      inbox_claim: null,
      supersedes_inbox: false,
      needs_a_person: true,
      session_id: DEMO_CHAT_ID,
      person_id: "tour-priya-raman",
      approval: {
        id: "tour-approval-1",
        name: "gmail_send",
        requested_at: daysAgo(1),
        resource: { to: "priya@cobalt.example", subject: "Following up on the student panel" },
      },
    },
  ];
}

export function demoSkills() {
  return [
    {
      name: "Club outreach voice",
      purpose: "Write outreach the way our club does: short, warm, and specific about what we're asking.",
      use_when: "Drafting any first email to a new contact.",
      source: "workspace",
      status: "ready",
      instructions: "Keep emails under 120 words. Name one concrete ask. Sign off as the club's VP.",
      builtin_default: false,
    },
    {
      name: "Sponsor fit check",
      purpose: "Decide whether a company is a good sponsor before reaching out.",
      use_when: "Someone asks for sponsors or partners.",
      source: "workspace",
      status: "ready",
      instructions: "Prefer companies that hired Berkeley students in the last year.",
      builtin_default: false,
    },
    {
      name: "Sourcing",
      purpose: "Find people for a target and explain why each one fits.",
      use_when: "Someone names a kind of person to find.",
      source: "builtin",
      status: "ready",
      instructions: "Search, rank by fit, and save the best people to Contacts.",
      builtin_default: false,
    },
  ];
}

export function demoMemories() {
  return [
    { id: 9201, content: "The club's spring hackathon is on April 12.", category: "event", classification_status: "classified", created_at: daysAgo(10), updated_at: null, in_use: true },
    { id: 9202, content: "Sponsors care most about meeting students early.", category: "insight", classification_status: "classified", created_at: daysAgo(6), updated_at: null, in_use: true },
    { id: 9203, content: "Priya prefers email over LinkedIn.", category: "contact", classification_status: null, created_at: daysAgo(3), updated_at: null, in_use: true },
  ];
}
