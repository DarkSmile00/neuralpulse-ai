import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { FeatureBento } from './components/FeatureBento';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { TrialModal } from './components/TrialModal';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { BillingCycle, PlanId } from './utils/pricing';

gsap.registerPlugin(ScrollTrigger);

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem('neuralpulse-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Fallback to dark obsidian default
  }
  return 'dark';
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => getInitialTheme());
  const [anomalyTriggerCount, setAnomalyTriggerCount] = useState(0);

  // Trial modal state
  const [trialOpen, setTrialOpen] = useState(false);
  const [trialPlan, setTrialPlan] = useState<PlanId>('growth');
  const [trialCycle, setTrialCycle] = useState<BillingCycle>('monthly');

  // AI Assistant drawer state
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement | null>(null);

  // Sync Tailwind v4 dark class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('neuralpulse-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Monotonic GSAP + ScrollTrigger reveals (elements stay visible once revealed, never vanish)
  useEffect(() => {
    const container = pageRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      // Reveal section headers smoothly & monotonically
      const sections = gsap.utils.toArray<HTMLElement>('.reveal-section');
      sections.forEach((section) => {
        gsap.fromTo(
          section,
          { opacity: 0.01, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 90%',
              once: true,
            },
          }
        );
      });

      // Staggered Bento card entrances (monotonic once: true)
      const bentoCards = gsap.utils.toArray<HTMLElement>('.bento-card');
      if (bentoCards.length > 0) {
        gsap.fromTo(
          bentoCards,
          { opacity: 0.01, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '#features',
              start: 'top 84%',
              once: true,
            },
          }
        );
      }

      // Staggered Pricing card entrances (monotonic once: true)
      const pricingCards = gsap.utils.toArray<HTMLElement>('.pricing-card');
      if (pricingCards.length > 0) {
        gsap.fromTo(
          pricingCards,
          { opacity: 0.01, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.58,
            stagger: 0.1,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '#pricing',
              start: 'top 85%',
              once: true,
            },
          }
        );
      }
    }, container);

    ScrollTrigger.refresh();

    return () => {
      ctx.revert();
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSimulateAnomaly = useCallback(() => {
    setAnomalyTriggerCount((c) => c + 1);
  }, []);

  const handleOpenTrial = useCallback(
    (plan: PlanId = 'growth', cycle: BillingCycle = 'monthly') => {
      setTrialPlan(plan);
      setTrialCycle(cycle);
      setTrialOpen(true);
    },
    []
  );

  const handleOpenAssistant = useCallback((initialPrompt?: string) => {
    if (initialPrompt) {
      setPendingPrompt(initialPrompt);
    }
    setAssistantOpen(true);
  }, []);

  const handleConsumePendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  return (
    <div
      ref={pageRef}
      className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#06080f] dark:text-slate-100 transition-colors duration-200"
    >
      <Navbar
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenTrial={() => handleOpenTrial('growth', 'monthly')}
      />

      <main>
        <HeroSection
          theme={theme}
          anomalyTriggerCount={anomalyTriggerCount}
          onSimulateAnomaly={handleSimulateAnomaly}
          onOpenAssistant={handleOpenAssistant}
        />

        <FeatureBento />

        <PricingSection
          onSelectPlan={(planId, cycle) => handleOpenTrial(planId, cycle)}
          onAskPricingAi={() => handleOpenAssistant('Compare Starter vs Growth')}
        />

        <FaqSection />
      </main>

      <Footer
        onOpenTrial={() => handleOpenTrial('growth', 'monthly')}
        onOpenAssistant={() => handleOpenAssistant()}
      />

      <TrialModal
        isOpen={trialOpen}
        initialPlan={trialPlan}
        initialCycle={trialCycle}
        onClose={() => setTrialOpen(false)}
      />

      <AiAssistantDrawer
        isOpen={assistantOpen}
        pendingPrompt={pendingPrompt}
        onConsumePendingPrompt={handleConsumePendingPrompt}
        onOpen={() => setAssistantOpen(true)}
        onClose={() => setAssistantOpen(false)}
      />
    </div>
  );
}
