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
  prs: Array<{ number: number; state: string }>;
}

function gh(args: string[]): string {
  try {
    return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (err) {
    const e = err as { stderr?: string; message?: string };
    throw new Error(`gh ${args.slice(0, 3).join(" ")} failed: ${(e.stderr ?? e.message ?? "").trim()}`);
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
                closedByPullRequestsReferences?: { nodes: Array<{ number: number; state: string }> };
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
                  closedByPullRequestsReferences(first: 10) { nodes { number state } }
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

function fetchIssueRef(num: number): { issueId: string; itemId: string | null } {
  interface Raw {
    data: {
      repository: {
        issue: {
          id: string;
          projectItems: { nodes: Array<{ id: string; project: { number: number } }> };
        };
      };
    };
  }
  const raw = gql<Raw>(
    `query($owner: String!, $repo: String!, $num: Int!) {
      repository(owner: $owner, name: $repo) {
        issue(number: $num) {
          id
          projectItems(first: 10) { nodes { id project { number } } }
        }
      }
    }`,
    { owner: ORG, repo: REPO, num },
  );
  const issue = raw.data.repository.issue;
  const item = issue.projectItems.nodes.find((n) => n.project.number === PROJECT_NUM);
  return { issueId: issue.id, itemId: item?.id ?? null };
}

function requireOption(field: SingleSelectMeta | undefined, fieldName: string, optionName: string): { fieldId: string; optionId: string } {
  if (!field) throw new Error(`Field "${fieldName}" not found on live board`);
  const optionId = field.options[optionName];
  if (!optionId) {
    const valid = Object.keys(field.options).join(", ");
    throw new Error(`Invalid ${fieldName} "${optionName}". Valid options: ${valid}`);
  }
  return { fieldId: field.id, optionId };
}

function cmdMeta(): void {
  process.stdout.write(`${JSON.stringify(fetchMeta(), null, 2)}\n`);
}

function cmdList(argv: string[]): void {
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
    const blockers = i.blockedBy.filter((b) => b.state === "OPEN").map((b) => `#${b.number}`).join(",");
    const extra = blockers ? ` [blockedBy:${blockers}]` : "";
    process.stdout.write(
      `#${String(i.number).padStart(3)} | ${(i.status ?? "-").padEnd(14)} | ${(i.type ?? "-").padEnd(15)} | P:${(i.priority ?? "-").padEnd(6)} | S:${(i.size ?? "-").padEnd(2)} | T:${(i.team ?? "-").padEnd(8)} | ${i.title}${extra}\n`,
    );
  }
}

function cmdAudit(argv: string[]): void {
  const { values } = parseArgs({ args: argv, options: { json: { type: "boolean", default: false } } });
  const repoOpen = fetchOpenRepoIssueNumbers();
  const { openIssues, closedNotDone } = fetchBoardItems();
  const onBoard = new Set(openIssues.map((i) => i.number));

  const findings = {
    openNotOnBoard: repoOpen.filter((n) => !onBoard.has(n)),
    closedNotDone,
    openInDoneOrEmpty: openIssues.filter((i) => !i.status || i.status === "Done").map((i) => ({ number: i.number, status: i.status })),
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
      .filter((i) => i.status === "In progress" && i.prs.some((p) => p.state === "OPEN"))
      .map((i) => ({ number: i.number, prs: i.prs.filter((p) => p.state === "OPEN").map((p) => p.number) })),
    inReviewWithoutOpenPr: openIssues
      .filter((i) => i.status === "In review" && !i.prs.some((p) => p.state === "OPEN"))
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
    process.stdout.write(`${JSON.stringify({ openRepo: repoOpen.length, openOnBoard: openIssues.length, countsByStatus, totalDrift, findings }, null, 2)}\n`);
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
    },
  });

  const num = Number(positionals[0]);
  if (!Number.isInteger(num) || num <= 0) throw new Error("Usage: board.ts set <issue-number> [options]");

  const meta = fetchMeta();
  const ref = fetchIssueRef(num);
  let itemId = ref.itemId;

  const needBoard = Boolean(values["add-to-board"] || values.status || values.team);
  if (needBoard && !itemId) {
    const added = JSON.parse(
      gh(["project", "item-add", String(PROJECT_NUM), "--owner", ORG, "--url", `https://github.com/${FULL_REPO}/issues/${num}`, "--format", "json"]),
    ) as { id: string };
    itemId = added.id;
  }

  if (values.type) {
    if (!meta.issueTypes[values.type]) {
      throw new Error(`Invalid Type "${values.type}". Valid types: ${Object.keys(meta.issueTypes).join(", ")}`);
    }
    gh(["issue", "edit", String(num), "--repo", FULL_REPO, "--type", values.type]);
  }

  const labelArgs: string[] = [];
  for (const l of values["add-label"] ?? []) labelArgs.push("--add-label", l);
  for (const l of values["remove-label"] ?? []) labelArgs.push("--remove-label", l);
  if (labelArgs.length > 0) {
    gh(["issue", "edit", String(num), "--repo", FULL_REPO, ...labelArgs]);
  }

  if (values.status && itemId) {
    const { fieldId, optionId } = requireOption(meta.projectFields.Status, "Status", values.status);
    gql(
      `mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){
        updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f,value:{singleSelectOptionId:$o}}){projectV2Item{id}}
      }`,
      { p: meta.projectId, i: itemId, f: fieldId, o: optionId },
    );
  }

  if (values.team && itemId) {
    const { fieldId, optionId } = requireOption(meta.projectFields.Team, "Team", values.team);
    gql(
      `mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){
        updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f,value:{singleSelectOptionId:$o}}){projectV2Item{id}}
      }`,
      { p: meta.projectId, i: itemId, f: fieldId, o: optionId },
    );
  }

  const issueFieldInputs: string[] = [];
  if (values.priority) {
    const { fieldId, optionId } = requireOption(meta.issueFields.Priority, "Priority", values.priority);
    issueFieldInputs.push(`{fieldId:"${fieldId}",singleSelectOptionId:"${optionId}"}`);
  } else if (values["clear-priority"] && meta.issueFields.Priority) {
    issueFieldInputs.push(`{fieldId:"${meta.issueFields.Priority.id}",delete:true}`);
  }
  if (values.size) {
    const { fieldId, optionId } = requireOption(meta.issueFields.Size, "Size", values.size);
    issueFieldInputs.push(`{fieldId:"${fieldId}",singleSelectOptionId:"${optionId}"}`);
  } else if (values["clear-size"] && meta.issueFields.Size) {
    issueFieldInputs.push(`{fieldId:"${meta.issueFields.Size.id}",delete:true}`);
  }

  if (issueFieldInputs.length > 0) {
    gql(
      `mutation($i:ID!){setIssueFieldValue(input:{issueId:$i,issueFields:[${issueFieldInputs.join(",")}]}){clientMutationId}}`,
      { i: ref.issueId },
    );
  }

  process.stdout.write(`Updated #${num}\n`);
}

function cmdBlock(argv: string[], remove: boolean): void {
  const issueNum = Number(argv[0]);
  const blockerNum = Number(argv[1]);
  if (!Number.isInteger(issueNum) || !Number.isInteger(blockerNum)) {
    throw new Error(`Usage: board.ts ${remove ? "unblock" : "block"} <issue-number> <blocker-number>`);
  }
  const issueRef = fetchIssueRef(issueNum);
  const blockerRef = fetchIssueRef(blockerNum);
  const mutation = remove ? "removeBlockedBy" : "addBlockedBy";
  gql(
    `mutation($i:ID!,$b:ID!){${mutation}(input:{issueId:$i,blockingIssueId:$b}){issue{number}}}`,
    { i: issueRef.issueId, b: blockerRef.issueId },
  );
  process.stdout.write(`${remove ? "Unblocked" : "Blocked"} #${issueNum} ${remove ? "from" : "by"} #${blockerNum}\n`);
}

function main(): void {
  const [cmd, ...rest] = process.argv.slice(2);
  switch (cmd) {
    case "meta":
      cmdMeta();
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
      process.stderr.write(
        [
          "Usage: node .agents/skills/org-board/scripts/board.ts <command> [args]",
          "",
          "Commands:",
          "  meta                                        Resolve live Project #2, Type, Priority/Size, Status/Team IDs",
          "  list [--status S] [--type T] [--team M]     List open issues on Project #2 (--json supported)",
          "  audit [--json]                              Run all board hygiene checks (exits 1 on drift)",
          "  set <N> [--status S] [--team M] [--priority P|--clear-priority] [--size Z|--clear-size]",
          "          [--type T] [--add-label L] [--remove-label L] [--add-to-board]",
          "  block <N> <blockerN>                        Add blocked-by dependency",
          "  unblock <N> <blockerN>                      Remove blocked-by dependency",
          "",
        ].join("\n"),
      );
      process.exit(cmd ? 1 : 0);
  }
}

main();
