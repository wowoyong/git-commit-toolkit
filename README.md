# Git Commit Toolkit

블로그 자동화 파이프라인을 위한 **전역 Git 커밋 메시지 규격화 도구**입니다.

여러 프로젝트의 커밋 메시지를 [Conventional Commits](https://www.conventionalcommits.org/) 형식으로 통일하여, 자동 블로그 포스트 생성 시 커밋 히스토리를 일관되게 파싱할 수 있도록 합니다.

## 구성

| 계층 | 구성요소 | 설명 |
|------|---------|------|
| Git Hook | `commit-msg` | 커밋 시 Conventional Commits 형식 자동 검증 |
| Git Hook | `pre-commit` | 민감 파일(.env, credentials) 커밋 차단 |
| MCP 플러그인 | `git-commit-toolkit` | Claude Code에서 커밋 분석/생성/push 자동화 |
| Claude 커맨드 | `/auto-commit` | 변경사항 분석 후 자동 커밋 |
| Claude 커맨드 | `/commit-push` | 자동 커밋 + push |

## MCP 플러그인 도구

Claude Code에서 사용 가능한 도구:

| 도구 | 설명 |
|------|------|
| `git_analyze_diff` | 현재 변경사항(staged/unstaged/untracked) 분석 |
| `git_suggest_type` | 변경 파일을 분석하여 적절한 커밋 타입 추천 |
| `git_validate_message` | 커밋 메시지 Conventional Commits 형식 검증 |
| `git_auto_commit` | 스테이징된 변경사항을 자동 커밋 |
| `git_commit_push` | 자동 커밋 + 원격 push |
| `git_recent_commits` | 최근 커밋 히스토리 조회 |

## 설치

### 1. Git Hooks 전역 설치

```bash
git clone https://github.com/wowoyong/git-commit-toolkit.git
cd git-commit-toolkit
npm install && npm run build
node scripts/install-hooks.js --global
```

설치 후 모든 git 프로젝트에서 자동으로 커밋 메시지가 검증됩니다.

### 2. Claude Code MCP 플러그인 등록

```bash
claude mcp add --transport stdio git-commit-toolkit \
  --scope user \
  -- node /path/to/git-commit-toolkit/dist/server.js
```

등록 후 Claude Code에서 커밋 자동화 도구를 사용할 수 있습니다.

### 3. Claude Code 커맨드 설치 (선택)

`~/.claude/commands/` 디렉토리에 커맨드 파일을 복사합니다:

```bash
cp commands/*.md ~/.claude/commands/
```

## 커밋 메시지 형식

```
feat: 사용자 인증 기능 추가          ✅
fix(auth): 로그인 토큰 만료 처리      ✅
refactor: API URL 설정 통합          ✅
updated something                    ❌
```

**허용 타입:**

| 타입 | 설명 |
|------|------|
| `feat` | 새 기능 |
| `fix` | 버그 수정 |
| `refactor` | 리팩토링 |
| `ci` | CI/CD 변경 |
| `docs` | 문서 변경 |
| `test` | 테스트 추가/수정 |
| `chore` | 빌드/설정 변경 |
| `style` | 코드 스타일 변경 |
| `perf` | 성능 개선 |
| `build` | 빌드 시스템 변경 |
| `revert` | 되돌리기 |

## 블로그 자동화 연동

이 도구는 [personal-tech-blog](https://github.com/wowoyong/personal-tech-blog)의 자동 포스트 생성 파이프라인과 함께 사용됩니다.

```
커밋 (Conventional Commits)
  ↓
GitHub Actions / 수동 실행
  ↓
generate-project-post.ts (커밋 파싱)
  ↓
블로그 포스트 자동 생성
```

커밋 메시지가 규격화되어 있으므로:
- `feat:` → 새 기능 섹션으로 분류
- `fix:` → 버그 수정 섹션으로 분류
- `refactor:` → 개선사항 섹션으로 분류

## 파일 구조

```
git-commit-toolkit/
├── src/
│   └── server.ts          # MCP 서버 (TypeScript)
├── dist/
│   └── server.js          # MCP 서버 (빌드)
├── hooks/
│   ├── commit-msg         # Conventional Commits 검증 hook
│   └── pre-commit         # 민감 파일 차단 hook
├── scripts/
│   └── install-hooks.js   # 전역/프로젝트별 설치 스크립트
├── tsconfig.json
└── package.json
```

## 라이선스

MIT
