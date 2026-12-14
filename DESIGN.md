# PngZip Design Direction

## Design Read
Reading this as: Local-first high-fidelity image compression workbench for designers, photographers, and developers, in an optical-lightbox Material Design 3 style, dial **ENERGY 1 / RHYTHM 2 / MOTION 1**.

## Subject Grounding
- **Product**: Multi-format browser-side image compression tool focused on maximum size reduction without perceptible clarity loss.
- **World**: Optical proofing lightboxes, 18% neutral gray calibration surfaces, prepress densitometers, and loupe pixel inspection.
- **Anti-Default Commitment**: Open straight into the working compression bench with zero SaaS marketing hero, zero feature-card grid, zero fake statistics, zero testimonials, and zero generic FAQ.

## Color System (Material Design 3 HCT)
- **Surfaces (Optical Neutral Light-Table)**: Low-chroma neutral gray surfaces (`#F8F9FA` light / `#16181A` dark) so user photography and UI graphics display without color cast.
- **Primary (Cyanotype Prussian Blue, hue ~210 deg, seed `#0B5CAD`)**: High-emphasis primary actions, active selections, and focus rings; avoids violet/indigo defaults and satisfies WCAG AA/AAA contrast.
- **Secondary (Neutral Proofing Cool Gray)**: Recessive tonal containers, unselected chips, and segmented controls.
- **Tertiary (Calibration Ochre-Gold, hue ~44 deg, `#7A5900` light / `#F2C049` dark)**: 166 deg hue separation from Primary; reserved exclusively for real compression savings, SSIM clarity badges, and format-conversion callouts.
- **Error (`#BA1A1A` light / `#FFB4AB` dark)**: Static MD3 error roles for unreadable or corrupt files.
- **Dynamic Color & Contrast**: Powered by `@material/material-color-utilities` (`Hct`, `SchemeContent`, `QuantizerCelebi`, `Score`), supporting Light/Dark modes, Standard/High contrast, and optional content-based Dynamic Color extracted from the active inspected image.

## Typography
- **Brand & Plain Typefaces**: `'Roboto Flex'` paired with `'Noto Sans SC'` for balanced Latin and CJK legibility, shipped via Google Fonts `<link>`.
- **Numeric Precision**: `font-variant-numeric: tabular-nums` on the plain sans face for byte sizes, savings percentages, and SSIM/PSNR readouts rather than decorative tiny monospace labels.
- **CJK Button Calibration**: 40px visual height (44px+ hit area), 20px to 24px horizontal padding, 8px icon-label gap, and 0.4px letter spacing so square CJK glyphs breathe cleanly.

## Layout, Shape, Elevation & Motion
- **Canonical MD3 Supporting-Pane Layout**: Primary workspace (drop canvas, pixel inspector, queue list) paired with a sticky right control pane on Expanded+ (`>= 840px`), stacking cleanly on Medium/Compact screens with zero horizontal overflow.
- **Shape Hierarchy**: `full` (9999px) for buttons/switches, `small` (8px) for chips/inputs, `large` (16px) for queue containers, `extra-large` (28px) for the main drop canvas, inspector stage, control pane, and modal dialog.
- **Tonal Elevation**: Depth communicated via MD3 `surface-container-*` steps rather than uniform drop shadows; shadows reserved only for floating dialogs and snackbars.
- **Motion (Dial 1)**: Functional MD3 easing (`cubic-bezier(0.2, 0, 0, 1)`) for state transitions, curtain movement, and dialog reveal, strictly respecting `prefers-reduced-motion: reduce`.

## Decision Justifications (R-31)
- **Color**: Neutral proofing ground prevents color distortion while inspecting photos; Cyanotype Blue + Calibration Ochre separate primary actions from real savings telemetry by 166 deg.
- **Layout**: Supporting-pane workbench puts compression controls alongside live pixel comparison so users verify clarity immediately without scrolling past marketing filler.
- **Typography**: Roboto Flex + Noto Sans SC provides authentic MD3 variable optical sizing with native CJK harmony and tabular numerals for byte/SSIM alignment.
- **Spacing**: Strict 4px/8px MD3 spacing scale (`16px` compact margin, `24px` medium+ margin, generous drop-canvas breathing room vs compact telemetry rows) creates clear visual rhythm.
- **Containment**: Single-level MD3 tonal containers (`surface-container-low` / `surface-container`) avoid nested card-in-card boxes and decorative borders.
- **Icons**: Official Google Material Symbols Outlined keeps iconography consistent with MD3 without generic library chrome or emojis.
