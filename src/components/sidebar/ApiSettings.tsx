import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, LogOut, Zap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { codexReasoningEfforts, providerModels } from '../../data/models';
import { logoutLounge, renderLoungeGoogleButton } from '../../api/lounge';
import { useLoungeAccount } from '../../hooks/useLoungeAccount';
import type { ProviderType } from '../../types';

const PROVIDERS: { type: ProviderType; label: string; icon: string }[] = [
  { type: 'lounge', label: '빌드 포인트', icon: 'B' },
  { type: 'codex', label: 'Codex 로컬', icon: '⌘' },
];

export default function ApiSettings() {
  const [collapsed, setCollapsed] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const lounge = useLoungeAccount();
  const {
    activeProvider,
    selectedModels,
    codexReasoningEffort,
    setActiveProvider,
    setSelectedModel,
    setCodexReasoningEffort,
  } = useAppStore();

  const isLocalCodex = activeProvider === 'codex';
  const currentProvider = PROVIDERS.find((provider) => provider.type === activeProvider);
  const toolCost = Number(lounge.tool?.cost || 0);

  useEffect(() => {
    if (collapsed || isLocalCodex || lounge.loading || lounge.authenticated || !googleButtonRef.current) return;
    if (!lounge.loginReady) return;
    void renderLoungeGoogleButton(googleButtonRef.current).catch(() => undefined);
  }, [collapsed, isLocalCodex, lounge.loading, lounge.authenticated, lounge.loginReady]);

  return (
    <div className="bg-card border border-border rounded-2xl p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between text-base font-bold text-text cursor-pointer"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Zap className="w-5 h-5 shrink-0 text-primary" />
          AI 실행 방식
          {collapsed && (
            <span className="truncate text-sm font-normal text-muted ml-2">
              {currentProvider?.icon} {currentProvider?.label}
              {isLocalCodex
                ? ` · ${selectedModels.codex} · ${codexReasoningEffort}`
                : lounge.authenticated
                  ? ` · ${Number(lounge.user?.balance || 0).toLocaleString('ko-KR')}빌드`
                  : ' · 로그인 필요'}
            </span>
          )}
        </span>
        {collapsed ? <ChevronDown className="w-5 h-5 shrink-0 text-muted" /> : <ChevronUp className="w-5 h-5 shrink-0 text-muted" />}
      </button>

      {!collapsed && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="AI 실행 방식">
            {PROVIDERS.map((provider) => (
              <button
                key={provider.type}
                type="button"
                onClick={() => setActiveProvider(provider.type)}
                className={`min-h-11 rounded-xl text-sm font-bold cursor-pointer transition-all ${
                  activeProvider === provider.type
                    ? 'bg-primary text-white shadow-[0_2px_8px_rgba(0,122,255,0.3)]'
                    : 'bg-surface text-muted hover:bg-surface/80'
                }`}
                role="radio"
                aria-checked={activeProvider === provider.type}
              >
                {provider.icon} {provider.label}
              </button>
            ))}
          </div>

          {isLocalCodex ? (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={selectedModels.codex}
                  onChange={(event) => setSelectedModel('codex', event.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-base shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] dark:bg-card"
                  aria-label="Codex 모델 선택"
                >
                  {providerModels.codex.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
                </select>
                <select
                  value={codexReasoningEffort}
                  onChange={(event) => setCodexReasoningEffort(event.target.value as typeof codexReasoningEffort)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-white text-base shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] dark:bg-card"
                  aria-label="추론 강도 선택"
                >
                  {codexReasoningEfforts.map((effort) => <option key={effort.id} value={effort.id}>추론 강도 {effort.name}</option>)}
                </select>
              </div>
              <div className="rounded-xl border border-success bg-green-50 px-4 py-3 text-sm text-text dark:bg-green-900/20">
                이 PC에서 <strong>npm run dev</strong>로 열었을 때만 로컬 Codex CLI를 사용합니다. 기본값은 GPT-5.6 · Max입니다.
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:bg-blue-950/20">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-text">Builders Lounge 계정</p>
                  <p className="mt-1 text-sm text-muted">
                    {lounge.loading
                      ? '계정 설정을 확인하는 중입니다.'
                      : lounge.authenticated
                        ? `${lounge.user?.name || '빌더'} · ${Number(lounge.user?.balance || 0).toLocaleString('ko-KR')}빌드 보유`
                        : 'Google 로그인 후 빌드 포인트로 생성합니다.'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-primary shadow-sm">
                  {lounge.tool?.enabled ? `1회 ${toolCost}빌드` : 'API 준비 중'}
                </span>
              </div>

              {!lounge.authenticated && lounge.loginReady && <div ref={googleButtonRef} className="min-h-11 flex justify-center" />}
              {!lounge.authenticated && !lounge.loading && !lounge.loginReady && (
                <p className="rounded-xl bg-orange-50 px-3 py-2.5 text-sm text-warning">관리자가 Google 로그인 설정을 마치면 사용할 수 있습니다.</p>
              )}
              {lounge.authenticated && (
                <button type="button" onClick={() => logoutLounge()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-white px-3 text-sm font-medium text-muted hover:text-text">
                  <LogOut className="h-4 w-4" /> 이 앱에서 로그아웃
                </button>
              )}
              {lounge.error && <p className="text-sm text-error" role="status">{lounge.error}</p>}
              <p className="text-xs leading-5 text-muted">API 키와 모델은 Builders Lounge 관리자만 서버에서 설정합니다. 키는 이 브라우저로 전달되지 않습니다.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
