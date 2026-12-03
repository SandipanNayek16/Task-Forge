import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  LazyMotion,
  domAnimation,
  m as motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  ChevronRight,
  Command,
  FolderKanban,
  Gauge,
  Layers3,
  LockKeyhole,
  Menu,
  Moon,
  Sun,
  UsersRound,
  Workflow,
  X,
} from 'lucide-react';
import ParticleText from './components/ParticleText.jsx';
import TechText from './components/TechText.jsx';
import AnimatedContent from './components/AnimatedContent.jsx';
const ForgeScene = lazy(() => import('./ForgeScene'));
const LazySparklesCore = lazy(() =>
  import('./components/ui/sparkles').then((module) => ({ default: module.SparklesCore })),
);
const LazyAeroShards = lazy(() => import('./components/AeroShards'));

function LandingAtmosphereSparkles({
  dark,
  reduce,
}: {
  dark: boolean;
  reduce: boolean | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="landing-atmosphere-sparkles" aria-hidden="true">
      {isNearViewport && !reduce && (
        <Suspense fallback={null}>
          <LazySparklesCore
            background="transparent"
            minSize={0.4}
            maxSize={1}
            speed={2}
            particleDensity={220}
            particleColor={dark ? '#d8cbff' : '#7967ba'}
            className="landing-final-sparkles-core"
          />
        </Suspense>
      )}
    </div>
  );
}

function LandingAtmosphere({ dark, reduce }: { dark: boolean; reduce: boolean | null }) {
  return (
    <div className="landing-atmosphere" aria-hidden="true">
      {!reduce && (
        <Suspense fallback={null}>
          <LazyAeroShards
            className="landing-atmosphere-shards"
            shardColor="#896ABD"
            accentColor="#A855F7"
            placement="full"
            material="glass"
            markers="plus"
            count={1300}
            depthOfField={0.75}
            vignette={0.3}
            mouseInteraction
            pulseOnClick
            holdToGather
            lightMode={!dark}
            dpr={1.25}
          />
        </Suspense>
      )}
      <LandingAtmosphereSparkles dark={dark} reduce={reduce} />
    </div>
  );
}

function MagneticLink({
  to,
  className,
  children,
}: {
  to: string;
  className: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const onPointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    if (reduce || event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    event.currentTarget.style.translate = `${x * 0.1}px ${y * 0.14}px`;
  };
  const onPointerLeave = (event: PointerEvent<HTMLAnchorElement>) => {
    event.currentTarget.style.translate = '0 0';
  };
  return (
    <Link
      to={to}
      className={className}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </Link>
  );
}

function ForgeEngine({ dark }: { dark: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [supported, setSupported] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (
      typeof WebGLRenderingContext === 'undefined' &&
      typeof WebGL2RenderingContext === 'undefined'
    )
      return;

    const canvas = document.createElement('canvas');
    let context: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      context = canvas.getContext('webgl2') || canvas.getContext('webgl');
    } catch {
      context = null;
    }
    const available = Boolean(context);
    (context as WebGLRenderingContext | WebGL2RenderingContext | null)
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
    setSupported(available);

    if (!available || !host.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: '160px 0px', threshold: 0.01 },
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className="forge-engine"
      ref={host}
      role="img"
      aria-label="A rotating, iridescent 3D crystal surrounded by moving orbital rings and satellites"
    >
      <div className="forge-engine-fallback" aria-hidden="true" />
      {visible && supported && (
        <Suspense fallback={null}>
          <ForgeScene active={!reduce} darkMode={dark} />
        </Suspense>
      )}
      <span className="forge-caption">
        <i /> BUILT FOR THE WORK IN MOTION
      </span>
    </div>
  );
}

const featureItems = [
  {
    icon: FolderKanban,
    title: 'Projects with a point of view',
    copy: 'Give each initiative a clear home, accountable owner, and visible path forward.',
    art: (
      <div className="mini-project">
        <span>Website refresh</span>
        <i />
        <i />
        <i />
      </div>
    ),
    className: 'feature-project',
  },
  {
    icon: Workflow,
    title: 'A workflow you can see',
    copy: 'Move work through considered stages. Spot the next step before it gets stuck.',
    art: (
      <div className="mini-flow" aria-hidden="true">
        <b>TO DO</b>
        <b>IN PROGRESS</b>
        <b>DONE</b>
        <span className="mini-flow-rail" />
        <i className="mini-flow-task">
          <Check size={9} />
        </i>
      </div>
    ),
    className: 'feature-workflow',
  },
  {
    icon: UsersRound,
    title: 'Better work, together',
    copy: 'Make ownership and collaboration part of the work, not another meeting.',
    art: (
      <div className="mini-people" aria-hidden="true">
        <svg viewBox="0 0 210 70" preserveAspectRatio="none">
          <path d="M22 35 C62 4 92 64 136 24 S182 20 192 35" />
          <path d="M22 35 C70 62 112 4 192 35" />
        </svg>
        <i>AM</i>
        <i>JR</i>
        <i>SK</i>
        <span>3 teammates, one clear next step</span>
      </div>
    ),
    className: 'feature-people',
  },
  {
    icon: Gauge,
    title: 'Progress without the guesswork',
    copy: 'A practical overview of what is moving, waiting, and already complete.',
    art: (
      <div className="mini-progress">
        <div>
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <strong>On track</strong>
      </div>
    ),
    className: 'feature-progress',
  },
];

export default function LandingPage() {
  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const showcaseRef = useRef<HTMLDivElement>(null);
  const workflowRef = useRef<HTMLElement>(null);
  const [opening, setOpening] = useState(() => {
    try {
      if (sessionStorage.getItem('taskforge-opening-seen') === 'true') return false;
      sessionStorage.setItem('taskforge-opening-seen', 'true');
    } catch {
      return true;
    }
    return true;
  });
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('taskforge-theme') !== 'light';
    } catch {
      return true;
    }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [policyStep, setPolicyStep] = useState(0);
  const [activeStoryStep, setActiveStoryStep] = useState(0);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const forgeTilt = useTransform(heroProgress, [0, 1], [0, 9]);
  const forgeLift = useTransform(heroProgress, [0, 1], [0, -32]);
  const forgeScale = useTransform(heroProgress, [0, 1], [1, 0.84]);
  const forgeFade = useTransform(heroProgress, [0, 0.82, 1], [1, 0.86, 0.12]);
  const { scrollYProgress: showcaseProgress } = useScroll({
    target: showcaseRef,
    offset: ['start end', 'end start'],
  });
  const showcaseTilt = useSpring(
    useTransform(showcaseProgress, [0, 0.44, 1], [8, 0, -2]),
    { stiffness: 95, damping: 22, mass: 0.6 },
  );
  const showcaseLift = useTransform(showcaseProgress, [0, 0.44, 1], [46, 0, -22]);
  const showcaseScale = useTransform(showcaseProgress, [0, 0.44, 1], [0.95, 1, 0.98]);
  const { scrollYProgress: storyProgress } = useScroll({
    target: workflowRef,
    offset: ['start end', 'end start'],
  });
  const storyFill = useSpring(storyProgress, { stiffness: 80, damping: 24 });
  useMotionValueEvent(storyProgress, 'change', (progress) => {
    if (!reduce) setActiveStoryStep(Math.min(3, Math.floor(progress * 4)));
  });

  useEffect(() => {
    if (!opening) return;
    const interrupt = () => setOpening(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') interrupt();
    };
    window.addEventListener('pointerdown', interrupt, { once: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', interrupt);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [opening]);
  useEffect(() => {
    try {
      localStorage.setItem('taskforge-theme', dark ? 'dark' : 'light');
    } catch {
      /* preference is optional */
    }
  }, [dark]);
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setPolicyStep((n) => (n + 1) % 3), 2400);
    return () => window.clearInterval(id);
  }, [reduce]);

  const toggleTheme = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const next = !dark;
    const transitionDocument = document as Document & {
      startViewTransition?: (update: () => void) => { finished: Promise<void> };
    };
    if (reduce || !transitionDocument.startViewTransition) {
      setDark(next);
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    document.documentElement.style.setProperty(
      '--theme-origin-x',
      `${bounds.left + bounds.width / 2}px`,
    );
    document.documentElement.style.setProperty(
      '--theme-origin-y',
      `${bounds.top + bounds.height / 2}px`,
    );
    try {
      const transition = transitionDocument.startViewTransition(() => {
        flushSync(() => setDark(next));
      });
      void transition.finished
        .finally(() => {
          document.documentElement.style.removeProperty('--theme-origin-x');
          document.documentElement.style.removeProperty('--theme-origin-y');
        })
        .catch(() => {});
    } catch {
      setDark(next);
    }
  };

  return (
    <LazyMotion features={domAnimation}>
      <main
        className={`landing ${dark ? 'landing-dark' : ''}`}
        data-opening={opening && !reduce}
      >
        <LandingAtmosphere dark={dark} reduce={reduce} />
        <nav className="landing-nav">
          <Link to="/" className="landing-brand" aria-label="TaskForge home">
            <span>
              <Layers3 size={17} />
            </span>
            TaskForge
          </Link>
          <div className={`landing-links ${menuOpen ? 'open' : ''}`}>
            <a href="#product" onClick={() => setMenuOpen(false)}>
              Product
            </a>
            <a href="#workflow" onClick={() => setMenuOpen(false)}>
              How it works
            </a>
            <a href="#security" onClick={() => setMenuOpen(false)}>
              Security
            </a>
          </div>
          <div className="landing-actions">
            <button
              className="landing-theme"
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <Link className="landing-signin" to="/login">
              Sign in
            </Link>
            <MagneticLink className="landing-cta" to="/register">
              Get started <ArrowUpRight size={15} />
            </MagneticLink>
          </div>
          <button
            className="landing-menu-toggle"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </nav>

        <section className="landing-hero" ref={heroRef}>
          <div className="hero-grid" aria-hidden="true" />
          <div className="hero-copy">
            <motion.p
              className="landing-eyebrow"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
            >
              <span /> A MORE THOUGHTFUL WAY TO WORK
            </motion.p>
            <motion.h1
              aria-label="Turn complexity into clarity."
              initial={reduce || !opening ? false : { opacity: 1 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="hero-title-mask">
                <span className="hero-title-line">Turn complexity</span>
              </span>
              <span className="hero-title-mask">
                <span className="hero-title-line">
                  into{' '}
                  <span className="hero-tech-text" aria-hidden="true">
                    <TechText
                      text="clarity."
                      fontWeight={600}
                      fontSize={150}
                      reveal="letter"
                      dashLength={4}
                      dashGap={2}
                      specks={15}
                      intro="none"
                      introDuration={2}
                      clickKick
                      guides={false}
                      selection
                      labels={false}
                      draggable={false}
                      style={{ width: '100%', height: '100%' }}
                      letterSpacing={-0.075}
                      color="currentColor"
                      accentColor="currentColor"
                    />
                  </span>
                </span>
              </span>
            </motion.h1>
            <motion.p
              className="hero-description"
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2 }}
            >
              Plan with purpose. Collaborate effortlessly. Deliver with confidence. One
              calm place for the work that matters.
            </motion.p>
            <motion.div
              className="hero-buttons"
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <MagneticLink className="landing-cta landing-cta-large" to="/register">
                Start your workspace <ArrowRight size={17} />
              </MagneticLink>
              <a className="hero-secondary" href="#product">
                Explore the workspace <ArrowDown size={15} />
              </a>
            </motion.div>
            <div className="hero-note">
              <span>
                <Check size={14} />
              </span>{' '}
              Bring focus to every next step
            </div>
          </div>
          <motion.div
            className="forge-scroll-layer"
            style={
              reduce
                ? undefined
                : {
                    rotateX: forgeTilt,
                    y: forgeLift,
                    scale: forgeScale,
                    opacity: forgeFade,
                  }
            }
          >
            <ForgeEngine dark={dark} />
          </motion.div>
          <div className="hero-index">
            01 <span /> 04
          </div>
        </section>

        <div className="landing-middle">
          <section className="product-showcase" id="product">
            <AnimatedContent
              className="section-intro"
              distance={100}
              direction="vertical"
              duration={0.8}
              ease="power3.out"
              blur={0}
              stagger={0.08}
              threshold={0.1}
            >
              <p className="landing-eyebrow">THE WORKSPACE</p>
              <h2>
                Everything in view.
                <br />
                <em>Nothing in the way.</em>
              </h2>
              <p>
                A connected view of projects, tasks, and the people moving them forward.
              </p>
            </AnimatedContent>
            <motion.div
              ref={showcaseRef}
              className="showcase-frame"
              style={
                reduce
                  ? undefined
                  : { rotateX: showcaseTilt, y: showcaseLift, scale: showcaseScale }
              }
            >
              <div className="showcase-window">
                <div className="showcase-sidebar">
                  <div className="showcase-logo">
                    <Layers3 size={14} /> taskforge
                  </div>
                  <span className="showcase-active">
                    <Gauge size={13} /> Overview
                  </span>
                  <span>
                    <FolderKanban size={13} /> Projects
                  </span>
                  <span>
                    <CheckCheck size={13} /> My tasks
                  </span>
                  <div className="showcase-side-bottom">
                    <i /> Your workspace
                  </div>
                </div>
                <div className="showcase-content">
                  <div className="showcase-topline">
                    <span>
                      Workspace&nbsp; / &nbsp;<b>Overview</b>
                    </span>
                    <span className="demo-label">DEMO WORKSPACE</span>
                  </div>
                  <div className="showcase-greeting">
                    <div>
                      <small>MONDAY, OCTOBER 14</small>
                      <h3>A clear view of what’s moving.</h3>
                    </div>
                    <span>+ New project</span>
                  </div>
                  <div className="showcase-metrics">
                    <div>
                      <small>ACTIVE PROJECTS</small>
                      <b>04</b>
                      <i>Across your workspace</i>
                    </div>
                    <div>
                      <small>OPEN TASKS</small>
                      <b>18</b>
                      <i>Ready for a next step</i>
                    </div>
                    <div>
                      <small>COMPLETED</small>
                      <b>12</b>
                      <i>This workspace</i>
                    </div>
                  </div>
                  <div className="showcase-projects">
                    <div className="showcase-table-head">
                      RECENT PROJECTS <span>VIEW ALL&nbsp; ↗</span>
                    </div>
                    {[
                      ['Website refresh', 'Design'],
                      ['Spring campaign', 'Marketing'],
                      ['Mobile app v2', 'Product'],
                    ].map(([name, tag], i) => (
                      <div className="showcase-row" key={name}>
                        <span className={`showcase-project-icon c${i}`}>
                          {['W', 'S', 'M'][i]}
                        </span>
                        <b>{name}</b>
                        <span>{tag}</span>
                        <div className="showcase-bar">
                          <i style={{ width: `${[72, 48, 86][i]}%` }} />
                        </div>
                        <small>{[72, 48, 86][i]}%</small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className="showcase-caption">
                <span /> Illustrative sample workspace · not customer data
              </p>
            </motion.div>
          </section>

          <section className="features-section">
            <div className="section-heading-large">
              <p className="landing-eyebrow">MADE FOR MOMENTUM</p>
              <h2>
                Structure that makes
                <br />
                space for <em>good work.</em>
              </h2>
            </div>
            <div className="feature-grid">
              {featureItems.map(({ icon: Icon, title, copy, art, className }, i) => (
                <motion.article
                  className={`feature-card ${className}`}
                  key={title}
                  onPointerMove={(event) => {
                    if (event.pointerType !== 'mouse') return;
                    const bounds = event.currentTarget.getBoundingClientRect();
                    event.currentTarget.style.setProperty(
                      '--card-pointer-x',
                      `${event.clientX - bounds.left}px`,
                    );
                    event.currentTarget.style.setProperty(
                      '--card-pointer-y',
                      `${event.clientY - bounds.top}px`,
                    );
                  }}
                  onPointerLeave={(event) => {
                    event.currentTarget.style.setProperty('--card-pointer-x', '50%');
                    event.currentTarget.style.setProperty('--card-pointer-y', '50%');
                  }}
                  initial={reduce ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: 0.62,
                    delay: i * 0.045,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={reduce ? undefined : { y: -5, rotateX: 1.2, scale: 1.008 }}
                >
                  <div className="feature-art">{art}</div>
                  <div className="feature-text">
                    <span>
                      <Icon size={16} />
                    </span>
                    <h3>{title}</h3>
                    <p>{copy}</p>
                  </div>
                  <ChevronRight className="feature-arrow" size={17} />
                </motion.article>
              ))}
            </div>
          </section>

          <section className="workflow-section" id="workflow" ref={workflowRef}>
            <div className="workflow-copy">
              <p className="landing-eyebrow">A CLEARER PATH FORWARD</p>
              <h2>
                From first thought
                <br />
                to <em>finished well.</em>
              </h2>
              <p>
                Keep the whole journey connected. Every person knows what is happening and
                what comes next.
              </p>
              <Link to="/register" className="text-link">
                Build your workflow <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="workflow-steps">
              <div className="workflow-progress-track" aria-hidden="true">
                <motion.span
                  className="workflow-progress-fill"
                  style={{ scaleY: reduce ? 1 : storyFill }}
                />
              </div>
              {[
                ['01', 'Plan', 'Set a clear direction.'],
                ['02', 'Organize', 'Give every task a home.'],
                ['03', 'Collaborate', 'Make ownership visible.'],
                ['04', 'Complete', 'Close the loop with confidence.'],
              ].map(([n, title, copy], i) => (
                <motion.div
                  className={`workflow-step ${activeStoryStep === i ? 'is-active' : ''}`}
                  aria-current={activeStoryStep === i ? 'step' : undefined}
                  key={n}
                  initial={reduce ? false : { opacity: 0, x: 16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{
                    duration: 0.48,
                    delay: reduce ? 0 : i * 0.075,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <span className="workflow-number">{n}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{copy}</p>
                  </div>
                  <span className={`workflow-state state-${i}`}>
                    <Check size={14} />
                  </span>
                </motion.div>
              ))}
            </div>
          </section>

          <section className="security-section" id="security">
            <div className="security-copy">
              <p className="landing-eyebrow">THOUGHTFUL BY DESIGN</p>
              <h2>
                Clear work.
                <br />
                <em>Considered access.</em>
              </h2>
              <p>
                TaskForge checks each action against workspace policy, so people can focus
                on the work they’re allowed to move forward.
              </p>
              <Link to="/register" className="text-link">
                See how it feels <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="policy-visual">
              <div className="policy-header">
                <LockKeyhole size={15} /> POLICY CHECK <span>LIVE MODEL</span>
              </div>
              <div className="policy-person">
                <i>AM</i>
                <span>
                  <b>Alex Morgan</b>
                  <small>Workspace member</small>
                </span>
                <ArrowRight size={15} />
              </div>
              <div className="policy-line">
                <i className={policyStep > 0 ? 'lit' : ''} />
              </div>
              <div className={`policy-rule ${policyStep === 1 ? 'current' : ''}`}>
                <span>01</span>
                <div>
                  <b>Who is acting?</b>
                  <small>Identity and workspace role</small>
                </div>
                <Check size={15} />
              </div>
              <div className={`policy-rule ${policyStep === 2 ? 'current' : ''}`}>
                <span>02</span>
                <div>
                  <b>What action?</b>
                  <small>Permission for this task</small>
                </div>
                <Check size={15} />
              </div>
              <div className={`policy-result ${policyStep === 2 ? 'ready' : ''}`}>
                <CheckCheck size={16} />
                <span>Access evaluated for this request</span>
              </div>
              <small className="policy-footnote">
                Access decisions are enforced by the application’s existing policy layer.
              </small>
            </div>
          </section>
        </div>

        <section className="landing-final">
          <div className="final-orbit" aria-hidden="true" />
          <p className="landing-eyebrow">MAKE THE NEXT MOVE COUNT</p>
          <div className="landing-final-heading" role="heading" aria-level={2}>
            <ParticleText
              className="landing-final-particle"
              style={{ width: '100%', height: 360 }}
              text="Launch Faster"
              particleSize={2}
              density={4}
              color="currentColor"
              highlightColor="#ff5a36"
              highlightMode="motion"
              shape="circle"
              intro="gather"
              scatter={180}
              gatherDuration={1600}
              stagger={420}
              clickBurst
              burstStrength={1}
              pointerRepel={40}
              repelRadius={120}
              idleDrift={0.7}
              trigger="hover"
              fontSize="clamp(3rem, 12vw, 8rem)"
              fontWeight={800}
              fontFamily="inherit"
              glow
            />
          </div>
          <p>
            Bring your projects into focus and give your team room to do its best work.
          </p>
          <div>
            <MagneticLink className="landing-cta landing-cta-large" to="/register">
              Get started <ArrowRight size={17} />
            </MagneticLink>
            <Link className="final-signin" to="/login">
              Already have an account? Sign in
            </Link>
          </div>
        </section>
        <footer className="landing-footer">
          <Link to="/" className="landing-brand">
            <span>
              <Layers3 size={17} />
            </span>
            TaskForge
          </Link>
          <span>Turn complexity into clarity.</span>
          <div>
            <a href="#product">Product</a>
            <a href="#security">Security</a>
            <Link to="/login">Sign in</Link>
          </div>
          <small>© {new Date().getFullYear()} TaskForge</small>
        </footer>
      </main>
    </LazyMotion>
  );
}
