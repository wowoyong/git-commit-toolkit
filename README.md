# Git Commit Toolkit

블로그 자동화 파이프라인을 위한 **전역 Git 커밋 메시지 규격화 도구**입니다.

여러 프로젝트의 커밋 메시지를 [Conventional Commits](https://www.conventionalcommits.org/) 형식으로 통일하여, 자동 블로그 포스트 생성 시 커밋 히스토리를 일관되게 파싱할 수 있도록 합니다.

## 주요 기능

### 1. commit-msg Hook — 커밋 메시지 검증

커밋 시 메시지가 Conventional Commits 형식인지 자동 검증합니다.

```
feat: 사용자 인증 기능 추가          ✅ 통과
fix(auth): 로그인 토큰 만료 처리      ✅ 통과
refactor: API URL 설정 통합          ✅ 통과
updated something                    ❌ 차단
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

추가 검증:
- 제목 100자 제한
- Merge 커밋 자동 통과
- 스코프 지원: `feat(auth): 설명`

### 2. pre-commit Hook — 민감 파일 차단

커밋 전 자동으로 검증합니다.

- `.env`, `credentials.json`, `*.pem`, `*.key` 등 민감 파일 커밋 차단
- 10MB 이상 대용량 파일 경고

### 3. Claude Code 연동

전역 슬래시 커맨드로 자동 커밋을 지원합니다.

- `/auto-commit` — 변경사항 분석 → Conventional Commits 형식으로 자동 커밋
- `/commit-push` — 자동 커밋 + push 전 확인

## 설치

### 전역 설치 (권장)

모든 Git 프로젝트에 자동 적용됩니다.

```bash
git clone https://github.com/wowoyong/git-commit-toolkit.git
cd git-commit-toolkit
node scripts/install-hooks.js --global
```

설치 후 확인:

```bash
git config --global core.hooksPath
# 출력: /Users/사용자명/.git-hooks
```

### 프로젝트별 설치

특정 프로젝트에만 적용합니다.

```bash
node scripts/install-hooks.js /path/to/your-project
```

### 전역 설정 해제

```bash
git config --global --unset core.hooksPath
```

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
├── hooks/
│   ├── commit-msg      # Conventional Commits 검증
│   └── pre-commit      # 민감 파일 차단
├── scripts/
│   └── install-hooks.js # 설치/제거 스크립트
└── package.json
```

## 라이선스

MIT
