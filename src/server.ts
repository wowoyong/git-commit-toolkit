import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { execFileSync } from "child_process";

const VALID_TYPES = [
  "feat", "fix", "refactor", "ci", "docs", "test",
  "chore", "style", "perf", "build", "revert",
] as const;

const TYPE_LABELS: Record<string, string> = {
  feat: "새 기능",
  fix: "버그 수정",
  refactor: "리팩토링",
  ci: "CI/CD 변경",
  docs: "문서 변경",
  test: "테스트 추가/수정",
  chore: "빌드/설정 변경",
  style: "코드 스타일 변경",
  perf: "성능 개선",
  build: "빌드 시스템 변경",
  revert: "되돌리기",
};

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] }).trim();
}

function gitSafe(...args: string[]): string {
  try {
    return git(...args);
  } catch (e: any) {
    return e.stderr?.toString() || e.message || "git 명령 실행 실패";
  }
}

// --- Tool implementations ---

function analyzeDiff(): string {
  const staged = gitSafe("diff", "--cached", "--stat");
  const unstaged = gitSafe("diff", "--stat");
  const untracked = gitSafe("ls-files", "--others", "--exclude-standard");

  const parts: string[] = [];

  if (staged) parts.push(`## 스테이징된 변경사항\n${staged}`);
  else parts.push("## 스테이징된 변경사항\n없음");

  if (unstaged) parts.push(`## 스테이징 안 된 변경사항\n${unstaged}`);
  if (untracked) parts.push(`## 새 파일 (untracked)\n${untracked}`);

  const status = gitSafe("status", "--short");
  parts.push(`## git status\n${status || "깨끗한 상태"}`);

  return parts.join("\n\n");
}

function suggestCommitType(): string {
  const diff = gitSafe("diff", "--cached", "--name-only");
  if (!diff) return "변경사항이 없습니다. 먼저 git add로 스테이징하세요.";

  const files = diff.split("\n").filter(Boolean);
  const stats = {
    test: 0, docs: 0, ci: 0, style: 0, config: 0, feature: 0, fix: 0,
  };

  for (const f of files) {
    if (f.includes("test") || f.includes("spec")) stats.test++;
    else if (f.includes("README") || f.includes("docs/") || f.endsWith(".md")) stats.docs++;
    else if (f.includes(".github/") || f.includes("Dockerfile") || f.includes("deploy")) stats.ci++;
    else if (f.includes("eslint") || f.includes("prettier")) stats.style++;
    else if (f.includes("package.json") || f.includes("tsconfig") || f.includes(".env")) stats.config++;
    else stats.feature++;
  }

  // 변경 내용 분석
  const diffContent = gitSafe("diff", "--cached");
  const hasFixKeywords = /fix|bug|error|issue|patch|hotfix/i.test(diffContent);

  let suggested = "feat";
  if (stats.test > stats.feature) suggested = "test";
  else if (stats.docs > stats.feature) suggested = "docs";
  else if (stats.ci > stats.feature) suggested = "ci";
  else if (stats.style > stats.feature) suggested = "style";
  else if (stats.config > 0 && stats.feature === 0) suggested = "chore";
  else if (hasFixKeywords) suggested = "fix";

  const result = [
    `추천 타입: ${suggested} (${TYPE_LABELS[suggested]})`,
    "",
    "변경 파일 분석:",
    ...files.map((f) => `  - ${f}`),
    "",
    "전체 타입 목록:",
    ...VALID_TYPES.map((t) => `  ${t}: ${TYPE_LABELS[t]}`),
  ];

  return result.join("\n");
}

function validateMessage(message: string): string {
  const errors: string[] = [];
  const warnings: string[] = [];
  const firstLine = message.split("\n")[0];

  // type 추출
  const typeMatch = firstLine.match(/^([a-z]+)/);
  const type = typeMatch?.[1] || "";

  if (!VALID_TYPES.includes(type as any)) {
    errors.push(`허용되지 않는 타입: "${type}". 허용: ${VALID_TYPES.join(", ")}`);
  }

  // 스코프 형식 검증
  const scopedMatch = firstLine.match(/^[a-z]+\(([^)]*)\):/);
  if (scopedMatch && !/^[a-zA-Z0-9_/-]+$/.test(scopedMatch[1])) {
    errors.push(`스코프에 허용되지 않는 문자: "${scopedMatch[1]}"`);
  }

  if (!firstLine.includes(": ")) {
    errors.push('형식 오류: "type: 설명" 형식이어야 합니다.');
  }

  if (firstLine.length > 100) {
    warnings.push(`제목이 ${firstLine.length}자입니다 (100자 이하 권장).`);
  }

  const colonIdx = firstLine.indexOf(": ");
  if (colonIdx >= 0 && firstLine.substring(colonIdx + 2).trim().length === 0) {
    errors.push("설명이 비어있습니다.");
  }

  if (errors.length === 0) {
    return `✅ 유효한 커밋 메시지입니다.\n\n메시지: ${firstLine}${warnings.length > 0 ? "\n\n경고:\n" + warnings.map((w) => `  - ${w}`).join("\n") : ""}`;
  }

  return `❌ 유효하지 않은 커밋 메시지:\n\n${errors.map((e) => `  - ${e}`).join("\n")}${warnings.length > 0 ? "\n\n경고:\n" + warnings.map((w) => `  - ${w}`).join("\n") : ""}`;
}

function autoCommit(type: string, subject: string, scope?: string, body?: string): string {
  // 유효성 검사
  if (!VALID_TYPES.includes(type as any)) {
    return `허용되지 않는 타입: "${type}". 허용: ${VALID_TYPES.join(", ")}`;
  }
  if (!subject || subject.trim().length === 0) {
    return "커밋 설명이 비어있습니다.";
  }
  if (subject.includes("\n")) {
    return "커밋 설명은 한 줄이어야 합니다.";
  }
  if (subject.length > 200) {
    return "커밋 설명이 너무 깁니다 (최대 200자).";
  }
  if (scope && !/^[a-zA-Z0-9_/-]+$/.test(scope)) {
    return `스코프에 허용되지 않는 문자: "${scope}" (영문, 숫자, -, _, / 만 허용)`;
  }
  if (body && body.length > 10000) {
    return "본문이 너무 깁니다 (최대 10000자).";
  }

  // 스테이징 확인
  const staged = gitSafe("diff", "--cached", "--name-only");
  if (!staged) {
    return "스테이징된 변경사항이 없습니다. 먼저 git add로 파일을 추가하세요.";
  }

  // 메시지 생성
  let message = scope ? `${type}(${scope}): ${subject}` : `${type}: ${subject}`;
  if (body) message += `\n\n${body}`;

  // Co-authored-by 추가 (환경변수로 커스터마이즈 가능)
  const coAuthor = process.env.GIT_CO_AUTHOR || "Claude <noreply@anthropic.com>";
  message += `\n\nCo-Authored-By: ${coAuthor}`;

  try {
    git("commit", "-m", message);
    const hash = git("rev-parse", "--short", "HEAD");
    const filesChanged = staged.split("\n").filter(Boolean).length;
    return `✅ 커밋 완료\n\n해시: ${hash}\n메시지: ${message.split("\n")[0]}\n파일: ${filesChanged}개`;
  } catch (e: any) {
    return `❌ 커밋 실패: ${e.message}`;
  }
}

function commitAndPush(type: string, subject: string, scope?: string): string {
  const commitResult = autoCommit(type, subject, scope);
  if (!commitResult.startsWith("✅")) return commitResult;

  try {
    const branch = git("rev-parse", "--abbrev-ref", "HEAD");
    let remote = "origin";
    try {
      const upstream = git("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}");
      remote = upstream.split("/")[0];
    } catch {
      // upstream 미설정 시 origin 사용
    }
    git("push", remote, branch);
    return `${commitResult}\n\n🚀 Push 완료 → ${remote}/${branch}`;
  } catch (e: any) {
    return `${commitResult}\n\n❌ Push 실패: ${e.message}`;
  }
}

function getRecentCommits(count: number = 10): string {
  const safeCount = Math.min(Math.max(1, Math.floor(Number(count) || 10)), 100);
  return gitSafe("log", "--oneline", `-${safeCount}`);
}

// --- MCP Server ---

const server = new Server(
  { name: "git-commit-toolkit", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "git_analyze_diff",
      description: "현재 git 변경사항(staged/unstaged/untracked)을 분석합니다.",
      inputSchema: { type: "object" as const, properties: {} },
    },
    {
      name: "git_suggest_type",
      description: "스테이징된 변경사항을 분석하여 적절한 conventional commit 타입을 추천합니다.",
      inputSchema: { type: "object" as const, properties: {} },
    },
    {
      name: "git_validate_message",
      description: "커밋 메시지가 Conventional Commits 형식에 맞는지 검증합니다.",
      inputSchema: {
        type: "object" as const,
        properties: { message: { type: "string", description: "검증할 커밋 메시지" } },
        required: ["message"],
      },
    },
    {
      name: "git_auto_commit",
      description: "스테이징된 변경사항을 Conventional Commits 형식으로 자동 커밋합니다.",
      inputSchema: {
        type: "object" as const,
        properties: {
          type: { type: "string", description: "커밋 타입 (feat, fix, refactor 등)", enum: [...VALID_TYPES] },
          subject: { type: "string", description: "커밋 설명 (한국어)" },
          scope: { type: "string", description: "스코프 (선택, 예: auth, api, ui)" },
          body: { type: "string", description: "상세 본문 (선택)" },
        },
        required: ["type", "subject"],
      },
    },
    {
      name: "git_commit_push",
      description: "스테이징된 변경사항을 커밋하고 원격에 push합니다.",
      inputSchema: {
        type: "object" as const,
        properties: {
          type: { type: "string", description: "커밋 타입", enum: [...VALID_TYPES] },
          subject: { type: "string", description: "커밋 설명 (한국어)" },
          scope: { type: "string", description: "스코프 (선택)" },
        },
        required: ["type", "subject"],
      },
    },
    {
      name: "git_recent_commits",
      description: "최근 커밋 히스토리를 조회합니다.",
      inputSchema: {
        type: "object" as const,
        properties: { count: { type: "number", description: "조회할 커밋 수 (기본: 10)" } },
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  let result: string;

  try {
    switch (name) {
      case "git_analyze_diff":
        result = analyzeDiff();
        break;
      case "git_suggest_type":
        result = suggestCommitType();
        break;
      case "git_validate_message":
        if (!args?.message || typeof args.message !== "string") {
          result = "message 파라미터가 필요합니다.";
          break;
        }
        result = validateMessage(args.message);
        break;
      case "git_auto_commit":
        if (!args?.type || !args?.subject) {
          result = "type과 subject 파라미터가 필요합니다.";
          break;
        }
        result = autoCommit(
          String(args.type), String(args.subject),
          args.scope ? String(args.scope) : undefined,
          args.body ? String(args.body) : undefined
        );
        break;
      case "git_commit_push":
        if (!args?.type || !args?.subject) {
          result = "type과 subject 파라미터가 필요합니다.";
          break;
        }
        result = commitAndPush(
          String(args.type), String(args.subject),
          args.scope ? String(args.scope) : undefined
        );
        break;
      case "git_recent_commits":
        result = getRecentCommits(Number(args?.count) || 10);
        break;
      default:
        result = `알 수 없는 도구: ${name}`;
    }
  } catch (e: any) {
    result = `오류: ${e.message}`;
  }

  return { content: [{ type: "text", text: result }] };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch(console.error);
