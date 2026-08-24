import { useEffect, useRef, useCallback } from 'react';
import { Sparkles, Loader2, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { buildStoryPrompt, parseStoryResponse } from '../../prompt/storyGenerator';
import { generateTextWithProvider, abortCurrentRequest } from '../../api/factory';
import { buildPrompt } from '../../prompt/builder';
import { getLayoutForPanels, STORY_GENERATION_COUNT } from '../../data/panelLayouts';
import { showToast } from '../common/toastBus';
import { scrollToSection } from '../../hooks/useAutoScroll';

const MAX_RETRY = 2;
const BACKOFF_BASE_MS = 1000;

export default function GenerateButtons() {
  const selectedStyle = useAppStore((s) => s.selectedStyle);
  const customStyleInput = useAppStore((s) => s.customStyleInput);
  const originalStylePrompt = useAppStore((s) => s.originalStylePrompt);
  const selectedPanels = useAppStore((s) => s.selectedPanels);
  const customPanelCount = useAppStore((s) => s.customPanelCount);
  const selectedTheme = useAppStore((s) => s.selectedTheme);
  const selectedThemes = useAppStore((s) => s.selectedThemes);
  const customThemeInput = useAppStore((s) => s.customThemeInput);
  const editedDialogs = useAppStore((s) => s.editedDialogs);
  const editedOutfits = useAppStore((s) => s.editedOutfits);
  const isGeneratingStories = useAppStore((s) => s.isGeneratingStories);
  const regenerateRequested = useAppStore((s) => s.regenerateRequested);
  const activeProvider = useAppStore((s) => s.activeProvider);
  const editorMode = useAppStore((s) => s.editorMode);
  const apiKeys = useAppStore((s) => s.apiKeys);
  const selectedModels = useAppStore((s) => s.selectedModels);
  const codexReasoningEffort = useAppStore((s) => s.codexReasoningEffort);
  const setGeneratedStories = useAppStore((s) => s.setGeneratedStories);
  const setGeneratedPrompts = useAppStore((s) => s.setGeneratedPrompts);
  const generatedStories = useAppStore((s) => s.generatedStories);
  const setSelectedStory = useAppStore((s) => s.setSelectedStory);
  const setGeneratingStories = useAppStore((s) => s.setGeneratingStories);
  const setGenerationPhase = useAppStore((s) => s.setGenerationPhase);
  const generationPhase = useAppStore((s) => s.generationPhase);
  const clearRegenerateRequest = useAppStore((s) => s.clearRegenerateRequest);
  const dialogLanguage = useAppStore((s) => s.dialogLanguage);
  const customLanguageInput = useAppStore((s) => s.customLanguageInput);
  const contentMode = useAppStore((s) => s.contentMode);
  const isReadyToGenerate = useAppStore((s) => s.isReadyToGenerate);
  const selectedKickType = useAppStore((s) => s.selectedKickType);
  const selectedNarrationStyle = useAppStore((s) => s.selectedNarrationStyle);
  const protagonistName = useAppStore((s) => s.protagonistName);
  const referenceText = useAppStore((s) => s.referenceText);
  const serialMode = useAppStore((s) => s.serialMode);
  const serialEpisodeCount = useAppStore((s) => s.serialEpisodeCount);
  const previousEpisodeSummary = useAppStore((s) => s.previousEpisodeSummary);
  const signature = useAppStore((s) => s.signature);

  const ready = isReadyToGenerate();
  const effectivePanels = customPanelCount ?? selectedPanels;
  const isGeneratingRef = useRef(false);

  const buildAllPrompts = useCallback((stories: import('../../types').GeneratedStory[]) => {
    const style = (() => {
      if (selectedStyle?.name === '오리지널 캐릭터') {
        const detail = originalStylePrompt.trim();
        return {
          ...selectedStyle,
          en: detail ? `Original Character · ${detail}` : selectedStyle.en,
        };
      }
      if (selectedStyle) return selectedStyle;
      return {
        name: customStyleInput,
        en: customStyleInput,
        emoji: '',
        chars: ['주인공'],
      };
    })();
    const layout = getLayoutForPanels(effectivePanels);
    const defaultThemeName = selectedThemes.length > 0
      ? selectedThemes.map((t) => t.name).join(', ')
      : (selectedTheme?.name ?? customThemeInput);

    return stories.map((story, idx) => {
      const mergedStory = {
        ...story,
        dialog: editedDialogs[idx] ?? story.dialog,
      };
      const outfits = editedOutfits[idx] ?? [];

      return buildPrompt({
        style,
        character: story.character,
        theme: { name: story.theme?.trim() || defaultThemeName },
        story: mergedStory,
        outfits,
        panels: effectivePanels,
        cols: layout.cols,
        rows: layout.rows,
        dialogLanguage,
        contentMode,
        signature,
      });
    });
  }, [selectedStyle, customStyleInput, originalStylePrompt, selectedTheme, selectedThemes, customThemeInput, editedDialogs, editedOutfits, effectivePanels, dialogLanguage, contentMode, signature]);

  const handleGenerate = useCallback(async () => {
    if (!ready || isGeneratingRef.current) return;
    isGeneratingRef.current = true;

    setGeneratingStories(true);
    setGenerationPhase('스토리 구상 중...');
    setSelectedStory(null);
    scrollToSection('section-stories');

    try {
      const prompt = buildStoryPrompt({
        characterPlan: (() => {
          const targetCount = serialMode ? Math.max(2, Math.min(20, serialEpisodeCount)) : STORY_GENERATION_COUNT;
          const pool = selectedStyle?.chars?.length
            ? Array.from(new Set(selectedStyle.chars.map((c) => c.trim()).filter(Boolean)))
            : [];
          if (pool.length === 0) return [];
          return Array.from({ length: targetCount }, (_, i) => pool[i % pool.length]);
        })(),
        style: selectedStyle,
        customStyleInput,
        originalStylePrompt,
        themes: selectedThemes,
        theme: selectedTheme,
        customThemeInput,
        panelCount: effectivePanels,
        dialogLanguage,
        customLanguageInput,
        contentMode,
        selectedKickType,
        selectedNarrationStyle,
        protagonistName,
        referenceText,
        serialMode,
        serialEpisodeCount,
        previousEpisodeSummary,
      });
      const expectedStoryCount = serialMode ? Math.max(2, Math.min(20, serialEpisodeCount)) : undefined;
      const characterPlan = (() => {
        const targetCount = serialMode ? Math.max(2, Math.min(20, serialEpisodeCount)) : STORY_GENERATION_COUNT;
        const pool = selectedStyle?.chars?.length
          ? Array.from(new Set(selectedStyle.chars.map((c) => c.trim()).filter(Boolean)))
          : [];
        if (pool.length === 0) return [];
        return Array.from({ length: targetCount }, (_, i) => pool[i % pool.length]);
      })();

      let lastError: Error | null = null;

      for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
        try {
          setGenerationPhase(attempt > 0 ? `재시도 중... (${attempt}/${MAX_RETRY})` : 'AI 응답 대기 중...');

          const response = await generateTextWithProvider(
            activeProvider,
            prompt,
            apiKeys[activeProvider],
            selectedModels[activeProvider],
            codexReasoningEffort,
          );

          setGenerationPhase('스토리 파싱 중...');
          const stories = parseStoryResponse(response, effectivePanels, expectedStoryCount, characterPlan);

          if (stories.length === 0) {
            throw new Error('스토리를 파싱하지 못했습니다.');
          }

          setGeneratedStories(stories);
          if (editorMode !== 'advanced') {
            setSelectedStory(stories[0] ?? null);
          }

          setGenerationPhase('프롬프트 생성 중...');
          const prompts = buildAllPrompts(stories);
          setGeneratedPrompts(prompts);

          showToast(
            serialMode
              ? `${stories.length}화 연재 스토리와 프롬프트가 생성되었어요!`
              : `${stories.length}개 스토리와 프롬프트가 생성되었어요!`,
            'success',
          );
          return;
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
          if (lastError.name === 'AbortError') throw lastError;
          if (
            lastError.message.includes('API')
            || lastError.message.includes('Codex')
            || lastError.message.includes('Google 로그인')
            || lastError.message.includes('빌드')
            || lastError.message.includes('관리자')
            || lastError.message.includes('401')
            || lastError.message.includes('403')
          ) {
            throw lastError;
          }
          if (attempt < MAX_RETRY) {
            const delay = BACKOFF_BASE_MS * Math.pow(2, attempt);
            showToast(`재시도 중... (${attempt + 1}/${MAX_RETRY}, ${delay / 1000}초 후)`, 'info');
            await new Promise((r) => setTimeout(r, delay));
          }
        }
      }

      throw lastError ?? new Error('스토리 생성 중 오류가 발생했습니다');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        showToast('생성이 취소되었어요', 'info');
        return;
      }
      const message = err instanceof Error ? err.message : '스토리 생성 중 오류가 발생했습니다';
      showToast(message, 'error');
    } finally {
      setGeneratingStories(false);
      setGenerationPhase('');
      isGeneratingRef.current = false;
    }
  }, [ready, selectedStyle, customStyleInput, originalStylePrompt, selectedTheme, selectedThemes, customThemeInput, effectivePanels, dialogLanguage, customLanguageInput, contentMode, editorMode, activeProvider, apiKeys, selectedModels, codexReasoningEffort, setGeneratedStories, setGeneratedPrompts, setSelectedStory, setGeneratingStories, setGenerationPhase, buildAllPrompts, selectedKickType, selectedNarrationStyle, protagonistName, referenceText, serialMode, serialEpisodeCount, previousEpisodeSummary]);

  const handleCancel = useCallback(() => {
    abortCurrentRequest();
    setGeneratingStories(false);
    setGenerationPhase('');
    isGeneratingRef.current = false;
  }, [setGeneratingStories, setGenerationPhase]);

  useEffect(() => {
    if (regenerateRequested && !isGeneratingStories) {
      clearRegenerateRequest();
      handleGenerate();
    }
  }, [regenerateRequested, isGeneratingStories, clearRegenerateRequest, handleGenerate]);

  useEffect(() => {
    if (generatedStories.length === 0) return;
    const prompts = buildAllPrompts(generatedStories);
    setGeneratedPrompts(prompts);
  }, [generatedStories, editedDialogs, editedOutfits, buildAllPrompts, setGeneratedPrompts]);

  useEffect(() => {
    return () => abortCurrentRequest();
  }, []);

  return (
    <div className="space-y-2">
      <button
        id="btn-generate-stories"
        type="button"
        onClick={handleGenerate}
        disabled={!ready || isGeneratingStories}
        className={`
          w-full py-3.5 rounded-2xl font-bold text-lg flex items-center justify-center gap-2 transition-all
          ${
            !ready || isGeneratingStories
              ? 'bg-primary/50 cursor-not-allowed text-white'
              : 'bg-primary hover:bg-primary-dark cursor-pointer text-white shadow-[0_4px_14px_rgba(0,122,255,0.4)] hover:shadow-[0_6px_20px_rgba(0,122,255,0.5)] hover:-translate-y-0.5'
          }
        `}
      >
        {isGeneratingStories ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {editorMode === 'simple' ? '웹툰 생성 중...' : '스토리 생성 중...'}
          </>
        ) : (
          <>
            {editorMode === 'simple' && <span className="bg-white/20 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold">3</span>}
            <Sparkles className="w-5 h-5" />
            {editorMode === 'simple' ? '웹툰 이미지 생성' : '스토리 생성'}
          </>
        )}
      </button>

      {isGeneratingStories && (
        <>
          {generationPhase && (
            <p className="text-xs text-center text-muted animate-pulse">{generationPhase}</p>
          )}
          <button
            type="button"
            onClick={handleCancel}
            className="w-full py-2 rounded-xl text-sm text-error border border-error/30 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-error/5 transition-colors"
          >
            <X className="w-4 h-4" />
            취소
          </button>
        </>
      )}
    </div>
  );
}
