import type { CodexReasoningEffort, Model, ProviderType } from '../types';

export const providerModels: Record<ProviderType, Model[]> = {
  lounge: [
    { id: 'server', name: '관리자 설정 모델' },
  ],
  codex: [
    { id: 'gpt-5.6', name: 'Codex GPT-5.6' },
    { id: 'gpt-5.5', name: 'Codex GPT-5.5' },
    { id: 'gpt-5.4', name: 'Codex GPT-5.4' },
    { id: 'gpt-5.4-mini', name: 'Codex GPT-5.4 Mini' },
    { id: 'gpt-5.3-codex-spark', name: 'Codex GPT-5.3 Spark' },
  ],
};

export const defaultModels: Record<ProviderType, string> = {
  lounge: 'server',
  codex: 'gpt-5.6',
};

export const codexReasoningEfforts: { id: CodexReasoningEffort; name: string }[] = [
  { id: 'low', name: 'Low' },
  { id: 'medium', name: 'Medium' },
  { id: 'high', name: 'High' },
  { id: 'xhigh', name: 'XHigh' },
  { id: 'max', name: 'Max' },
];

export const defaultCodexReasoningEffort: CodexReasoningEffort = 'max';
