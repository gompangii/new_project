#!/usr/bin/env node
/**
 * Claude Code PreToolUse 훅 — "pre-commit" 게이트.
 *
 * Bash/PowerShell 도구 호출을 가로채서, 명령이 `git commit` 일 때만
 * lint(htmlhint) → build(html-minifier-terser) → test(smoke-test.js) 를 실행한다.
 * 하나라도 실패하면 exit 2 로 도구 호출(=커밋)을 차단하고 사유를 stderr 로 알린다.
 * `git commit` 이 아닌 일반 명령은 검사 없이 즉시 통과(exit 0).
 */
'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function getCommand(raw) {
  try {
    const data = JSON.parse(raw);
    return (data && data.tool_input && data.tool_input.command) || '';
  } catch {
    return '';
  }
}

function isGitCommit(cmd) {
  // `git commit ...` (옵션/경로 앞 공백 허용). `git commit-tree` 등은 제외.
  return /\bgit\s+commit\b(?!-)/.test(cmd);
}

/** 검사 1건 실행. 실패 시 {name, output} 반환, 성공 시 null. */
function runStep(name, command) {
  try {
    const out = execSync(command, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      shell: true,
    });
    process.stderr.write(`  [${name}] ✅ 통과\n`);
    return null;
  } catch (err) {
    const output = [err.stdout, err.stderr].filter(Boolean).join('\n').trim();
    return { name, output: output || String(err.message || err) };
  }
}

function main() {
  const command = getCommand(readStdin());

  // git commit 이 아니면 즉시 통과 — 일반 명령에 지연을 주지 않는다.
  if (!isGitCommit(command)) {
    process.exit(0);
  }

  process.stderr.write('🔍 pre-commit 검사 실행 (lint → build → test)\n');

  // build 산출물 디렉터리 보장
  const distDir = path.join(root, 'dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

  const steps = [
    ['lint', 'npx --yes htmlhint index.html'],
    [
      'build',
      'npx --yes html-minifier-terser@7 --collapse-whitespace --minify-css --minify-js -o dist/index.html index.html',
    ],
    ['test', 'node .claude/hooks/smoke-test.js'],
  ];

  const failures = [];
  for (const [name, cmd] of steps) {
    const failure = runStep(name, cmd);
    if (failure) {
      failures.push(failure);
      break; // 먼저 실패한 단계에서 중단
    }
  }

  if (failures.length > 0) {
    const f = failures[0];
    process.stderr.write(
      `\n❌ pre-commit 차단: '${f.name}' 단계 실패. 아래를 수정한 뒤 다시 커밋하세요.\n\n`
    );
    process.stderr.write(f.output + '\n');
    process.exit(2); // PreToolUse: exit 2 = 도구 호출 차단
  }

  process.stderr.write('\n✅ pre-commit 검사 통과 — 커밋을 진행합니다.\n');
  process.exit(0);
}

main();
