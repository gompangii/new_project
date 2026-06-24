#!/usr/bin/env node
/**
 * 의존성 없는 스모크 테스트 (= test 단계).
 * index.html 이 핵심 구조를 유지하는지 검사한다. 프레임워크/jsdom 불필요.
 * 실패 항목이 있으면 목록을 출력하고 exit 1.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const htmlPath = path.join(root, 'index.html');

if (!fs.existsSync(htmlPath)) {
  console.error('[test] index.html 을 찾을 수 없습니다:', htmlPath);
  process.exit(1);
}

const html = fs.readFileSync(htmlPath, 'utf8');

// [설명, 통과조건] 형태의 검사 목록
const checks = [
  ['필수 요소 #wheel (룰렛 캔버스)', /id=["']wheel["']/],
  ['필수 요소 #spinBtn (돌리기 버튼)', /id=["']spinBtn["']/],
  ['필수 요소 #modal (결과 모달)', /id=["']modal["']/],
  ['필수 요소 #result-text (결과 텍스트)', /id=["']result-text["']/],
  ['카테고리 탭 (.tab) 존재', /class=["'][^"']*\btab\b[^"']*["']/],
  ['메뉴 데이터 menusByCategory 정의', /menusByCategory\s*=/],
  ['스크립트 블록 존재', /<script>[\s\S]*<\/script>/],
  ['spin 핸들러 정의', /function\s+spin\s*\(/],
];

const failures = [];
for (const [name, re] of checks) {
  if (!re.test(html)) failures.push(name);
}

if (failures.length > 0) {
  console.error('[test] 스모크 테스트 실패 — 누락/손상된 항목:');
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}

console.log('[test] 스모크 테스트 통과 (' + checks.length + '개 항목)');
process.exit(0);
