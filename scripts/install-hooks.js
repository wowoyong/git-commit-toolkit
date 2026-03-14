#!/usr/bin/env node
/**
 * Git Commit Toolkit — 전역 hooks 설치
 *
 * 사용법:
 *   node scripts/install-hooks.js              # 현재 프로젝트에 설치
 *   node scripts/install-hooks.js --global     # 전역 설치 (모든 프로젝트)
 *   node scripts/install-hooks.js /path/to/repo # 특정 프로젝트에 설치
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HOOKS_DIR = path.join(__dirname, '..', 'hooks');
const HOOK_FILES = ['commit-msg', 'pre-commit'];

function installToRepo(repoPath) {
  const hooksTarget = path.join(repoPath, '.git', 'hooks');

  if (!fs.existsSync(path.join(repoPath, '.git'))) {
    console.error(`  Not a git repo: ${repoPath}`);
    return false;
  }

  if (!fs.existsSync(hooksTarget)) {
    fs.mkdirSync(hooksTarget, { recursive: true });
  }

  let installed = 0;
  for (const hook of HOOK_FILES) {
    const src = path.join(HOOKS_DIR, hook);
    const dst = path.join(hooksTarget, hook);

    if (fs.existsSync(dst)) {
      const existing = fs.readFileSync(dst, 'utf8');
      if (!existing.includes('Conventional Commits')) {
        fs.copyFileSync(dst, dst + '.backup');
        console.log(`  Backup: ${hook} -> ${dst}.backup`);
      }
    }

    fs.copyFileSync(src, dst);
    fs.chmodSync(dst, 0o755);
    installed++;
    console.log(`  Installed: ${hook}`);
  }

  console.log(`  ${repoPath} - ${installed} hooks installed\n`);
  return true;
}

function installGlobal() {
  const globalHooksDir = path.join(process.env.HOME, '.git-hooks');

  if (!fs.existsSync(globalHooksDir)) {
    fs.mkdirSync(globalHooksDir, { recursive: true });
  }

  for (const hook of HOOK_FILES) {
    const src = path.join(HOOKS_DIR, hook);
    const dst = path.join(globalHooksDir, hook);

    // 기존 훅 백업
    if (fs.existsSync(dst)) {
      const existing = fs.readFileSync(dst, 'utf8');
      if (!existing.includes('Conventional Commits')) {
        fs.copyFileSync(dst, dst + '.backup');
        console.log(`  Backup: ${hook} -> ${dst}.backup`);
      }
    }

    fs.copyFileSync(src, dst);
    fs.chmodSync(dst, 0o755);
    console.log(`  Installed: ${hook} -> ${dst}`);
  }

  // 기존 core.hooksPath 확인
  try {
    const currentPath = execFileSync('git', ['config', '--global', '--get', 'core.hooksPath'], { encoding: 'utf-8' }).trim();
    if (currentPath && currentPath !== globalHooksDir) {
      console.log(`  기존 hooksPath 발견: ${currentPath} (덮어쓰기)`);
    }
  } catch {
    // 미설정 상태 — 정상
  }

  execFileSync('git', ['config', '--global', 'core.hooksPath', globalHooksDir]);
  console.log(`\n  Global hooks set: core.hooksPath = ${globalHooksDir}`);
  console.log(`  Applied to all git repos.\n`);
}

function unsetGlobal() {
  try {
    execFileSync('git', ['config', '--global', '--unset', 'core.hooksPath']);
    console.log('  Global hooksPath unset.\n');
  } catch {
    console.log('  No global hooksPath was set.\n');
  }
}

// Main
const args = process.argv.slice(2);

console.log('\n  Git Commit Toolkit - Hook Install\n');

if (args.includes('--global')) {
  installGlobal();
} else if (args.includes('--unset-global')) {
  unsetGlobal();
} else if (args.length > 0 && !args[0].startsWith('-')) {
  installToRepo(path.resolve(args[0]));
} else {
  let dir = process.cwd();
  while (dir !== path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, '.git'))) {
      installToRepo(dir);
      process.exit(0);
    }
    dir = path.dirname(dir);
  }
  console.error('  No git repo found.');
  process.exit(1);
}
