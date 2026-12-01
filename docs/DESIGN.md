# Frontend design

Pages share a 650px column with 72px top spacing and a skip link. Home shows the avatar, yearly article lists, dates and visibility pills. The avatar supplies icons; the footer links socials, RSS and source.

Reading/editing hides language and account controls. The owner expander reveals navigation, creation and account controls; Return sits above the title on phones; previous/next links end articles. From 68rem, fixed rails sit centred in each gutter: the left rail holds Return at title height and a mid-height outline of dense h2/h3 title-length bars that expand into 24px labels on hover or focus, marking the current section; the right rail stacks share, edit, theme and back-to-top. Narrower screens keep those actions beside the title, hide the outline, and float back-to-top bottom-right; back-to-top appears after one viewport of scrolling. Icons have labels; clipboard results use toasts.

Editors open in Markdown source with read-only Milkdown Preview. Metadata controls measure 32px; writing areas use at least 448px or 65svh, 14px desktop/16px phone text and 1.5 line spacing. Source resizes vertically; preview tables scroll internally.

Silver/slate blue/matcha/amber, with a near-black dark theme, support 16px/1.8 reading with Geist, Geist Mono and Lora. Diagrams wrap labels; tables scroll by keyboard. At ≤720px, table labels/URLs wrap, and search focus has no glow. Code wraps with top-right copy. Annotation arrows follow highlights. Emoji: 2rem; stickers: ≤6rem. Markdown images load lazily without referrers. A single standalone image sits in a rounded bordered figure (≤26rem tall); 2–4 consecutive images share a 16:9 grid (three puts the first on the left), 5+ form a square three-column grid ≤30rem wide whose ninth cell shows +N. Grids hide captions; any image opens a full-screen dialog lightbox with captions, previous/next, arrow keys and Escape. Blurred images reveal on click and stay out of the lightbox until revealed. Mermaid takes its palette from theme tokens and re-renders on theme changes. Callouts take type colours from theme tokens; notice/info is a tinted banner, and foldable callouts collapse behind their title.

Tweet cards isolate component styles from prose, stay within 32rem, and use theme tokens, author headers, readable text, media and dates. Images keep aspect ratios, a single image stops at 22rem tall; videos play on demand.

Verify through the [frontend specification](../.agents/specs/frontend.md).
