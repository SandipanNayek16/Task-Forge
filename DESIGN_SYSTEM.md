# TaskForge Design System

**Version:** 0.1 — transformation branch
**Brand line:** Turn complexity into clarity.
**Product promise:** Plan with purpose. Collaborate effortlessly. Deliver with confidence.

## Principles

1. **Precision before decoration.** Align to a consistent spacing/type scale and reserve accent color for meaning.
2. **One signature.** The Forge Engine is the one cinematic graphic; work surfaces stay calm and information-dense.
3. **Honest data.** Analytics are derived from authorized APIs. Demonstration data is labeled and isolated in the public preview.
4. **Motion explains state.** Animate position/opacity for small distances, respect reduced motion, and keep all task actions immediate.
5. **Light and dark are designed separately.** Both themes get explicit surface, border and semantic values.

## Tokens

### Dark palette

| Token | Value | Use |
|---|---|---|
| `--color-canvas` | `#10120F` | App background |
| `--color-surface` | `#151713` | Sidebar, panels |
| `--color-raised` | `#1B1E19` | Cards, dialogs |
| `--color-hover` | `#242820` | Hover and selected rows |
| `--color-border` | `#30342D` | Dividers and outlines |
| `--color-text` | `#F0EEE6` | Primary text |
| `--color-text-secondary` | `#B4B6AD` | Body/labels |
| `--color-text-muted` | `#A0A49A` | Metadata only |
| `--color-accent` | `#C49268` | Primary actions, selected state |
| `--color-accent-strong` | `#DFB58F` | High-contrast accent text |
| `--color-signal` | `#9AAA8E` | Secondary signal and chart data |
| `--color-success` | `#9AAA8E` | Completed state |
| `--color-warning` | `#CBA36E` | Due soon / medium priority |
| `--color-danger` | `#DF8F83` | Destructive/error state |

### Light palette

| Token | Value | Use |
|---|---|---|
| `--color-canvas` | `#F3F2EF` | Porcelain page background |
| `--color-surface` | `#FBFAF8` | Sidebar, panels |
| `--color-raised` | `#FFFFFF` | Cards, dialogs |
| `--color-hover` | `#F0EEE7` | Hover and selected rows |
| `--color-border` | `#E2E0D9` | Dividers and outlines |
| `--color-text` | `#20221F` | Primary text |
| `--color-text-secondary` | `#555951` | Body/labels |
| `--color-text-muted` | `#777B73` | Metadata only |
| `--color-accent` | `#785C42` | Primary actions, selected state |
| `--color-accent-strong` | `#624A36` | Accent text on light surfaces |
| `--color-signal` | `#62755F` | Secondary signal and chart data |
| `--color-success` | `#2F7057` | Completed state |
| `--color-warning` | `#95643A` | Due soon / medium priority |
| `--color-danger` | `#B63E49` | Destructive/error state |

Color never carries task state alone: labels and icons accompany status and priority tones.

### Typography

| Token | Family | Size/weight intent |
|---|---|---|
| `--font-display` | Space Grotesk, Geist, system sans | Hero, 56–112 px responsive, 500–600 |
| `--font-ui` | Geist, Inter, system sans | UI/body, 12–16 px, 400–600 |
| `--font-mono` | Geist Mono, ui-monospace | IDs, shortcuts, dense numeric metadata, 11–13 px |
| `--type-page` | UI | `clamp(28px, 3.2vw, 44px)` |
| `--type-section` | UI | `clamp(20px, 2vw, 28px)` |
| `--type-body` | UI | 14–16 px, 1.55–1.7 line-height |
| `--type-label` | UI | 11–13 px, medium/semibold |
| `--type-meta` | UI/mono | 10–12 px, high-contrast enough for reading |

Fonts are self-hosted. No third-party font request is made at runtime.

### Spacing, radius and elevation

- Spacing base: 4 px; scale: 4, 8, 12, 16, 20, 24, 32, 40, 56, 72, 96, 128 px.
- Radius: 6 px compact controls; 10 px standard controls; 14 px work surfaces; 22 px feature panels; 30 px public hero frames. Avoid applying the large radius to every card.
- Borders: 1 px semantic border; selected states use a narrow inset indicator as well as color.
- Elevation: one low surface shadow for floating items, one dialog shadow; avoid stacked glass/blur layers.
- Content widths: working views cap at 1480 px; reading copy at 68ch; marketing hero at 1320 px.

### Motion and layering

| Token | Value | Use |
|---|---|---|
| `--duration-press` | 100 ms | Button press |
| `--duration-hover` | 160 ms | Hover/focus |
| `--duration-ui` | 220 ms | Menu, toggle, small disclosure |
| `--duration-dialog` | 260 ms | Dialog/drawer |
| `--duration-route` | 220 ms | Workspace route |
| `--duration-story` | 560 ms | Public section entrance |
| `--ease-standard` | `cubic-bezier(.2,.75,.25,1)` | UI settle |
| `--ease-emphasis` | `cubic-bezier(.16,1,.3,1)` | Public hero reveal |

Z-index order: base 0, sticky navigation 20, backdrop 40, dialog 50, command palette 60, toast 70. There are no continuously running loops in the authenticated workspace. The Forge Engine is the only ambient loop and pauses when offscreen or when reduced motion is active.

### Breakpoints and targets

- 480 px: compact phone layout.
- 760 px: mobile navigation/drawer and single-column workspace.
- 1024 px: tablet workspace/sidebar transition.
- 1440 px: wide desktop content cap.
- 1920–2560 px: preserve readable content width and balanced hero composition rather than stretching cards.
- Minimum pointer target: 40 px in workspace controls; mobile primary actions target 44 px.
- Focus ring: 2 px accent with 2 px offset; never remove without a visible replacement.

## Original TaskForge mark

The logomark uses three offset titanium plates that meet on one vertical axis, representing a sequence of ideas moving through a workflow. A small signal notch marks the assembled result. It is original SVG authored in this repository and is used for the browser favicon, landing page and application shell.

## Component contracts

- Navigation links expose active state and an accessible name; mobile navigation keeps every route reachable.
- Dialogs use native focus containment/escape handling or a tested accessible primitive. Focus returns to the opener.
- Status and priority chips show text plus tone/icon; color is supplemental.
- Motion components provide a reduced-motion path and do not hide information until an animation finishes.
- Loading states have no fake progress or forced delays. Errors include recovery actions.
- All chart dimensions are derived from real API results; no growth/percentage comparison is shown without source data.

## Design references

See [DESIGN_RESEARCH.md](DESIGN_RESEARCH.md) for researched sources, exact component links, licensing decisions, rejected effects and performance constraints.
