#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

const ORG = "ntnu-swe-2026-team4";
const REPO = "socrates-classroom";
const FULL_REPO = `${ORG}/${REPO}`;
const PROJECT_NUM = 2;
const DOMAIN_LABELS = new Set(["教室", "對話", "查詢", "防濫用", "成本", "報告", "管理"]);
const NO_SIZE_TYPES = new Set(["Epic", "Decision", "Request", "Chore"]);
const CONTAINER_TYPES = new Set(["Feature", "Epic"]);

interface SingleSelectMeta {
  id: string;
  options: Record<string, string>;
}

interface BoardMeta {
  projectId: string;
  issueTypes: Record<string, string>;
  issueFields: Record<string, SingleSelectMeta>;
  projectFields: Record<string, SingleSelectMeta>;
}

interface BoardIssue {
  itemId: string;
  number: number;
  title: string;
  state: string;
  status: string | null;
  team: string | null;
  type: string | null;
  priority: string | null;
  size: string | null;
  labels: string[];
  assignees: string[];
  blockedBy: Array<{ number: number; state: string }>;
  subTotal: number;
  prs: Array<{ number: number; state: string; isDraft: boolean }>;
}

const HELP: Record<string, string> = {
  root: [
    "Usage: node scripts/board.ts <command> [args] [--help]",
    "",
    "Manage GitHub issues and Project #2 (ntnu-swe-team4-kanban) using live GraphQL IDs.",
    "",
    "Commands:",
    "  meta       Resolve live Project #2, Issue Type, Priority/Size, and Status/Team IDs",
    "  list       List open issues on Project #2 with optional filters",
    "  audit      Run all 9 board hygiene checks (exits 1 if any drift is found)",
    "  set        Update issue type, labels, Project #2 Status/Team, and org Priority/Size",
    "  block      Add a blocked-by dependency (idempotent)",
    "  unblock    Remove a blocked-by dependency (idempotent)",
    "",
    "Run `node scripts/board.ts <command> --help` for command-specific options.",
  ].join("\n"),
  meta: [
    "Usage: node scripts/board.ts meta",
    "",
    "Resolve and print live JSON mapping for Project #2 ID, org Issue Types,",
    "org Issue Fields (Priority/Size), and Project #2 fields (Status/Team).",
  ].join("\n"),
  list: [
    "Usage: node scripts/board.ts list [--status <S>] [--type <T>] [--team <M>] [--json]",
    "",
    "Options:",
    "  --status <S>   Filter by Project #2 Status (e.g. 'Needs Decision', Pending, Ready)",
    "  --type <T>     Filter by org Issue Type (e.g. Decision, Bug, 'User Story')",
    "  --team <M>     Filter by Project #2 Team (Frontend, Backend, LLM, Common)",
    "  --json         Emit structured JSON to stdout",
    "  -h, --help     Show this help",
  ].join("\n"),
  audit: [
    "Usage: node scripts/board.ts audit [--json]",
    "",
    "Run all 9 board hygiene checks against live repo issues and Project #2.",
    "Exits 0 when drift is 0; exits 1 when any drift is detected.",
    "",
    "Options:",
    "  --json         Emit structured JSON report to stdout",
    "  -h, --help     Show this help",
  ].join("\n"),
  set: [
    "Usage: node scripts/board.ts set <issue-number> [options]",
    "",
    "Validate option names against live GitHub schema, auto-add to Project #2 if needed,",
    "and update org Issue Fields (Priority/Size) and Project #2 fields (Status/Team).",
    "",
    "Options:",
    "  --status <S>         Set Project #2 Status",
    "  --team <M>           Set Project #2 Team",
    "  --priority <P>       Set org Issue Field Priority (Urgent, High, Medium, Low)",
    "  --clear-priority     Clear org Issue Field Priority",
    "  --size <Z>           Set org Issue Field Size (XS, S, M, L, XL)",
    "  --clear-size         Clear org Issue Field Size",
    "  --type <T>           Set org Issue Type",
    "  --add-label <L>      Add a repo label (repeatable)",
    "  --remove-label <L>   Remove a repo label (repeatable)",
    "  --add-to-board       Ensure issue is added to Project #2",
    "  --dry-run            Validate options and preview planned mutations without writing",
    "  --json               Emit structured JSON summary to stdout",
    "  -h, --help           Show this help",
  ].join("\n"),
  block: [
    "Usage: node scripts/board.ts block <issue-number> <blocker-number> [--dry-run] [--json]",
    "",
    "Mark <issue-number> as blocked by <blocker-number>. Idempotent if already linked.",
    "",
    "Options:",
    "  --dry-run      Validate issues and check current state without writing",
    "  --json         Emit structured JSON summary to stdout",
    "  -h, --help     Show this help",
  ].join("\n"),
  unblock: [
    "Usage: node scripts/board.ts unblock <issue-number> <blocker-number> [--dry-run] [--json]",
    "",
    "Remove the blocked-by dependency from <issue-number> to <blocker-number>. Idempotent.",
    "",
    "Options:",
    "  --dry-run      Validate issues and check current state without writing",
    "  --json         Emit structured JSON summary to stdout",
    "  -h, --help     Show this help",
  ].join("\n"),
};

function hasHelpFlag(argv: string[]): boolean {
  return argv.includes("-h") || argv.includes("--help");
}

function gh(args: string[]): string {
  try {
    return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (err) {
    const e = err as { stderr?: string; message?: string };
    const detail = (e.stderr ?? e.message ?? "").trim();
    throw new Error(`gh ${args.slice(0, 3).join(" ")} failed: ${detail}`);
  }
}

function gql<T>(query: string, vars: Record<string, string | number> = {}, paginate = false): T {
  const args = ["api", "graphql"];
  if (paginate) args.push("--paginate", "--slurp");
  args.push("-f", `query=${query}`);
  for (const [k, v] of Object.entries(vars)) {
    args.push(typeof v === "number" ? "-F" : "-f", `${k}=${v}`);
  }
  return JSON.parse(gh(args)) as T;
}

function fetchMeta(): BoardMeta {
  interface RawMeta {
    data: {
      organization: {
        issueTypes: { nodes: Array<{ id: string; name: string }> };
        issueFields: { nodes: Array<{ id?: string; name?: string; options?: Array<{ id: string; name: string }> }> };
        projectV2: {
          id: string;
          fields: { nodes: Array<{ id?: string; name?: string; options?: Array<{ id: string; name: string }> }> };
        };
      };
    };
  }

  const raw = gql<RawMeta>(
    `query($org: String!, $num: Int!) {
      organization(login: $org) {
        issueTypes(first: 20) { nodes { id name } }
        issueFields(first: 30) {
          nodes { ... on IssueFieldSingleSelect { id name options { id name } } }
        }
        projectV2(number: $num) {
          id
          fields(first: 30) {
            nodes { ... on ProjectV2SingleSelectField { id name options { id name } } }
          }
        }
      }
    }`,
    { org: ORG, num: PROJECT_NUM },
  );

  const org = raw.data.organization;
  const issueTypes: Record<string, string> = {};
  for (const t of org.issueTypes.nodes) issueTypes[t.name] = t.id;

  const issueFields: Record<string, SingleSelectMeta> = {};
  for (const f of org.issueFields.nodes) {
    if (!f.id || !f.name || !f.options) continue;
    issueFields[f.name] = {
      id: f.id,
      options: Object.fromEntries(f.options.map((o) => [o.name, o.id])),
    };
  }

  const projectFields: Record<string, SingleSelectMeta> = {};
  for (const f of org.projectV2.fields.nodes) {
    if (!f.id || !f.name || !f.options || f.options.length === 0) continue;
    projectFields[f.name] = {
      id: f.id,
      options: Object.fromEntries(f.options.map((o) => [o.name, o.id])),
    };
  }

  return { projectId: org.projectV2.id, issueTypes, issueFields, projectFields };
}

function fetchBoardItems(): {
  openIssues: BoardIssue[];
  closedNotDone: Array<{ number: number; status: string | null }>;
} {
  interface RawPage {
    data: {
      organization: {
        projectV2: {
          items: {
            nodes: Array<{
              id: string;
              type: string;
              isArchived: boolean;
              fieldValues: { nodes: Array<{ name?: string; field?: { name?: string } }> };
              content: {
                number?: number;
                title?: string;
                state?: string;
                issueType?: { name: string } | null;
                labels?: { nodes: Array<{ name: string }> };
                assignees?: { nodes: Array<{ login: string }> };
                blockedBy?: { nodes: Array<{ number: number; state: string }> };
                subIssuesSummary?: { total: number } | null;
                closedByPullRequestsReferences?: { nodes: Array<{ number: number; state: string; isDraft: boolean }> };
                issueFieldValues?: { nodes: Array<{ name?: string; field?: { name?: string } }> };
              } | null;
            }>;
          };
        };
      };
    };
  }

  const pages = gql<RawPage[]>(
    `query($endCursor: String) {
      organization(login: "${ORG}") {
        projectV2(number: ${PROJECT_NUM}) {
          items(first: 100, after: $endCursor) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id type isArchived
              fieldValues(first: 20) {
                nodes { ... on ProjectV2ItemFieldSingleSelectValue { name field { ... on ProjectV2SingleSelectField { name } } } }
              }
              content {
                ... on Issue {
                  number title state
                  issueType { name }
                  labels(first: 20) { nodes { name } }
                  assignees(first: 10) { nodes { login } }
                  blockedBy(first: 20) { nodes { number state } }
                  subIssuesSummary { total }
                  closedByPullRequestsReferences(first: 10) { nodes { number state isDraft } }
                  issueFieldValues(first: 20) {
                    nodes { ... on IssueFieldSingleSelectValue { name field { ... on IssueFieldSingleSelect { name } } } }
                  }
                }
              }
            }
          }
        }
      }
    }`,
    {},
    true,
  );

  const openIssues: BoardIssue[] = [];
  const closedNotDone: Array<{ number: number; status: string | null }> = [];

  for (const page of pages) {
    for (const item of page.data.organization.projectV2.items.nodes) {
      if (item.isArchived || item.type !== "ISSUE" || !item.content?.number) continue;
      const pFields: Record<string, string> = {};
      for (const fv of item.fieldValues.nodes) {
        if (fv.field?.name && fv.name) pFields[fv.field.name] = fv.name;
      }
      const status = pFields.Status ?? null;
      if (item.content.state === "CLOSED") {
        if (status !== "Done") closedNotDone.push({ number: item.content.number, status });
        continue;
      }
      if (item.content.state !== "OPEN") continue;

      const iFields: Record<string, string> = {};
      for (const fv of item.content.issueFieldValues?.nodes ?? []) {
        if (fv.field?.name && fv.name) iFields[fv.field.name] = fv.name;
      }
      openIssues.push({
        itemId: item.id,
        number: item.content.number,
        title: item.content.title ?? "",
        state: item.content.state,
        status,
        team: pFields.Team ?? null,
        type: item.content.issueType?.name ?? null,
        priority: iFields.Priority ?? null,
        size: iFields.Size ?? null,
        labels: (item.content.labels?.nodes ?? []).map((l) => l.name),
        assignees: (item.content.assignees?.nodes ?? []).map((a) => a.login),
        blockedBy: item.content.blockedBy?.nodes ?? [],
        subTotal: item.content.subIssuesSummary?.total ?? 0,
        prs: item.content.closedByPullRequestsReferences?.nodes ?? [],
      });
    }
  }

  openIssues.sort((a, b) => a.number - b.number);
  return { openIssues, closedNotDone };
}

function fetchOpenRepoIssueNumbers(): number[] {
  interface RawPage {
    data: { repository: { issues: { nodes: Array<{ number: number }> } } };
  }
  const pages = gql<RawPage[]>(
    `query($endCursor: String) {
      repository(owner: "${ORG}", name: "${REPO}") {
        issues(first: 100, states: OPEN, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes { number }
        }
      }
    }`,
    {},
    true,
  );
  return pages.flatMap((p) => p.data.repository.issues.nodes.map((n) => n.number)).sort((a, b) => a - b);
}

function fetchIssueRef(num: number): { issueId: string; itemId: string | null; blockedByNumbers: number[] } {
  interface Raw {
    data: {
      repository: {
        issue: {
          id: string;
          blockedBy: { nodes: Array<{ number: number }> };
          projectItems: { nodes: Array<{ id: string; project: { number: number } }> };
        } | null;
      };
    };
  }
  const raw = gql<Raw>(
    `query($owner: String!, $repo: String!, $num: Int!) {
      repository(owner: $owner, name: $repo) {
        issue(number: $num) {
          id
          blockedBy(first: 50) { nodes { number } }
          projectItems(first: 10) { nodes { id project { number } } }
        }
      }
    }`,
    { owner: ORG, repo: REPO, num },
  );
  const issue = raw.data.repository.issue;
  if (!issue) throw new Error(`Issue #${num} not found in ${FULL_REPO}`);
  const item = issue.projectItems.nodes.find((n) => n.project.number === PROJECT_NUM);
  return {
    issueId: issue.id,
    itemId: item?.id ?? null,
    blockedByNumbers: issue.blockedBy.nodes.map((n) => n.number),
  };
}

function requireOption(
  field: SingleSelectMeta | undefined,
  fieldName: string,
  optionName: string,
): { fieldId: string; optionId: string } {
  if (!field) throw new Error(`Field "${fieldName}" not found on live board`);
  const optionId = field.options[optionName];
  if (!optionId) {
    const valid = Object.keys(field.options).join(", ");
    throw new Error(`Invalid ${fieldName} "${optionName}". Valid options: ${valid}`);
  }
  return { fieldId: field.id, optionId };
}

function cmdMeta(argv: string[]): void {
  if (hasHelpFlag(argv)) {
    process.stdout.write(`${HELP.meta}\n`);
    return;
  }
  process.stdout.write(`${JSON.stringify(fetchMeta(), null, 2)}\n`);
}

function cmdList(argv: string[]): void {
  if (hasHelpFlag(argv)) {
    process.stdout.write(`${HELP.list}\n`);
    return;
  }
  const { values } = parseArgs({
    args: argv,
    options: {
      status: { type: "string" },
      type: { type: "string" },
      team: { type: "string" },
      json: { type: "boolean", default: false },
    },
  });
  let { openIssues } = fetchBoardItems();
  if (values.status) openIssues = openIssues.filter((i) => i.status === values.status);
  if (values.type) openIssues = openIssues.filter((i) => i.type === values.type);
  if (values.team) openIssues = openIssues.filter((i) => i.team === values.team);

  if (values.json) {
    process.stdout.write(`${JSON.stringify(openIssues, null, 2)}\n`);
    return;
  }
  for (const i of openIssues) {
    const blockers = i.blockedBy
      .filter((b) => b.state === "OPEN")
      .map((b) => `#${b.number}`)
      .join(",");
    const extra = blockers ? ` [blockedBy:${blockers}]` : "";
    process.stdout.write(
      `#${String(i.number).padStart(3)} | ${(i.status ?? "-").padEnd(14)} | ${(i.type ?? "-").padEnd(15)} | P:${(i.priority ?? "-").padEnd(6)} | S:${(i.size ?? "-").padEnd(2)} | T:${(i.team ?? "-").padEnd(8)} | ${i.title}${extra}\n`,
    );
  }
}

function cmdAudit(argv: string[]): void {
  if (hasHelpFlag(argv)) {
    process.stdout.write(`${HELP.audit}\n`);
    return;
  }
  const { values } = parseArgs({ args: argv, options: { json: { type: "boolean", default: false } } });
  const repoOpen = fetchOpenRepoIssueNumbers();
  const { openIssues, closedNotDone } = fetchBoardItems();
  const onBoard = new Set(openIssues.map((i) => i.number));

  const findings = {
    openNotOnBoard: repoOpen.filter((n) => !onBoard.has(n)),
    closedNotDone,
    openInDoneOrEmpty: openIssues
      .filter((i) => !i.status || i.status === "Done")
      .map((i) => ({ number: i.number, status: i.status })),
    missingType: openIssues.filter((i) => !i.type).map((i) => i.number),
    missingTeam: openIssues.filter((i) => i.status !== "Backlog" && !i.team).map((i) => i.number),
    missingDomainLabel: openIssues
      .filter((i) => i.status !== "Backlog" && !i.labels.some((l) => DOMAIN_LABELS.has(l)))
      .map((i) => i.number),
    missingPriority: openIssues
      .filter((i) => i.status !== "Backlog" && i.type !== "Epic" && !i.priority)
      .map((i) => i.number),
    missingSize: openIssues
      .filter((i) => i.status !== "Backlog" && (!i.type || !NO_SIZE_TYPES.has(i.type)) && !i.size)
      .map((i) => i.number),
    unexpectedSize: openIssues
      .filter((i) => i.type && NO_SIZE_TYPES.has(i.type) && i.size)
      .map((i) => ({ number: i.number, type: i.type, size: i.size })),
    unexpectedPriorityOnEpic: openIssues
      .filter((i) => i.type === "Epic" && i.priority)
      .map((i) => ({ number: i.number, priority: i.priority })),
    inProgressLeafNoAssignee: openIssues
      .filter((i) => i.status === "In progress" && (!i.type || !CONTAINER_TYPES.has(i.type)) && i.assignees.length === 0)
      .map((i) => i.number),
    inProgressWithOpenPr: openIssues
      .filter((i) => i.status === "In progress" && i.prs.some((p) => p.state === "OPEN" && !p.isDraft))
      .map((i) => ({ number: i.number, prs: i.prs.filter((p) => p.state === "OPEN" && !p.isDraft).map((p) => p.number) })),
    inReviewWithoutOpenPr: openIssues
      .filter((i) => i.status === "In review" && !i.prs.some((p) => p.state === "OPEN" && !p.isDraft))
      .map((i) => i.number),
    needsDecisionNonDecision: openIssues
      .filter((i) => i.status === "Needs Decision" && i.type !== "Decision")
      .map((i) => ({ number: i.number, type: i.type })),
    decisionNotInNeedsDecision: openIssues
      .filter((i) => i.type === "Decision" && i.status !== "Needs Decision")
      .map((i) => ({ number: i.number, status: i.status })),
    pendingWithoutOpenBlocker: openIssues
      .filter((i) => i.status === "Pending" && !i.blockedBy.some((b) => b.state === "OPEN"))
      .map((i) => i.number),
    openBlockerNotPending: openIssues
      .filter((i) => i.status !== "Pending" && i.blockedBy.some((b) => b.state === "OPEN"))
      .map((i) => ({ number: i.number, status: i.status })),
    openDecisionWithSubIssues: openIssues
      .filter((i) => i.type === "Decision" && i.subTotal > 0)
      .map((i) => ({ number: i.number, subTotal: i.subTotal })),
    requestOutsideBacklog: openIssues
      .filter((i) => i.type === "Request" && i.status !== "Backlog")
      .map((i) => i.number),
  };

  const countsByStatus: Record<string, number> = {};
  for (const i of openIssues) {
    const k = i.status ?? "(none)";
    countsByStatus[k] = (countsByStatus[k] ?? 0) + 1;
  }

  const totalDrift = Object.values(findings).reduce((sum, list) => sum + list.length, 0);
  if (values.json) {
    process.stdout.write(
      `${JSON.stringify({ openRepo: repoOpen.length, openOnBoard: openIssues.length, countsByStatus, totalDrift, findings }, null, 2)}\n`,
    );
  } else {
    process.stdout.write(`Board audit: ${openIssues.length}/${repoOpen.length} open issues on Project #${PROJECT_NUM}\n`);
    process.stdout.write(`Status counts: ${JSON.stringify(countsByStatus)}\n`);
    if (totalDrift === 0) {
      process.stdout.write("OK: 0 drift across all checks.\n");
    } else {
      for (const [k, v] of Object.entries(findings)) {
        if (v.length > 0) process.stdout.write(`  - ${k} (${v.length}): ${JSON.stringify(v)}\n`);
      }
    }
  }
  if (totalDrift > 0) process.exit(1);
}

function cmdSet(argv: string[]): void {
  if (hasHelpFlag(argv)) {
    process.stdout.write(`${HELP.set}\n`);
    return;
  }
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      status: { type: "string" },
      team: { type: "string" },
      priority: { type: "string" },
      size: { type: "string" },
      "clear-priority": { type: "boolean", default: false },
      "clear-size": { type: "boolean", default: false },
      type: { type: "string" },
      "add-label": { type: "string", multiple: true },
      "remove-label": { type: "string", multiple: true },
      "add-to-board": { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });

  const num = Number(positionals[0]);
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error("Missing or invalid <issue-number>. Run `board.ts set --help` for usage.");
  }
  if (values.priority && values["clear-priority"]) throw new Error("Cannot combine --priority and --clear-priority");
  if (values.size && values["clear-size"]) throw new Error("Cannot combine --size and --clear-size");

  const meta = fetchMeta();
  const ref = fetchIssueRef(num);
  const dryRun = Boolean(values["dry-run"]);

  // Validate ALL requested options before performing any mutation
  if (values.type && !meta.issueTypes[values.type]) {
    throw new Error(`Invalid Type "${values.type}". Valid types: ${Object.keys(meta.issueTypes).join(", ")}`);
  }
  const statusTarget = values.status ? requireOption(meta.projectFields.Status, "Status", values.status) : null;
  const teamTarget = values.team ? requireOption(meta.projectFields.Team, "Team", values.team) : null;
  const priorityTarget = values.priority ? requireOption(meta.issueFields.Priority, "Priority", values.priority) : null;
  const sizeTarget = values.size ? requireOption(meta.issueFields.Size, "Size", values.size) : null;

  const needBoard = Boolean(values["add-to-board"] || statusTarget || teamTarget);
  const willAddToBoard = needBoard && !ref.itemId;
  const actions: string[] = [];

  if (willAddToBoard) actions.push(`add-to-project #${PROJECT_NUM}`);
  if (values.type) actions.push(`type=${values.type}`);
  for (const l of values["add-label"] ?? []) actions.push(`+label=${l}`);
  for (const l of values["remove-label"] ?? []) actions.push(`-label=${l}`);
  if (values.status) actions.push(`status=${values.status}`);
  if (values.team) actions.push(`team=${values.team}`);
  if (values.priority) actions.push(`priority=${values.priority}`);
  if (values["clear-priority"]) actions.push("clear-priority");
  if (values.size) actions.push(`size=${values.size}`);
  if (values["clear-size"]) actions.push("clear-size");

  if (actions.length === 0) {
    throw new Error("No changes specified. Run `board.ts set --help` for options.");
  }

  if (!dryRun) {
    let itemId = ref.itemId;
    if (willAddToBoard) {
      const added = JSON.parse(
        gh([
          "project",
          "item-add",
          String(PROJECT_NUM),
          "--owner",
          ORG,
          "--url",
          `https://github.com/${FULL_REPO}/issues/${num}`,
          "--format",
          "json",
        ]),
      ) as { id: string };
      itemId = added.id;
    }

    if (values.type) {
      gh(["issue", "edit", String(num), "--repo", FULL_REPO, "--type", values.type]);
    }

    const labelArgs: string[] = [];
    for (const l of values["add-label"] ?? []) labelArgs.push("--add-label", l);
    for (const l of values["remove-label"] ?? []) labelArgs.push("--remove-label", l);
    if (labelArgs.length > 0) {
      gh(["issue", "edit", String(num), "--repo", FULL_REPO, ...labelArgs]);
    }

    if (statusTarget && itemId) {
      gql(
        `mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){
          updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f,value:{singleSelectOptionId:$o}}){projectV2Item{id}}
        }`,
        { p: meta.projectId, i: itemId, f: statusTarget.fieldId, o: statusTarget.optionId },
      );
    }

    if (teamTarget && itemId) {
      gql(
        `mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){
          updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f,value:{singleSelectOptionId:$o}}){projectV2Item{id}}
        }`,
        { p: meta.projectId, i: itemId, f: teamTarget.fieldId, o: teamTarget.optionId },
      );
    }

    const issueFieldInputs: string[] = [];
    if (priorityTarget) {
      issueFieldInputs.push(`{fieldId:"${priorityTarget.fieldId}",singleSelectOptionId:"${priorityTarget.optionId}"}`);
    } else if (values["clear-priority"] && meta.issueFields.Priority) {
      issueFieldInputs.push(`{fieldId:"${meta.issueFields.Priority.id}",delete:true}`);
    }
    if (sizeTarget) {
      issueFieldInputs.push(`{fieldId:"${sizeTarget.fieldId}",singleSelectOptionId:"${sizeTarget.optionId}"}`);
    } else if (values["clear-size"] && meta.issueFields.Size) {
      issueFieldInputs.push(`{fieldId:"${meta.issueFields.Size.id}",delete:true}`);
    }

    if (issueFieldInputs.length > 0) {
      gql(
        `mutation($i:ID!){setIssueFieldValue(input:{issueId:$i,issueFields:[${issueFieldInputs.join(",")}]}){clientMutationId}}`,
        { i: ref.issueId },
      );
    }
  }

  if (values.json) {
    process.stdout.write(`${JSON.stringify({ issue: num, dryRun, actions }, null, 2)}\n`);
  } else {
    process.stdout.write(`${dryRun ? "[dry-run] Would update" : "Updated"} #${num}: ${actions.join(", ")}\n`);
  }
}

function cmdBlock(argv: string[], remove: boolean): void {
  const cmdName = remove ? "unblock" : "block";
  if (hasHelpFlag(argv)) {
    process.stdout.write(`${HELP[cmdName]}\n`);
    return;
  }
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });
  const issueNum = Number(positionals[0]);
  const blockerNum = Number(positionals[1]);
  if (!Number.isInteger(issueNum) || !Number.isInteger(blockerNum) || issueNum <= 0 || blockerNum <= 0) {
    throw new Error(`Usage: board.ts ${cmdName} <issue-number> <blocker-number> [--dry-run]`);
  }
  if (issueNum === blockerNum) throw new Error("An issue cannot block itself");

  const issueRef = fetchIssueRef(issueNum);
  const blockerRef = fetchIssueRef(blockerNum);
  const alreadyBlocked = issueRef.blockedByNumbers.includes(blockerNum);
  const dryRun = Boolean(values["dry-run"]);

  const noop = remove ? !alreadyBlocked : alreadyBlocked;
  if (!noop && !dryRun) {
    const mutation = remove ? "removeBlockedBy" : "addBlockedBy";
    gql(`mutation($i:ID!,$b:ID!){${mutation}(input:{issueId:$i,blockingIssueId:$b}){issue{number}}}`, {
      i: issueRef.issueId,
      b: blockerRef.issueId,
    });
  }

  if (values.json) {
    process.stdout.write(
      `${JSON.stringify({ action: cmdName, issue: issueNum, blocker: blockerNum, dryRun, noop }, null, 2)}\n`,
    );
  } else if (noop) {
    process.stdout.write(
      `No-op: #${issueNum} is ${remove ? "not" : "already"} blocked by #${blockerNum}\n`,
    );
  } else {
    const verb = dryRun ? `[dry-run] Would ${cmdName}` : remove ? "Unblocked" : "Blocked";
    const prep = remove ? "from" : "by";
    process.stdout.write(`${verb} #${issueNum} ${prep} #${blockerNum}\n`);
  }
}

function main(): void {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") {
    process.stdout.write(`${HELP.root}\n`);
    return;
  }
  switch (cmd) {
    case "meta":
      cmdMeta(rest);
      break;
    case "list":
      cmdList(rest);
      break;
    case "audit":
      cmdAudit(rest);
      break;
    case "set":
      cmdSet(rest);
      break;
    case "block":
      cmdBlock(rest, false);
      break;
    case "unblock":
      cmdBlock(rest, true);
      break;
    default:
      throw new Error(`Unknown command "${cmd}". Run \`board.ts --help\` for available commands.`);
  }
}

try {
  main();
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  process.stderr.write(`Error: ${msg}\n`);
  process.exit(1);
}
