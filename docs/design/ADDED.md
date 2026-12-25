# What netSwitch adds to Bugra

Bugra was drawn for a website. netSwitch reuses its tokens, fonts and components (copied from the
owner's component-inventory app, which builds them from the design system) and adds the pieces a
live network monitor needs. Each one is built from Bugra tokens and shapes and is marked "(added)" in
the code.

## Tokens

Colours come from the themes in `src/styles/themes.css`; `npm run check:colors` fails on a colour value
anywhere else. `src/styles/added-tokens.css` only gives two of them a second name:

| Token | Theme colour | Why |
|---|---|---|
| `--series-down` | `--series-4` | Download, the blue series of every theme. |
| `--series-up` | `--series-1` | Upload, the yellow series of every theme. |

The test `text can be read in every theme` measures the contrast of text, controls and both lines in all of
them. The chart also has a legend, so the series never depend on colour alone.

## Components

| Piece | Where | Notes |
|---|---|---|
| Button `quiet` and `danger` | `components/Button.tsx` | Quiet has no outline until hovered; danger uses the `warn` outline and text. |
| Badge | `components.css` | A small outlined pill for counts and states ("2 rules", "Local network"). |
| Chip check | `components.css` | A chosen filter chip shows a check drawn by CSS with empty alternative text, so a screen reader hears the chip's name and "pressed", not "check mark". |
| Empty state | `components/Misc.tsx` | Icon, sentence and optional actions, centered in the view. |
| Segmented control | `components/SettingsWindow.tsx`, `.tabs` | A pill group with `role="radiogroup"`. |
| Title bar, menu, settings window, command search, theme picker, update panel | `components/` | From the shared desktop design. |
| Snackbar stack | `components/Snackbars.tsx` | Bugra's snackbar, stacked at the bottom left with a close button. |
| Stat tile | `components/Misc.tsx` | Icon, label, one large number and a muted line under it. |
| Traffic chart | `components/TrafficChart.tsx` | Two lines on one axis, 2 px strokes, a legend, a crosshair with a tooltip, and arrow keys, Home, End and Escape when it has focus. The compact form in the app panel has no axes. |
| Share bar | `pages/Overview.tsx` | A thin accent bar under each busiest app and host, as a share of the busiest one; the number beside it carries the value. |
| App avatar | `components/Misc.tsx` | The first letter of the app in a bordered square; Windows icons are not read. |
| Detail panel | `layout.css` | Sits beside the table, floats over it (with the floating-layer shadow) below 1180 px. |
| Status bar | `components/StatusBar.tsx` | What is going on, problems, live totals, version, a new version, and the GitHub link. |

## Icons (`components/icons.ts`)

Bugra-style line icons on a 24 px grid, 1.6 px stroke with round caps. netSwitch adds `activity`,
`apps`, `link`, `shield`, `shieldOff` and `globe`, `mark` (the switch beside the name), and the GitHub mark from Primer Octicons (MIT) for the link in the status bar.

## App icon (`docs/design/icon.svg`)

The switch beside the name, with a traffic pulse in its track: what netSwitch watches and what it turns
off. It is drawn like the other icons (24 px grid, 1.6 px stroke, round caps) in the accent on
Bugra's darkest surface, with rounded corners, the same frame as the owner's other apps.
`npm run icons` makes the Windows icons in `src-tauri/icons` from it.
