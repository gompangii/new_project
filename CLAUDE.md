# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

단일 파일 정적 웹앱 — "오늘 뭐 먹지? 🍽️" 메뉴 룰렛. 빌드 단계나 프레임워크, 패키지 매니저가
없다. 앱 전체(HTML·CSS·JS)가 `index.html` 하나에 들어 있고, 브라우저로 직접 열면 실행된다.
`memo.txt`는 한글 작업 메모.

## 검사 명령 (lint / build / test)

영구 의존성 없이 `npx`로 on-demand 실행한다 (Node 필요).

```sh
# lint  — HTML 정합성
npx --yes htmlhint index.html

# build — 파싱+압축 검증, dist/ 에 산출물 생성
npx --yes html-minifier-terser@7 --collapse-whitespace --minify-css --minify-js -o dist/index.html index.html

# test  — 의존성 없는 구조 스모크 테스트
node .claude/hooks/smoke-test.js
```

`dist/` 와 `node_modules/` 는 `.gitignore` 처리됨.

## index.html 아키텍처 (핵심만)

전부 `<script>` 한 블록 안의 모듈 없는 바닐라 JS. 읽을 때 짚을 지점:

- **데이터 모델**: `menusByCategory` 가 `한식/중식/양식/분식` 을 정의하고, `전체` 는 그 넷을
  펼쳐서 런타임에 합성한다. 카테고리 추가는 이 객체만 수정하면 탭·룰렛에 자동 반영된다(탭 버튼은
  `index.html` 마크업의 `.category-tabs` 에 `data-cat` 으로 별도 추가 필요).
- **렌더링**: `drawWheel(angle)` 가 매 프레임 canvas 를 새로 그린다. 섹션 수에 따라 폰트 크기를
  바꾼다(`전체` 20개 vs 카테고리 5개).
- **각도 규약**: 포인터는 12시(▼) 고정. 당첨 계산 `getWinnerIndex` 는
  `(-angle - π/2)` 로 정규화한다 — 회전 각도와 화면 위쪽 포인터의 좌표계를 맞추는 핵심 변환이므로,
  `drawWheel`·`getWinnerIndex`·`spin` 의 틱 계산을 수정할 때 이 식을 함께 일관되게 유지할 것.
- **애니메이션**: `spin()` 은 `requestAnimationFrame` + ease-out(`1-(1-p)^4`) 으로 감속하고,
  종료 시 `getWinnerIndex` 로 결과를 모달에 띄운다. 진행 중에는 `setSpinning(true)` 로 버튼·탭을
  잠근다 — 상태 일관성이 여기에 의존한다.
- **사운드**: `playTick`/`playWin` 은 Web Audio 로 즉석 합성하며 `AudioContext` 를 지연 생성해
  재사용한다. 모든 오디오 호출은 `try/catch` 로 감싸 자동재생 정책 차단 시에도 앱이 멈추지 않게 한다.

## `.claude/` 확장 (이 저장소에 포함된 도구)

- **스킬** `.claude/skills/code-review/SKILL.md` — 7관점(정확성·보안·단순함·가독성·에러처리·
  성능·테스트) 리뷰 방법론. 🔴/🟡/🟢 분류 + TOP3 + 강점 형식으로 보고한다.
- **서브에이전트** `.claude/agents/code-reviewer.md` — 위 스킬을 `Skill` 도구로 호출해 리뷰하는
  전용 에이전트.
- **pre-commit 훅** `.claude/settings.json` 의 PreToolUse(`Bash|PowerShell`) →
  `.claude/hooks/pre-commit-check.js`. 도구 호출 명령이 `git commit` 일 때만 위 lint→build→test 를
  순서대로 돌리고, 실패하면 `exit 2` 로 커밋을 차단한다. `git commit` 이 아닌 명령은 검사 없이 통과.
  실제 검사 로직을 바꾸려면 `pre-commit-check.js` 의 `steps` 배열을 수정한다.

> `.claude/` 설정(훅·스킬·에이전트)은 세션 로드 시점에 활성화된다. 중간에 추가/수정하면
> Claude Code 를 재시작해야 적용된다.
