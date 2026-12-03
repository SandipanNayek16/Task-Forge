# TaskForge Motion Design

Phase II motion and graphics reference for the public TaskForge landing page.

## Design intent

TaskForge uses a quiet editorial surface with warm paper, graphite, and forge-metal accents. Motion gives the work a sense of formation and progress: marks resolve, tasks travel through a workflow, and a sculptural core responds to pointer and scroll input. The authenticated workspace is intentionally outside this marketing motion layer.

## Timing and easing

| Use | Timing | Easing |
| --- | ---: | --- |
| Small icon and border feedback | 260–320 ms | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Card elevation and showcase response | 420–500 ms | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Logo mark and headline entrance | 540–760 ms, staggered | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Theme reveal | 520 ms | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Workflow illustration loop | 6 s | `cubic-bezier(0.45, 0, 0.25, 1)` |

These are starting values rather than a universal duration rule. Hover responses stay short; larger spatial transitions get more time. The opening has no progress indicator or artificial wait. It runs once per tab session and stops on Escape or the first pointer interaction.

## Interaction patterns

- The hero artwork responds to pointer movement and follows the hero's scroll progress with restrained tilt, lift, scale, and opacity changes.
- The dashboard preview enters with a perspective and eases toward a front-facing view as it crosses the viewport. The workspace content is illustrative and labeled as a demo.
- Feature cards use different visual behaviors: a task crosses the Kanban stages, SVG collaboration links draw on hover, project bars assemble, and chart bars rise on hover. A pointer-position spotlight is limited to those cards.
- The workflow story uses normal page scrolling. A progress line and active step follow scroll progress; there is no pinning, forced snapping, or scroll hijacking.
- The theme toggle uses the View Transition API's circular reveal when available. State changes immediately through the CSS fallback when it is unavailable or reduced motion is requested. Theme preference persists in local storage.
- Magnetic movement is limited to pointer devices and does not replace the cursor.

## Graphics architecture

- `frontend/src/LandingPage.tsx` owns the opening state, scroll-linked motion values, theme transition, and interactive feature demonstrations.
- `frontend/src/ForgeScene.tsx` contains the original React Three Fiber scene: a faceted metallic core, three orbital paths, four task fragments, and a small procedural particle field. The scene uses pointer-responsive group rotation and low-power renderer preference.
- `frontend/src/style.css` owns the typography masks, small interaction transitions, feature illustrations, reduced-motion overrides, responsive fallbacks, and theme transition styles.
- The Forge scene is lazy-loaded, only mounted while visible, and omitted on narrow/touch or low-capability/save-data devices. The landing page retains its CSS/static artwork fallback when WebGL is unavailable.
- Motion, React Three Fiber, Three.js, and Lucide were already dependencies. No animation framework, external 3D asset, font, or premium component was added. All new scene geometry and illustrations are authored in this repository.

## Accessibility and reduced motion

The opening can be skipped by keyboard or pointer. Controls remain regular semantic links and buttons with visible focus styling; no custom cursor is installed. Decorative mini graphics are hidden from assistive technology. The `prefers-reduced-motion` path removes the entrance choreography, stops the looping task illustration, bypasses the circular theme reveal, and disables scroll transforms. Mobile layouts disable the WebGL canvas and retain the static composition.

## Performance decisions and verification

The scene is dynamically imported, visibility-gated, and capped at a device pixel ratio of 1–1.35. It is skipped for small/touch contexts, low reported hardware concurrency, and data-saving connections. Particle count is bounded and no external textures or video backgrounds are used. CSS handles simple hover feedback; Motion handles scroll-linked transforms and the workflow progress state.

The production frontend build was measured after implementation. The `ForgeScene` chunk is 892.70 kB uncompressed (238.61 kB gzip); the pre-change chunk was 890.58 kB (238.05 kB gzip). This remains above Vite's 500 kB advisory threshold, so the visual chunk is lazy but still large when loaded. No representative-device FPS or CPU-throttled measurement has been collected; this document does not claim a 60 FPS result.

## Research and licensing

These public resources informed technique selection and compatibility review; their code and media were not copied into TaskForge:

- [Motion for React](https://motion.dev/docs/react) — scroll-linked motion and reduced-motion APIs.
- [React Bits](https://reactbits.dev/get-started/index) and [Aceternity UI](https://ui.aceternity.com/components) — examples of masked typography, SVG, and pointer-led treatments.
- [Three.js documentation](https://threejs.org/docs/) and [React Three Fiber](https://r3f.docs.pmnd.rs/) — scene architecture and rendering APIs.
- [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) — scroll choreography reference; not added because the existing Motion stack covers the implemented interactions.
- [Spline Community](https://community.spline.design/), [StackBits](https://stackbits.dev/), [AnimMasterLib](https://animmasterlib.dev/), [21st.dev](https://21st.dev/), [Awwwards](https://www.awwwards.com/), and [Codrops](https://tympanus.net/codrops/) — visual and interaction research.

No third-party scene, premium snippet, or media asset is bundled. Existing dependency licenses remain as recorded in the frontend package lockfile.

## Verification limits

The landing page, login, and registration were visually inspected without submitting credentials. The browser had no authenticated TaskForge session, so dashboard, project, task, and real-data motion could not be inspected. Production sign-in, refresh cookies, and database behavior were not touched. Mobile breakpoints and reduced-motion behavior have code-level fallbacks, but a device-emulated screenshot and an actual assistive-technology audit remain to be collected.
