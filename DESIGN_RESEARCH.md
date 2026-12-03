# TaskForge Design Research

**Research date:** 2026-12-02
**Status:** The transformation has been merged to `main` and deployed to the production frontend.
**Baseline:** `3adb821` (`style: refresh TaskForge with animated workspace UI`)

## Repository baseline

- Frontend: React 18.3, TypeScript, Vite 6, React Router 7, Lucide.
- Backend and existing feature behavior: FastAPI APIs, membership-scoped project/task reads, centralized PBAC, JWT auth, refresh-cookie rotation, and real production endpoints. The transformation is frontend-led; no authorization or production data changes are planned.
- Baseline frontend: `npm run format:check` passed; `npm run build` passed (219.02 kB JS, 70.17 kB gzip before the new work).
- Baseline backend: 29 tests passed against an isolated PostgreSQL 16 container. No production database was used.
- Existing landing page: none. `/` fell into the protected application route and redirected to sign-in.
- Existing frontend is concentrated in `frontend/src/main.tsx` and `style.css`; there were no frontend test files.

## Resources inspected

| Resource | Relevant items inspected | License / reuse finding | Decision |
|---|---|---|---|
| [Spline Community](https://community.spline.design/) and [Community Platform docs](https://docs.spline.design/sharing-collaboration-and-workspaces/community-platform) | Community scene discovery, remix workflows, layered materials, glass/reflection, shared 3D compositions | Spline says community files are CC BY 4.0. Attribution is required; scene creators retain attribution. | Use the spatial/orbital idea only. Build TaskForge's own scene in Three.js/R3F; no third-party scene or texture is embedded. |
| [React Bits catalog](https://reactbits.dev/get-started/index) | [Split Text](https://reactbits.dev/text-animations/split-text), [Scroll Reveal](https://reactbits.dev/text-animations/scroll-reveal), [Gradient Text](https://reactbits.dev/text-animations/gradient-text), hover and background categories | [Repository license](https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md) is MIT plus Commons Clause: app use is allowed, but components cannot be sold/sublicensed/redistributed as components. | Use text staggering and scroll reveal as interaction references; implement original Motion variants. Do not copy source. Skip continuous gradient text for contrast and restraint. |
| [StackBits](https://stackbits.dev/) | React, TypeScript, CSS, Tailwind, Motion, Three.js categories; reusable component demonstrations | No single project-wide component license was identified on the inspected landing/catalog pages; item-level terms may vary. | Use its compositional approach as a reference only. No snippets or assets copied. |
| [Aceternity UI catalog](https://ui.aceternity.com/components) | [Background Lines](https://ui.aceternity.com/components/background-lines), [Spotlight](https://ui.aceternity.com/components/spotlight), [3D Card Effect](https://ui.aceternity.com/components/3d-card-effect), [Parallax Scroll](https://ui.aceternity.com/components/parallax-scroll), sidebar, empty-state, stats, modal and signup categories | The [component license](https://ui.aceternity.com/licence) permits licensed end products but prohibits redistribution of source/items and marketplace resale. Free/pro status and third-party licenses can differ per item. | Recreate restrained background line/spotlight treatments with original SVG/CSS. Reject card tilt across task surfaces, repeated bento grids, and copying premium blocks. |
| [AnimMaster Lib](https://animmasterlib.dev/) | Public gallery categories and previews: scroll animation, mouse effect, page transition, grid animation, hero, WebGL, 3D, text, SVG, hover and navigation | The catalog presents PRO/Premium packs and separate private components. No blanket license for gallery source was found; public previews are not treated as code licenses. | Use the pacing categories as inspiration only. Do not access paid files or copy demo source/media. Prefer Motion and CSS. |
| [21st.dev](https://21st.dev/) | Premium application shell, command palette, dashboard, hover preview, animated hero, component/theme/app categories | [Marketplace terms](https://21st.dev/terms) distinguish item-level author licenses from 21st's demo/preview media and prohibit unauthorized redistribution/reuse of previews and metadata. | Use the product-preview hierarchy as a reference; implement our own UI. No marketplace code, screenshots, descriptions or media are copied. |

### Additional product benchmarks

Opened public surfaces for [Linear](https://linear.app/), [Vercel](https://vercel.com/), [Framer](https://www.framer.com/), [Raycast](https://www.raycast.com/), [Notion](https://www.notion.com/), [Stripe](https://stripe.com/), [Arc](https://arc.net/), [Apple](https://www.apple.com/), [Height](https://height.app/), and [Superhuman](https://superhuman.com/). These inform broad principles for hierarchy, product storytelling, compact navigation, high-contrast data surfaces, keyboard-first interaction and restrained motion; no product is cloned. Arc currently presents a farewell announcement and Height was not readable in this browser pass, so neither is treated as current feature or product evidence. The user-provided Awwwards reference is treated as an award-level quality bar, not a specific component source.

## Selected visual and interaction patterns

- Editorial headline with a short, reduced-motion-aware reveal (React Bits Split Text / Scroll Reveal concepts).
- One original Forge Engine: a warm metal polyhedron and two thin orbital guides, with a CSS fallback. R3F/Three loads only near the visible hero, the device pixel ratio is capped at 1.35, rendering unmounts when offscreen, and reduced motion pauses the scene.
- A restrained technical grid, warm lighting, and copper/sage accents; no all-page glow, repeated glass cards or fake customer logos.
- A product preview labeled **Illustrative sample workspace · not customer data**. Demo names and counts stay inside that preview and are never presented as live customer activity.
- Motion tiers: public scroll choreography; short route/dialog transitions; immediate task feedback; 80–180 ms microinteractions. Large motion and 3D turn off when reduced motion is requested.
- Product workspace keeps information density and keyboard efficiency: responsive navigation, Ctrl/Cmd+K command palette, current-user project/task search, and no placeholder notification/settings controls.
- Kanban drag handles use dnd-kit pointer and keyboard sensors. A move only appears after the authorized task PATCH succeeds; failures leave the task in its original column. Existing list and status controls remain available.

## Rejected patterns

- Third-party Spline scene: omitted to avoid unclear creator-specific attribution/asset dependencies and to preserve a distinct TaskForge mark.
- Premium or unclear-license component source and preview media: not imported or reproduced.
- Wobble/3D tilt on dense project/task cards: distracting, costly and harder to use with reduced motion or touch.
- Continuously animated gradient text, large particle fields, WebGL shaders and scroll-jacking: not necessary for the product story and raise performance/accessibility risk.
- Fake testimonials, customers, growth percentages, historical activity and commercial plans: excluded.

## Technology selection and performance notes

Implemented minimal set:

- Motion for React for the public hero/section entrances, loaded with the public route. `useReducedMotion` disables those reveals and pauses the 3D scene.
- React Three Fiber 8 with Three.js for the one original WebGL composition. Fiber 8 peers with React 18; the Canvas is lazy-loaded, DPR capped at 1.35, mounted only while near the viewport, and covered by a CSS sculpture when WebGL is unsupported or the scene fails. Reduced motion leaves the static fallback visible.
- `cmdk` for keyboard navigation/search in a native modal shell; only authorized project/task endpoints supply results.
- dnd-kit for accessible pointer and keyboard movement. Status updates use the existing authorized API and policy; errors leave the rendered task unchanged. Existing list and edit controls remain available.
- Lucide remains the only icon family. Charts use small, data-derived SVG rather than a charting dependency.
- Geist for UI, Space Grotesk for display text, and Geist Mono for IDs/data; self-hosted font files avoid third-party font requests.

No GSAP, Lenis, Drei, chart package, Spline runtime, or second animation framework is used. The marketing route and 3D scene are separate lazy chunks. The latest production build reports a 329.73 kB minified / 106.23 kB gzip app entry and a 890.58 kB minified / 237.91 kB gzip Forge Engine chunk. The 3D scene is deferred, but its chunk exceeds Vite's 500 kB advisory; monitor its load and frame-time on representative mobile hardware as the scene evolves. Dependency license metadata is in `frontend/package-lock.json` and package registry metadata; the added font packages are OFL-1.1 and the added UI/3D/motion/test packages report MIT.

## Final creative direction

**Turn complexity into clarity.** TaskForge is a precision-engineered workspace: warm charcoal foundations, porcelain light surfaces, fine mineral separators, and measured copper/sage signals. The marketing site has editorial scale; the working product stays quiet, dense and immediate. The original Forge Engine is the single signature visual. Every other animation explains state or navigation.

## Workspace motion pass — 2026-12-02

The authenticated workspace now applies the same interaction principles to everyday project and task work:

- Route changes, metric values, statistics, empty/loading states, and task rows enter with short opacity/position transitions and small stagger intervals.
- Project and task cards respond to pointer position with a soft theme-aware spotlight; hover and keyboard focus also lift the card and clarify its edge.
- Kanban columns extend a status-colored rail on hover and during drag-over; the dragged card stays legible and the in-progress indicator has a slow, low-contrast pulse.
- Navigation icons, the brand mark, action icons, command palette, and project dialog have small state-driven motion cues.
- The dashboard orbit, hero texture, and empty-state light drift slowly in CSS. No external assets or copied component implementations were added.

These choices take interaction cues from [React Bits](https://reactbits.dev/get-started/index), [Aceternity UI](https://ui.aceternity.com/components), [StackBits](https://stackbits.dev/), [AnimMaster](https://animmasterlib.dev/), [21st.dev](https://21st.dev/), and the spatial compositions in [Spline Community](https://community.spline.design/). They are original CSS treatments, tuned for the existing TaskForge palette and information density. Existing `prefers-reduced-motion` handling collapses animation and transition durations; there is no scroll-jacking, added runtime, or new asset dependency.

## Workspace interaction expansion — 2026-12-03

- Task cards open an accessible native-dialog side panel with status, priority, due date, description, and a link to the full task page. Status changes use the existing server-authorized `PATCH`; completion feedback only appears after a successful response.
- Task lists now offer list, Kanban, calendar, and activity views. Calendar dates and timeline events come from the current filtered task page, which is stated in the UI so partial pagination is clear.
- Project cards show server-derived completion progress and most recent task activity. A single membership-scoped `/projects/summary` endpoint groups counts for all visible projects, avoiding per-card request fan-out. Project details show the same full-project status distribution; task-page analytics state their page scope.
- A success toast follows task creation; status changes, view changes, month changes, filtered result lists, and command-palette results animate on state updates. The sidebar includes a persistent per-browser reduced-motion preference in addition to OS-level `prefers-reduced-motion` support.
- The summary endpoint returns only projects visible through membership and is covered for owners, members, and unrelated users in the API workflow test.
