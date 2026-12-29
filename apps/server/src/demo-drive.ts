export const DEMO_PASSWORD = "demo-demo";
export const DEMO_TEACHER_EMAIL = "demo@socrates.tw";
export const DEMO_ADMIN_EMAIL = "admin@socrates.tw";
export const DEMO_CLASSROOM_NAME = "高二哲學選修 A";

export interface DemoPersona {
  readonly email: string;
  readonly turns: readonly string[];
}

export const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    email: "chen@socrates.tw",
    turns: [
      "我直覺想拉，但又覺得哪裡不對。如果我什麼都不做，五個人死了，我有責任嗎？",
      "照你這樣說，不作為也是一種選擇，也要負責。那重點也許不是拉不拉，而是我們憑什麼替軌道上的人做決定？",
      "我還是沒有結論。也許我真正在意的不是人數，而是「親手」這件事在道德上代表的意義。",
    ],
  },
  {
    email: "student-a@socrates.tw",
    turns: [
      "我會拉。五條人命比一條多，能救的數量就是判斷的依據，這筆帳很清楚。",
      "如果那一個人是我的家人……我還是會拉，但我會記住這個代價。私人感情不能凌駕於多數人的生命。",
      "所以我認為重點在結果：救越多越是對的。拉桿的人只是讓傷害最小化，不是害人。",
    ],
  },
  {
    email: "student-b@socrates.tw",
    turns: [
      "我不會拉。拉桿是我親手讓那一個人死，這跟見死不救在道德上完全不同。",
      "就算那五個人是罪犯也一樣。人是目的，不是可以拿來加減的數字。",
      "如果社會允許為了多數犧牲無辜的少數，那誰來決定誰是少數？這條界線不能退讓。",
    ],
  },
];

const TURN_TIMEOUT_MS = 120_000;
const REPORT_TIMEOUT_MS = 600_000;
const POLL_MS = 500;

export interface DemoTimeouts {
  readonly turnMs?: number;
  readonly reportMs?: number;
}

export class DemoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DemoError";
  }
}

export interface DemoSocket {
  send(text: string): void;
  close(): void;
  onMessage(listener: (text: string) => void): void;
  onClose(listener: () => void): void;
}

export interface DemoPorts {
  readonly http: (path: string, init?: RequestInit) => Promise<Response>;
  readonly connect: (path: string, cookie: string) => Promise<DemoSocket>;
  readonly sleep: (ms: number) => Promise<void>;
  readonly log?: (message: string) => void;
  readonly timeouts?: DemoTimeouts;
  readonly production?: boolean;
}

export interface SeedPorts extends DemoPorts {
  readonly token: string;
}

type Frame = Record<string, unknown>;

function isFrame(value: unknown): value is Frame {
  return typeof value === "object" && value !== null;
}

function fieldOf(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? Reflect.get(value, key) : undefined;
}

function strOf(value: unknown, key: string): string {
  const found = fieldOf(value, key);
  if (typeof found !== "string") throw new DemoError(`expected string field: ${key}`);
  return found;
}

function arrayOf(value: unknown, key: string): readonly unknown[] {
  const found = fieldOf(value, key);
  if (!Array.isArray(found)) throw new DemoError(`expected array field: ${key}`);
  return found;
}

function eventOf(frame: Frame): unknown {
  return frame.type === "event" ? fieldOf(frame, "event") : undefined;
}

function settledOk(frame: Frame): boolean {
  if (eventOf(frame) !== "settled") return false;
  const outcome = fieldOf(frame, "outcome");
  return isFrame(outcome) && outcome.status === "done";
}

function entryTextOf(entry: unknown): string {
  const model = fieldOf(entry, "model");
  if (!Array.isArray(model)) return "";
  const first = model[0];
  if (typeof first !== "object" || first === null) return "";
  const content = fieldOf(first, "content");
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => fieldOf(part, "text"))
    .filter((text): text is string => typeof text === "string")
    .join("");
}

class FrameFeed {
  readonly #frames: Frame[] = [];
  #closed = false;

  constructor(socket: DemoSocket) {
    socket.onMessage((text) => {
      try {
        const parsed: unknown = JSON.parse(text);
        if (isFrame(parsed)) this.#frames.push(parsed);
      } catch {}
    });
    socket.onClose(() => {
      this.#closed = true;
    });
  }

  async until(
    check: (frames: readonly Frame[]) => boolean,
    sleep: (ms: number) => Promise<void>,
    timeoutMs: number,
    what: string,
  ): Promise<readonly Frame[]> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if (check(this.#frames)) return this.#frames;
      if (this.#closed) throw new DemoError(`socket closed while waiting for ${what}`);
      if (Date.now() >= deadline) throw new DemoError(`timeout waiting for ${what}`);
      await sleep(POLL_MS);
    }
  }
}

export function cookieOf(res: Response): string {
  return (res.headers.getSetCookie?.()[0] ?? "").split(";")[0] ?? "";
}

export async function loginAs(ports: DemoPorts, email: string): Promise<string> {
  const res = await ports.http("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  if (!res.ok) throw new DemoError(`login failed for ${email}: HTTP ${res.status}`);
  return cookieOf(res);
}

export async function loginStatus(ports: DemoPorts, email: string): Promise<number> {
  const res = await ports.http("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: DEMO_PASSWORD }),
  });
  return res.status;
}

async function jsonOk(res: Response, what: string): Promise<unknown> {
  if (!res.ok) throw new DemoError(`${what} failed: HTTP ${res.status}`);
  return res.json();
}

interface DemoActivity {
  readonly classroomId: string;
  readonly activityId: string;
}

export async function demoActivityOf(ports: DemoPorts, teacherCookie: string): Promise<DemoActivity> {
  const summaries = await jsonOk(
    await ports.http("/api/classrooms", { headers: { Cookie: teacherCookie } }),
    "classrooms",
  );
  if (!Array.isArray(summaries)) throw new DemoError("expected a classroom list");
  const classroom = summaries.find((row) => strOf(row, "name") === DEMO_CLASSROOM_NAME);
  if (classroom === undefined) throw new DemoError(`demo classroom not found: ${DEMO_CLASSROOM_NAME}`);
  const classroomId = strOf(classroom, "id");
  const current = fieldOf(classroom, "currentActivities");
  const active = Array.isArray(current)
    ? current.find((entry) => typeof entry === "object" && entry !== null && strOf(entry, "mode") === "live")
    : undefined;
  if (typeof active === "object" && active !== null) {
    return { classroomId, activityId: strOf(active, "activityId") };
  }
  const history = await jsonOk(
    await ports.http(`/api/classrooms/${classroomId}/activities`, { headers: { Cookie: teacherCookie } }),
    "classroom activities",
  );
  const listed = arrayOf(history, "items");
  const latest = listed.find((entry) => typeof entry === "object" && entry !== null && strOf(entry, "mode") === "live");
  if (typeof latest !== "object" || latest === null) {
    throw new DemoError(`demo classroom has no activity: ${DEMO_CLASSROOM_NAME}`);
  }
  return { classroomId, activityId: strOf(latest, "id") };
}

async function participantIdOf(ports: DemoPorts, activityId: string, cookie: string): Promise<string> {
  const info = await jsonOk(
    await ports.http(`/api/activities/${activityId}`, { headers: { Cookie: cookie } }),
    "activity info",
  );
  const participantId = fieldOf(info, "participantId");
  if (typeof participantId !== "string" || participantId === "") {
    throw new DemoError(`no participant row for activity ${activityId}`);
  }
  return participantId;
}

interface SpokenTurns {
  readonly email: string;
  readonly participantId: string;
  readonly turns: number;
}

function wsPath(activityId: string, participantId: string): string {
  return `/agents/chat/${activityId}:${participantId}?lang=zh`;
}

async function converse(ports: DemoPorts, activityId: string, persona: DemoPersona): Promise<SpokenTurns> {
  const turnMs = ports.timeouts?.turnMs ?? TURN_TIMEOUT_MS;
  const cookie = await loginAs(ports, persona.email);
  const participantId = await participantIdOf(ports, activityId, cookie);
  const socket = await ports.connect(wsPath(activityId, participantId), cookie);
  const feed = new FrameFeed(socket);
  socket.send(JSON.stringify({ id: "watch", method: "watch", params: {} }));
  await feed.until((frames) => frames.some((frame) => eventOf(frame) === "view"), ports.sleep, turnMs, "first view");
  let turn = 0;
  for (const input of persona.turns) {
    turn += 1;
    const id = `turn-${turn}`;
    socket.send(JSON.stringify({ id, method: "submit", params: { input } }));
    await feed.until(
      (frames) => frames.some((frame) => frame.type === "response" && frame.id === id && frame.ok === true),
      ports.sleep,
      turnMs,
      `submit ack ${persona.email} turn ${turn}`,
    );
    await feed.until(
      (frames) => frames.filter((frame) => settledOk(frame)).length >= turn,
      ports.sleep,
      turnMs,
      `settled reply ${persona.email} turn ${turn}`,
    );
  }
  socket.close();
  return { email: persona.email, participantId, turns: turn };
}

async function waitProjected(
  ports: DemoPorts,
  activityId: string,
  teacherCookie: string,
  spoken: readonly SpokenTurns[],
): Promise<void> {
  const expected = new Map(spoken.map((entry) => [entry.participantId, entry.turns]));
  const deadline = Date.now() + (ports.timeouts?.turnMs ?? TURN_TIMEOUT_MS);
  for (;;) {
    const live = await jsonOk(
      await ports.http(`/api/activities/${activityId}/live`, { headers: { Cookie: teacherCookie } }),
      "live snapshot",
    );
    const students = arrayOf(live, "students");
    const pending = [...expected.entries()].filter(([participantId, turns]) => {
      const row = students.find((student) => strOf(student, "id") === participantId);
      const rounds = fieldOf(row ?? {}, "rounds");
      return typeof rounds !== "number" || rounds < turns;
    });
    if (pending.length === 0) return;
    if (Date.now() >= deadline) {
      throw new DemoError(`timeout waiting for transcript projection: ${pending.map(([id]) => id).join(", ")}`);
    }
    await ports.sleep(POLL_MS);
  }
}

async function finishActivity(ports: DemoPorts, activityId: string, teacherCookie: string): Promise<void> {
  const res = await ports.http(`/api/activities/${activityId}/finish`, {
    method: "POST",
    headers: { Cookie: teacherCookie },
  });
  if (!res.ok) throw new DemoError(`activity finish failed: HTTP ${res.status}`);
}

async function waitReportReady(
  ports: DemoPorts,
  activityId: string,
  teacherCookie: string,
): Promise<"ready" | "partial"> {
  const deadline = Date.now() + (ports.timeouts?.reportMs ?? REPORT_TIMEOUT_MS);
  for (;;) {
    const report = await jsonOk(
      await ports.http(`/api/activities/${activityId}/report`, { headers: { Cookie: teacherCookie } }),
      "report",
    );
    if (!isFrame(report)) throw new DemoError("report response is not an object");
    const status = strOf(report, "status");
    if (status === "ready" || status === "partial") return status;
    if (status === "failed") throw new DemoError("report generation failed");
    if (Date.now() >= deadline) throw new DemoError(`timeout waiting for report (status ${status})`);
    await ports.sleep(POLL_MS);
  }
}

export interface DemoSeedResult {
  readonly activityId: string;
  readonly spoken: readonly SpokenTurns[];
  readonly reportStatus: "ready" | "partial";
}

export async function seedDemo(ports: SeedPorts): Promise<DemoSeedResult> {
  const seeded = await ports.http("/api/dev/seed", {
    method: "POST",
    headers: { "x-seed-token": ports.token },
  });
  if (!seeded.ok) throw new DemoError(`seed failed: HTTP ${seeded.status}`);
  const teacherCookie = await loginAs(ports, DEMO_TEACHER_EMAIL);
  const { classroomId, activityId } = await demoActivityOf(ports, teacherCookie);
  ports.log?.(`demo classroom ${classroomId} activity ${activityId}`);
  const spoken: SpokenTurns[] = [];
  for (const persona of DEMO_PERSONAS) {
    ports.log?.(`dialogue: ${persona.email} (${persona.turns.length} turns)`);
    spoken.push(await converse(ports, activityId, persona));
  }
  await waitProjected(ports, activityId, teacherCookie, spoken);
  await finishActivity(ports, activityId, teacherCookie);
  ports.log?.("report generation started");
  const reportStatus = await waitReportReady(ports, activityId, teacherCookie);
  ports.log?.(`report ${reportStatus}`);
  return { activityId, spoken, reportStatus };
}

export interface VerifyStep {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface VerifyResult {
  readonly steps: readonly VerifyStep[];
  readonly ok: boolean;
}

function latestView(frames: readonly Frame[]): unknown {
  let view: unknown;
  for (const frame of frames) {
    if (eventOf(frame) === "view") view = fieldOf(frame, "view");
  }
  return view;
}

function viewHasReplyAfter(firstTurn: string): (frames: readonly Frame[]) => boolean {
  return (frames) => {
    const view = latestView(frames);
    if (typeof view !== "object" || view === null) return false;
    const entries = arrayOf(view, "entries");
    const spoken = entries.findIndex(
      (entry) => fieldOf(entry, "kind") === "pi.user" && entryTextOf(entry) === firstTurn,
    );
    if (spoken < 0) return false;
    return entries
      .slice(spoken + 1)
      .some((entry) => fieldOf(entry, "kind") === "pi.assistant" && entryTextOf(entry).length > 0);
  };
}

async function transcriptHasTurn(ports: DemoPorts, activityId: string, persona: DemoPersona): Promise<boolean> {
  const cookie = await loginAs(ports, persona.email);
  const participantId = await participantIdOf(ports, activityId, cookie);
  const socket = await ports.connect(wsPath(activityId, participantId), cookie);
  try {
    const feed = new FrameFeed(socket);
    socket.send(JSON.stringify({ id: "watch", method: "watch", params: {} }));
    const first = persona.turns[0];
    if (first === undefined) throw new DemoError(`persona has no turns: ${persona.email}`);
    await feed.until(
      viewHasReplyAfter(first),
      ports.sleep,
      ports.timeouts?.turnMs ?? TURN_TIMEOUT_MS,
      `transcript of ${persona.email}`,
    );
    return true;
  } finally {
    socket.close();
  }
}

export async function verifyDemo(ports: DemoPorts): Promise<VerifyResult> {
  const steps: VerifyStep[] = [];
  const record = (name: string, run: () => Promise<string>): Promise<void> =>
    run().then(
      (detail) => {
        steps.push({ name, ok: true, detail });
      },
      (error: unknown) => {
        steps.push({ name, ok: false, detail: error instanceof Error ? error.message : String(error) });
      },
    );

  let teacherCookie: string | undefined;
  let activityId: string | undefined;
  let adminParked = false;

  await record("login", async () => {
    teacherCookie = await loginAs(ports, DEMO_TEACHER_EMAIL);
    for (const persona of DEMO_PERSONAS) await loginAs(ports, persona.email);
    const admin = await loginStatus(ports, DEMO_ADMIN_EMAIL);
    const parked = ports.production === true && (admin === 401 || admin === 403);
    if (admin !== 200 && !parked) {
      throw new DemoError(`admin login failed: HTTP ${admin}`);
    }
    adminParked = parked;
    return admin === 200
      ? `${DEMO_PERSONAS.length + 2} fixture accounts signed in`
      : `${DEMO_PERSONAS.length + 1} fixture accounts signed in (admin parked)`;
  });

  await record("classroom", async () => {
    if (!teacherCookie) throw new DemoError("skipped: teacher login failed");
    const { classroomId, activityId: found } = await demoActivityOf(ports, teacherCookie);
    activityId = found;
    const roster = await jsonOk(
      await ports.http(`/api/classrooms/${classroomId}/members`, { headers: { Cookie: teacherCookie } }),
      "classroom members",
    );
    const members = arrayOf(roster, "items");
    if (members.length < DEMO_PERSONAS.length) {
      throw new DemoError(`expected at least ${DEMO_PERSONAS.length} members, found ${members.length}`);
    }
    return `${DEMO_CLASSROOM_NAME}: ${members.length} members, activity ${found}`;
  });

  await record("dialogue", async () => {
    if (!activityId) throw new DemoError("skipped: classroom step failed");
    for (const persona of DEMO_PERSONAS) {
      if (!(await transcriptHasTurn(ports, activityId, persona))) {
        throw new DemoError(`transcript missing seeded turn for ${persona.email}`);
      }
    }
    return `${DEMO_PERSONAS.length} student transcripts replayed over the live pipeline`;
  });

  await record("report", async () => {
    if (!teacherCookie || !activityId) throw new DemoError("skipped: earlier step failed");
    const report = await jsonOk(
      await ports.http(`/api/activities/${activityId}/report`, { headers: { Cookie: teacherCookie } }),
      "report",
    );
    const status = strOf(report, "status");
    if (status !== "ready" && status !== "partial") throw new DemoError(`report status is ${status}`);
    const payload = fieldOf(report, "report");
    if (typeof payload !== "object" || payload === null) throw new DemoError("report payload missing");
    const students = arrayOf(payload, "students");
    if (students.length < DEMO_PERSONAS.length) {
      throw new DemoError(`expected at least ${DEMO_PERSONAS.length} student reports, found ${students.length}`);
    }
    for (const student of students) {
      if (fieldOf(student, "analysis") === undefined) {
        throw new DemoError(`student ${strOf(student, "participantId")} has no analysis`);
      }
    }
    const positioned = students.filter((student) => arrayOf(student, "positions").length > 0).length;
    if (positioned === 0) throw new DemoError("no student has stance positions");
    const classReport = fieldOf(payload, "classReport");
    if (typeof classReport !== "object" || classReport === null) {
      throw new DemoError("class report has no axes");
    }
    const axes = [...arrayOf(classReport, "axes"), ...arrayOf(classReport, "emergentAxes")];
    if (axes.length === 0) {
      throw new DemoError("class report has no axes");
    }
    return `${students.length} argument trees, ${positioned} with stance positions, ${axes.length} axes`;
  });

  await record("dashboard", async () => {
    const first = DEMO_PERSONAS[0];
    if (!first) throw new DemoError("no demo personas configured");
    const studentCookie = await loginAs(ports, first.email);
    const mine = await jsonOk(
      await ports.http("/api/me/reports", { headers: { Cookie: studentCookie } }),
      "me reports",
    );
    const items = arrayOf(mine, "items");
    if (activityId && !items.some((item) => strOf(item, "activityId") === activityId)) {
      throw new DemoError(`student dashboard missing activity ${activityId}`);
    }
    if (adminParked) {
      return "student report list reachable (admin parked in production; admin surface not exercised)";
    }
    const adminCookie = await loginAs(ports, DEMO_ADMIN_EMAIL);
    const overview = await ports.http("/api/admin/overview", { headers: { Cookie: adminCookie } });
    if (!overview.ok) throw new DemoError(`admin overview failed: HTTP ${overview.status}`);
    return "student report list and admin overview both reachable";
  });

  return { steps, ok: steps.every((step) => step.ok) };
}
