# 공감툰 프롬프트 제작기

공감 웹툰의 스토리와 이미지 프롬프트를 만드는 React 앱입니다.

## 실행 방식

- 공개 GitHub Pages: Google 로그인 후 Builders Lounge 빌드 포인트를 사용합니다.
- Builders Lounge 안의 iframe: 부모 화면과 로그인·빌드 잔액을 공유합니다.
- 로컬 개발: `npm run dev`에서 Codex CLI를 선택할 수 있습니다. 기본값은 `gpt-5.6`, 추론 강도 `max`이며 화면에서 조정할 수 있습니다.

사용자는 API 키를 입력하지 않습니다. API 공급자·주소·모델·키·1회 빌드 가격은 Builders Lounge 관리자 화면에서 설정합니다.

## 개발

```bash
npm ci
npm run dev
npm run build
npm run lint
```

GitHub Pages에서는 로컬 Codex CLI를 직접 실행할 수 없으므로 빌드 포인트 모드만 사용합니다.
