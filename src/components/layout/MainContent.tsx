import { lazy, Suspense } from 'react';
import ApiSettings from '../sidebar/ApiSettings';
import StyleSelector from '../sidebar/StyleSelector';
import PanelSelector from '../sidebar/PanelSelector';
import ThemeSelector from '../sidebar/ThemeSelector';
import LanguageSelector from '../sidebar/LanguageSelector';
import ModeSelector from '../sidebar/ModeSelector';
import SerialModeSelector from '../sidebar/SerialModeSelector';
import GenerateButtons from '../sidebar/GenerateButtons';
import AdvancedOptions from '../sidebar/AdvancedOptions';
import ProgressStepper from '../common/ProgressStepper';
import SettingsSummaryBar from '../common/SettingsSummaryBar';
import EmptyState from '../chat/EmptyState';
import LoadingSpinner from '../common/LoadingSpinner';
import MobileStickyButton from '../common/MobileStickyButton';
import { useAppStore } from '../../store/useAppStore';

const StorySelector = lazy(() => import('../sidebar/StorySelector'));
const PromptCards = lazy(() => import('../sidebar/PromptCards'));

export default function MainContent() {
  const isGeneratingStories = useAppStore((s) => s.isGeneratingStories);
  const generatedStories = useAppStore((s) => s.generatedStories);
  const generatedPrompts = useAppStore((s) => s.generatedPrompts);
  const editorMode = useAppStore((s) => s.editorMode);
  const hasRightContent = isGeneratingStories || generatedStories.length > 0 || generatedPrompts.length > 0;
  const isSimple = editorMode !== 'advanced';

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 py-3 overflow-x-hidden">
      {!isSimple && <div className="mb-3"><ProgressStepper /></div>}
      {!isSimple && <SettingsSummaryBar />}
      {isSimple && <p className="mb-4 text-sm text-muted">만화 스타일과 공감 주제만 고르면 웹툰이 바로 만들어집니다. 컷 수, 언어, 프롬프트는 상세 설정에서 바꿀 수 있습니다.</p>}

      <div className="flex gap-4 max-lg:flex-col">
        {/* Left: Settings */}
        <aside className="w-full max-w-[420px] min-w-0 max-lg:max-w-none space-y-3 shrink-0">
          {!isSimple && <section id="section-api"><ApiSettings /></section>}

          {!isSimple && <section id="section-serial"><SerialModeSelector /></section>}

          <section id="section-style">
            <StyleSelector />
          </section>

          <section id="section-theme">
            <ThemeSelector />
          </section>

          {!isSimple && <section id="section-language"><LanguageSelector /></section>}

          {!isSimple && <section id="section-panels"><PanelSelector /></section>}

          {!isSimple && <section id="section-mode"><ModeSelector /></section>}

          <section id="section-generate">
            <GenerateButtons />
          </section>

          {!isSimple && <section><AdvancedOptions /></section>}
        </aside>

        {/* Right: Stories + Prompts */}
        <main className="flex-1 min-w-0 space-y-4">
          {hasRightContent ? (
            <Suspense fallback={<LoadingSpinner />}>
              <section id="section-stories">
                <StorySelector />
              </section>

              {!isSimple && <section id="section-prompts"><PromptCards /></section>}
            </Suspense>
          ) : (
            <EmptyState />
          )}
        </main>
      </div>

      <MobileStickyButton />
    </div>
  );
}
