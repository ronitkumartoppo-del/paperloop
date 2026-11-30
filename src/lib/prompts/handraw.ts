// Layouts and colour names adapted from handraw-style by yang0
// https://github.com/yang0/handraw-style (MIT License with Attribution Requirement).
// Credit to the original author must stay visible (see STONES.md and the in-app credit).
// Changes: kept the Social Card, Infographic and E-commerce layouts and the 36 colours; removed platform-specific
// wording. Generated file: re-run the extraction instead of editing by hand.

export type HandrawLayout = { id: string; group: "social" | "infographic" | "ecommerce"; name: string; prompt: string };
export type HandrawColor = { id: string; name: string };

export const HANDRAW_CREDIT = { author: "yang0", url: "https://github.com/yang0/handraw-style" };

export const LAYOUTS: HandrawLayout[] = [
  {
    "id": "SC-001",
    "group": "social",
    "name": "Text-Above-Image Social Card",
    "prompt": "Social-media card. Use a text-above-image layout: place the theme copy and concise supporting text in the upper section, with a complete primary or scene illustration below. Keep a clear top-to-bottom reading order, let the text and image relate naturally, and keep the overall composition simple."
  },
  {
    "id": "SC-002",
    "group": "social",
    "name": "Text-Dominant Bottom-Graphic Card",
    "prompt": "Social-media card. Layout: text is the visual focal point; a simple graphic at the bottom plays a supporting role, with generous separation between text and image. Solid-color background, ample negative space, and a simple composition."
  },
  {
    "id": "SC-003",
    "group": "social",
    "name": "Two-Panel Stacked Card",
    "prompt": "Social-media card. Layout: no separate headline; create from the theme. Two framed panels stacked vertically; each panel has one line of text above an illustration, with no hard text-image division. Solid-color background, generous negative space, highly simplified characters, and a simple composition."
  },
  {
    "id": "SC-004",
    "group": "social",
    "name": "Two-Panel Split Section Card",
    "prompt": "Social-media card. Layout: no separate headline; create from the theme. Two framed panels stacked vertically; every panel has an image area and a text area. The text area may sit above, left, or right of the image and contains concise copy without excessive expansion. Solid-color background, generous negative space, highly simplified characters, and a simple composition."
  },
  {
    "id": "SC-005",
    "group": "social",
    "name": "Thought-Bubble Character Card",
    "prompt": "Social-media card. Layout: no separate headline; the visual focus is a thought-bubble text based on the theme, with a thinking IP character placed in the lower-left or lower-right. Keep the composition simple with generous negative space."
  },
  {
    "id": "SC-006",
    "group": "social",
    "name": "Three-Tier Headline Graphic Card",
    "prompt": "Social-media card. Use a three-level layout: place the main headline in the upper section, a small simple supporting illustration in the middle, and a secondary headline in the lower section. Use a solid-color background, generous negative space, and a simple overall composition."
  },
  {
    "id": "SC-007",
    "group": "social",
    "name": "Quote Keyword Typography Card",
    "prompt": "Text-led social-media card. Layout: place a prominent opening quotation mark in the upper-left, present the theme copy in the center with key words emphasized, and add an underline in the lower-right. An emoji may appear at the end of the sentence, sized to match the text. Keep the composition simple and typography-led."
  },
  {
    "id": "SC-008",
    "group": "social",
    "name": "Image-Above-Text Whitespace Card",
    "prompt": "Social-media card. Use an image-above-text layout, with a highly simplified character or scene illustration above and the theme copy below. Do not add a visible boundary between the image and text; let them flow together naturally. Use a solid-color background, generous negative space, and a simple overall composition."
  },
  {
    "id": "SC-009",
    "group": "social",
    "name": "Centered Text Corner Graphic Card",
    "prompt": "Text-led social-media card. Layout: make the theme text the visual focus and center it in the composition; place a small simple illustration in the lower-right corner as supporting content without competing with the text. Keep the overall composition simple."
  },
  {
    "id": "SC-010",
    "group": "social",
    "name": "Two-Panel List & Graphic Card",
    "prompt": "Social-media card. Layout: create two stacked framed panels based on the theme, without a separate overall headline. Each panel contains a one-line heading, a concise two- or three-line list, and a simple supporting illustration. Keep the copy brief without over-expanding it, avoid a visible boundary between text and image, use a solid-color background with generous negative space, simplify the characters, and keep the composition simple."
  },
  {
    "id": "SC-011",
    "group": "social",
    "name": "Central Hero Multi-Scene Card",
    "prompt": "Social-media card. Layout: include a main headline, place one primary illustration in the center, surround it with 3–5 simple information illustrations that match the subject, and add 2–3 brief annotations about the subject. Use a solid-color background, generous negative space, highly simplified characters, and a simple overall composition."
  },
  {
    "id": "SC-012",
    "group": "social",
    "name": "Center Title Top-Bottom Icon Card",
    "prompt": "Social-media card. Layout: center the headline vertically, arrange two neat rows of icons above it, and arrange two more neat rows of icons below it to form a balanced structure around the central headline. Keep the icon arrangement clear and the composition simple."
  },
  {
    "id": "SC-014",
    "group": "social",
    "name": "Whitespace-Driven Hero Information Card",
    "prompt": "social-media card with generous negative space. Place a prominent one- or two-line short headline at the top, clearly separated from the main subject area. In the middle and lower area, place one large primary visual occupying most of the composition; it may be centered, left-weighted, or right-weighted rather than locked to one position. Let the primary visual's silhouette, pose, and spatial footprint naturally create several areas of open space. Insert 4–6 smaller information units into those open spaces, each made of a small visual element and extremely short text. Let their positions follow the space left by the primary visual rather than preset columns; do not distribute them evenly around the subject or create regular side-by-side columns. Keep the small units clearly smaller than the primary visual and close to the gaps created by its outline, with varied vertical positions and density. Do not use uniform card frames, regular grids, tables, or obvious divider lines. A very short summary sentence may appear at the bottom as a closing element. Prioritize the main visual, let whitespace drive the placement, and weave information into the composition so it reads as one complete scene rather than assembled modules."
  },
  {
    "id": "SC-015",
    "group": "social",
    "name": "Two-Tier Progressive Short-Phrase Card",
    "prompt": "Social-media card. Use a two-section vertical structure with two similarly sized content areas separated by clear spacing or a subtle divider. Give both sections a consistent visual language and related internal structure so they express contrast, before-and-after, a turn, or progression. Each section begins with a prominent core short phrase as the first visual level and includes one clearly large primary visual, creating an asymmetrical horizontal or diagonal balance with the phrase; adjust the visual's position according to whitespace and overall weight. Place concise two- to four-line supporting text in the remaining space, without making it a separate card or regular list. Keep the two sections similar in visual weight and reading rhythm without mirroring them exactly; vary the title position, visual direction, or whitespace distribution slightly. The second section may include a very short transition, contrast word, or relationship cue. Emphasize “two stacked sections + large short phrases + one primary visual per section + limited supporting copy.” Avoid complex infographics, dense text, regular grids, and excessive decoration; preserve generous negative space, clear hierarchy, and fast mobile reading."
  },
  {
    "id": "SC-016",
    "group": "social",
    "name": "Minimalist Big-Type Accent Card",
    "prompt": "Social-media card. Use an extremely minimal, spacious layout with a short piece of large typography as the absolute visual focus. Place the main copy in the upper or upper-middle area, spanning most of the available width and naturally wrapping across two or three lines. Align the text generally to the left without pressing it against the edge, creating a stable block. Make the main copy much larger than every other element with relatively tight line spacing. Emphasize only selected keywords through color, weight, a subtle background mark, or a light accent; do not let multiple words compete for attention. Leave generous space below the copy and place one very small visual accent in the center or slightly to one side as a secondary visual pause, without carrying primary information. The four corners may contain only a few tiny supporting details such as a date, page number, symbol, or decorative dot, all with very low visual weight. Do not use card frames, columns, information lists, or complex text-image combinations. Keep the background simple and emphasize large type, few elements, generous whitespace, and restrained decoration for a light, quiet, fast-to-read social cover."
  },
  {
    "id": "SC-017",
    "group": "social",
    "name": "Freely Annotated Whitespace Card",
    "prompt": "Social-media card. Layout: include a main headline, then distribute label text freely and naturally across the composition to provide brief annotations for the characters, objects, or scene elements. Let the text participate in the overall composition. Preserve generous negative space, use highly simplified characters, minimize decoration and complex sections, and keep the composition clean."
  },
  {
    "id": "SC-018",
    "group": "social",
    "name": "Center Hero Surrounding Info Card",
    "prompt": "Social-media card. Use a central-hero surrounding layout: place two levels of short headlines at the top, with the main headline prominent. Put one large person or object in the center as the absolute visual focus. Distribute 3–6 smaller independent illustrations around it, each accompanied by only an extremely short label or item name. Arrange the small illustrations freely and irregularly, staggered on the left, right, and below the hero rather than in a neat grid, while maintaining visual balance. Preserve generous negative space and clear gaps between the hero, small illustrations, and text to create a hierarchy of “one large subject plus multiple small information points.”"
  },
  {
    "id": "SC-019",
    "group": "social",
    "name": "Central Character Leader-Line Card",
    "prompt": "Social-media card. Use a clear three-level structure of “top headline + large central person + scattered labels on both sides.” Place one prominent short headline at the top in the largest type, centered or slightly left-aligned. Put one complete person in the center as the absolute visual focus; the person should occupy about 60%–75% of the image height, extend from the upper-middle area toward the bottom, and retain a complete silhouette. Distribute 3–5 extremely short labels on both sides, each limited to one line or a short phrase, with brief thin lines, slashes, or leader lines pointing toward nearby parts of the person. Stagger and distribute the labels freely rather than as a regular list, while keeping left-right balance. Leave generous space between the person and text without covering the subject. Preserve a largely empty background and avoid complex graphic blocks, card frames, tables, or extra decoration for immediate mobile readability."
  },
  {
    "id": "SC-020",
    "group": "social",
    "name": "Asymmetric Hero & Group Cluster Card",
    "prompt": "Social-media card. Use an asymmetrical “one large visual plus one group” structure. Place a prominent one- or two-line short headline in a dedicated top title area, clearly separated from the body below. In the middle, place one large primary visual occupying most of the content area and weighted toward one side; concentrate 4–6 much smaller information units in one continuous, compact secondary group on the opposite side. The primary visual may be on the left or right, with the information group mirrored accordingly rather than fixed to one direction. Do not scatter the small units around the hero or across both sides. Arrange them with staggered rows, interleaved columns, or varied density; each unit consists of a small visual element and extremely short text. Let the primary visual occupy about 55%–70% of the middle content area and the information group about 25%–40%, separating them through whitespace rather than divider lines, uniform card frames, tables, or regular grids. A very short summary line may appear at the bottom. Emphasize “one large visual block plus one concentrated small information cluster”: asymmetrical but stable, avoiding radial layouts, all-around placement, even distribution, or scattered elements across the whole canvas."
  },
  {
    "id": "SC-021",
    "group": "social",
    "name": "Adaptive Split Photo-to-Art Social Card",
    "prompt": "Social-media card. Layout: Adaptive split photo-to-art translation layout (SC-021). Supports both direct text-prompt generation (fully synthesized by the image generation model) and image-to-image photo translation.<br>Strictly preserve the original photo's native aspect ratio without stretching; the two panels join at an exact 1:1 area ratio with zero extra borders, autonomously rendering a dramatic cross-medium dialogue between \"Authentic Photography × Stylized Artwork\":<br><br>[Aspect Ratio Driven Split Orientation (Ratio Governed; Never Hardcoded)]:<br>1. Portrait Canvases (e.g. 3:4, 9:16, 1:2 vertical compositions): Defaults to [Top-to-Bottom 1:1 Stacked Split]. Upper panel is photography (50%), lower panel is artistic translation (50%), naturally aligning with vertical mobile scroll flows and downward narrative extension;<br>2. Landscape Canvases (e.g. 16:9, 4:3, 5:2, 21:9, 2.35:1 horizontal compositions): Defaults to [Left-to-Right 1:1 Side-by-Side Split]. Left panel is photography (50%), right panel is artistic translation (50%), matching horizontal reading sequence to create an editorial magazine spread feel with two portrait/square viewports;<br>3. Square (1:1) and Custom Canvases: Adapts based on the subject's gestural momentum and vector lines (vertical movement uses top-to-bottom; horizontal extension uses left-to-right), or follows diagonal tears, or strictly honors user-specified split directions.<br><br>[Authentic Photography Panel (Upper for Portrait / Left for Landscape)]:<br>The image model generates an ultra-realistic photograph matching the theme (or follows the uploaded photo if provided), strictly preserving the original aspect ratio and composition without stretching or distortion. Maintains photographic depth of field, natural lighting, authentic skin/fur textures, and snapshot atmosphere without illustration redraws, establishing the realistic baseline.<br><br>[Artistic Translation Panel (Lower for Portrait / Right for Landscape) — Radical De-Photorealism & 7 Playstyles]:<br>1. Radical De-Photorealism & Style Redraw (Strictly NOT a Photo Filter):<br>The translated panel must form a dramatic cross-medium contrast with the photography panel! Strictly avoid slapping filters, grain, or shading onto the photo's 3D anatomy. Extract only the subject's iconic facial features, posture, and scene contours, redrawing them entirely from scratch in the chosen artistic style as pure 2D hand-drawn illustration with maximized stylistic linework, brushwork, and palette fidelity.<br><br>2. Strict Elimination of Environmental Clutter (Generous Negative Space is Essential):<br>Strictly avoid duplicating the photographic background into the translated panel! The translated panel MUST preserve generous, clean negative space and breathing margins (40%–80%) around all four outer edges on warm ivory paper ground. Hero subjects and typography must breathe inward, strictly never touching borders.<br><br>3. Seven Core Translation Playstyles (Singular Deterministic Instruction + Choice Menu):<br>When the user does not specify a type, the AI selects the most harmonious type or rotates deterministically, emitting a singular instruction, and appends the 7 selectable types list at the end for interactive choice:<br>- [Type 01: Visual Anchor Continuation]: The two halves read as one connected scene! A distinct physical anchor in the photo (water, road, light, hair, gesture, branches) crosses the seam and flows continuously into the warm ivory drawn world, inventing a playful storybook event with 0–3 tiny black line figures;<br>- [Type 02: Torn-Paper Second World]: The seam uses an irregular torn-paper edge. Crossing into the Second World alters physical rules (water becomes foldable cloth, light becomes handheld object, shadows become climbable steps), with warm ivory paper, minimal black lines, and restrained photo cutouts;<br>- [Type 03: Boundary Break / Out-of-Bounds]: Subject is mostly framed inside a single geometric color block, with iconic parts (head, limbs, branches) naturally breaking out past the borders to create spatial penetration;<br>- [Type 04: Miniature Diorama / Floating Island]: Subject is drastically scaled down to 10%–25% as a delicate paper-relief vignette resting on a gestural ribbon or pedestal, surrounded by vast serene negative space;<br>- [Type 05: Memory Knolling / Fragment Collage]: Main subject centered alongside 3–6 deconstructed memory stickers/artifacts with NO. index tags and breathing gaps;<br>- [Type 06: Classic Suspended / Grounded Hero]: Balanced scale (40%–55%), anchored solely by a single gestural ground friction line;<br>- [Type 07: Gestalt Positive-Negative Interlock]: Highly stylized silhouette interlocked with background negative forms.<br><br>4. Editorial Micro-Typography in Negative Space:<br>Embed subtle editorial typography (hand-lettered title, relaxed 4–8 word handwritten English caption, or index tags) within open negative space.<br><br>[Interactive Choice Output Requirement]:<br>Whenever emitting an SC-021 prompt, the AI MUST append an interactive menu of all 7 selectable types with IDs at the end of the response (e.g. `Currently using [Type 01: Visual Anchor Continuation]. To switch, reply with type ID: 01 Continuation / 02 Second World / 03 Boundary Break / 04 Diorama / 05 Knolling / 06 Grounded Hero / 07 Interlock`), giving users instant one-click switching freedom."
  },
  {
    "id": "SC-022",
    "group": "social",
    "name": "Name-to-Four-Signature Showcase Card",
    "prompt": "[Chinese Name]: {e.g., Tang Bohu}<br>[Name Pinyin]: {e.g., TANG BOHU}<br>[Top Background Color]: {e.g., Deep Cobalt Blue}<br>[Aspect Ratio]: 9:16<br><br>Render the input [Chinese Name] into a vertical design presentation titled \"Name to Four Signature Concepts\".<br><br>## 1. Overall Layout<br><br>Aspect ratio: 9:16 vertical poster layout.<br><br>The top ~40% of the canvas presents the original source name.<br><br>The bottom ~60% of the canvas presents four distinct signature design concepts created for the exact same name.<br><br>---<br><br>## 2. Top Name Header Area<br><br>The top section uses [Top Background Color].<br><br>Small header text centered near the very top:<br><br>NAME TO SIGNATURE<br><br>The center of the top section features [Chinese Name].<br><br>The name must strictly use clean, standard printed typography (serif or sans-serif)—no handwriting, cursive ligatures, artistic distortion, or signature fonts—to clearly establish the original baseline name.<br><br>Directly beneath the Chinese name, display:<br><br>[Name Pinyin]<br><br>The name pinyin must be rendered in clean uppercase Latin letters.<br><br>No additional copy, logos, numbers, or graphics in the top area.<br><br>---<br><br>## 3. Bottom Signature Grid Area<br><br>The bottom area is divided into a 2×2 four-quadrant grid.<br><br>Use thin, subtle dashed dividing lines horizontally and vertically; no outer framing border.<br><br>The four quadrants display four signature design concepts for the exact same [Chinese Name]:<br><br>Top-left: 飘逸 (Flowing / Elegant)<br>Top-right: 锋势 (Sharp / Dynamic)<br>Bottom-left: 回环 (Looping / Enclosing)<br>Bottom-right: 极简 (Minimalist / Symbolic)<br><br>Each quadrant contains strictly:<br>1. One prominent, large-scale signature design<br>2. One small-sized style name label underneath<br><br>All four signatures must be derived from the exact same [Chinese Name], but must never be mere slight variations of the same handwriting.<br><br>Permitted transformations on the name:<br>Stroke omission, stroke merging, cursive ligatures, shared strokes, compression, elongation, abbreviation, deconstruction, recombination, and symbolization.<br><br>It is NOT required for every Chinese character to remain fully legible.<br>The key objective is to preserve partial structural identity of the name while establishing four fundamentally distinct signature structural skeletons.<br><br>---<br><br>## 4. Four Signature Gestural Styles<br><br>### 1. 飘逸 (Flowing / Elegant)<br><br>Overall horizontal expansive posture.<br>The name characters are highly compressed and continuously joined with shared strokes across characters.<br>Dominated by fluid continuous curves with smooth gestural momentum.<br>May utilize one or two sweeping long strokes that unify the entire signature.<br>Allows an extended horizontal trailing flourish.<br>Structural emphasis:<br>Long strokes, fluid curves, continuous ligatures, expansive rhythm, dynamic flow.<br>Minimize sharp angles and abrupt hard turns.<br><br>---<br><br>### 2. 锋势 (Sharp / Dynamic)<br><br>Pronounced rightward thrust and forward momentum.<br>Heavily utilizes:<br>Diagonal slashes, acute angles, tall vertical strokes, rapid cutting strokes, and brisk geometric angular folds.<br>Name characters can be highly compressed, retaining only core skeleton strokes.<br>The entire signature may lean noticeably to the right.<br>Primary strokes form bold upward slashes, downward cuts, and diagonal interlocks.<br>Minimize large circular curves and soft loops.<br>Structural emphasis:<br>Diagonal thrust, acute angles, swift cutting lines, speed, and sharp tension.<br><br>---<br><br>### 3. 回环 (Looping / Enclosing)<br><br>Built around one or more large enclosing loops as the primary signature gesture.<br>May incorporate:<br>Open rings, elliptical loops, grand S-curves, continuous whirling lines, and protective surrounding structures.<br>The compressed primary strokes of the name are nestled inside the loops or pierced by the sweeping loop trajectory.<br>The final finishing stroke may break free of the main body with an expressive outward trail.<br>Loops must not look mechanically circular; preserve the organic asymmetry of natural swift calligraphy.<br>Structural emphasis:<br>Whirling loops, enclosure, penetration, continuous curves, large-scale gestures.<br><br>---<br><br>### 4. 极简 (Minimalist / Symbolic)<br><br>Does NOT write out the entire name.<br>Extracts only ~4–6 most recognizable structural strokes from [Chinese Name], such as:<br>A long horizontal bar, a dominant vertical, an angular fold, a swift diagonal, a slash/press stroke, or an anchor dot.<br>Recombines them into an ultra-clean, modernized personal signature mark / monogram.<br>Permits radical omission of conventional character anatomy.<br>Stroke count is drastically fewer than the other three concepts.<br>Avoid decorative geometric graphics unrelated to the name.<br>Structural emphasis:<br>Few strokes, generous breathing whitespace, bold essential skeleton, high symbolic abstraction.<br><br>---<br><br>## 5. Differentiation Control<br><br>The four concepts must exhibit striking, undeniable structural differences across:<br>- Stroke density and stroke count<br>- Horizontal vs. diagonal directional momentum<br>- Curve-to-straight line ratio<br>- Presence vs. absence of large enclosing loops<br>- Degree of name legibility vs. radical abbreviation<br>- Center of visual gravity<br>- Ligature connection logic<br>- Terminal flourish direction<br>- Overall silhouette profile<br><br>The four designs must not simply be one signature with four different tail endings.<br>They must establish four distinct structural philosophies:<br>Flowing: Long curves + continuous ligatures<br>Sharp: Diagonals + acute angles + decisive directional thrust<br>Looping: Monumental curves + enclosing loop architecture<br>Minimalist: Sparse core strokes + radical symbolic abstraction<br><br>Final image strictly retains only the name, pinyin, four signatures, and four style labels; no extraneous decorative elements."
  },
  {
    "id": "SC-023",
    "group": "social",
    "name": "Representative Scenario Knowledge Cover Card",
    "prompt": "Adopt a vertical 4:5 knowledge cover layout, referencing a composition where a bold headline dominates the top, characters surround compactly below, and storytelling scenes interweave naturally.<br>The top third is dedicated to a prominent main headline split into two to three lines, with key numbers and important keywords noticeably enlarged, accented locally with hand-drawn color blocks for striking visual impact. Only retain the main headline; no other explanatory or body text should appear.<br>Beneath the title, arrange 4 to 6 highly representative vignettes featuring characters as the primary visual elements, minimizing sprawling environments and complex backgrounds. Characters use an interleaved mix of half-body, close-up, and partial full-body framings; position the largest core hero in the lower-center, with other characters arranged around the left, right, and bottom. Create natural foreground-background overlapping, scale contrasts, and interactive gestures between characters to form a tight yet uncrowded ensemble composition.<br>Each vignette conveys a distinct information point, quickly communicating meaning through exaggerated facial expressions, dynamic body language, and minimal key props. Do not use comic panel frames, rigid grid cuts, or fully isolated scenes; allow characters and props to subtly overlap or partially extend beyond the edges, reinforcing the unified feel of a comic cover.<br>Maintain a cohesive background across the entire canvas with a clean, distraction-free headline area. Connect vignettes through natural breathing space and subtle hand-drawn dynamic action lines rather than rigid divider lines. Deliver an overall layout featuring an impactful top headline, richly concentrated characters below, and an unmistakably clear visual focal point."
  },
  {
    "id": "SC-024",
    "group": "social",
    "name": "Text-Above-Image Whitespace Card",
    "prompt": "Social-media card. Use a text-above-image layout, with a highly simplified character or scene illustration below and the theme copy above. Do not include a prominent headline or title. Do not add a visible boundary between the image and text; let them flow together naturally. Use a solid-color background, generous negative space, and a simple overall composition."
  },
  {
    "id": "SC-025",
    "group": "social",
    "name": "Comic Dialogue Social Card",
    "prompt": "Social-media card. Text-above-image layout with multiple bubble-style text callouts, no visible boundary between image and text."
  },
  {
    "id": "IG-001",
    "group": "infographic",
    "name": "Pyramid Hierarchy Icon Infographic",
    "prompt": "infographic. Layout: place a clear headline at the top, use a tiered pyramid diagram as the main structure, and include multiple labeled icons in each tier to communicate the relationships between information layers clearly."
  },
  {
    "id": "IG-002",
    "group": "infographic",
    "name": "Central Hero Callout Infographic",
    "prompt": "infographic. Layout: place the main illustration in the center, surround it with multiple labeled annotations connected by leader lines, and point each line to a specific part of the subject for clear structural or detail explanations."
  },
  {
    "id": "IG-003",
    "group": "infographic",
    "name": "Multi-Row Left-Text Right-Image Infographic",
    "prompt": "infographic. Highly versatile multi-row text-and-image structure. Layout: place a prominent headline area at the top (can include main title, subtitle, date/tag, or category slogan). The main body consists of multiple vertically stacked, uniformly spaced item rows (typically 3–5 tiers). Each row uses a consistent side-by-side structure with text information on the left (timestamp, subhead, tags, descriptive bullets) and the corresponding illustration or photo on the right, maintaining neat horizontal alignment across all rows. The bottom section can include summary notes, practical tips, or a brief closing remark. This layout is broadly versatile, seamlessly supporting daily travel itineraries, timeline routes, catalog overviews, curated lists, step-by-step processes, as well as multi-item comparisons."
  },
  {
    "id": "IG-004",
    "group": "infographic",
    "name": "Two-Column Multi-Row Comparison",
    "prompt": "infographic. Layout: place a main headline at the top, then organize the comparison into two side-by-side columns. Each column contains multiple corresponding rows; keep the columns clear and the rows aligned to emphasize item-by-item differences between the two subjects."
  },
  {
    "id": "IG-005",
    "group": "infographic",
    "name": "Hero Visual Catalog Infographic",
    "prompt": "infographic. Use a vertical structure of “oversized headline at the top + large structural hero visual in the middle + catalog-like classification units at the bottom.” Place one prominent headline across a dedicated top title area, clearly larger than all other text, with clear spacing before the content below. Place one large, complete hero visual across most of the middle area as the core of the card; the hero visual may contain several internal regions and short labels embedded directly within it, integrating text with the visual instead of adding external callouts. Arrange multiple smaller independent visual units below in a regular but breathable multi-column layout. Each unit consists of a small visual with a short label underneath; keep sizes consistent and horizontal and vertical spacing stable to create the scanning rhythm of an atlas, directory, or category display. The smaller units may be numerous but must remain clearly subordinate to the central hero visual. Avoid complex card frames and establish order through whitespace, alignment, and repeated structure. The reading order is top headline → central whole structure → lower detailed categories; avoid side-by-side columns, excessive decoration, and irregular collage."
  },
  {
    "id": "IG-006",
    "group": "infographic",
    "name": "Multi-Tier Headline Icon Comparison",
    "prompt": "infographic. Layout: include a main headline, then organize the body into multiple tiers. Place the tier title on the left of each tier and arrange multiple labeled icons neatly on the right to present comparisons between levels. Use a solid-color background, generous negative space, and a simple overall composition."
  },
  {
    "id": "IG-007",
    "group": "infographic",
    "name": "Bold Headline Tag Cards",
    "prompt": "infographic. Layout: bold headline, multiple small labeled illustrations, one short line at the bottom, solid-color background, no frame, and generous negative space."
  },
  {
    "id": "IG-008",
    "group": "infographic",
    "name": "Multi-Path Process Step Flow",
    "prompt": "infographic. Layout: include a main headline and build the body as a process-step diagram. The sequence may use a horizontal, vertical, S-shaped, or another clearly readable path layout. Each step contains only one small illustration and one concise sentence, connected through direction, order, or light guidance. Preserve generous negative space and avoid complex decoration or excessive text."
  },
  {
    "id": "IG-009",
    "group": "infographic",
    "name": "Timeline Milestone Infographic",
    "prompt": "infographic. Layout: include a main headline and build the body as a timeline, with one clear main axis connecting multiple nodes. The timeline may run horizontally or vertically. Each node contains one small illustration, a time marker, and one concise sentence. Keep the sequence clear and the hierarchy legible, preserve generous negative space, and avoid complex decoration or excessive text."
  },
  {
    "id": "IG-010",
    "group": "infographic",
    "name": "Stage Progression Infographic",
    "prompt": "infographic. Layout: stage progression, emphasizing changes in level and advancement from lower to higher stages rather than chronological order. Place a short, prominent headline at the top. Use stairs, an ascending arrow, or a clear hierarchical structure to make the direction of progression immediately readable. Pair each stage with a simple small illustration, a level name, and a brief description. Keep the hierarchy clear and the wording concise. Preserve generous negative space, comfortable spacing between stages, and a simple composition."
  },
  {
    "id": "IG-011",
    "group": "infographic",
    "name": "Before & After Comparison Infographic",
    "prompt": "infographic. Layout: Before / After comparison, with the change between the two states as the absolute visual focus. Organize the composition into two primary areas, arranged either side by side or one above the other. Place only an arrow, a date, or very limited explanatory text between them to show the direction of change. Give both Before and After a complete main visual that can be compared directly, and keep labels and wording concise. Preserve generous negative space and avoid complex decoration or excessive supporting information."
  },
  {
    "id": "IG-012",
    "group": "infographic",
    "name": "Layered Hierarchy Infographic",
    "prompt": "infographic. Layout: layered structure, organizing information around an inherent hierarchy such as top-middle-bottom, inner-middle-outer, surface-deep, or a multi-level structure from foundation to core. Include a clear main headline. Use nested layers, stacked sections, or a bottom-to-top structure to present the hierarchy; each layer may include a concise name, short sentence, or small illustration. Keep the order and reading relationship clear, preserve generous negative space, and avoid complex decoration, dense text, or unrelated modules."
  },
  {
    "id": "IG-013",
    "group": "infographic",
    "name": "Conversion Funnel Infographic",
    "prompt": "infographic. Layout: funnel-shaped, wide at the top and narrow at the bottom, using progressively narrowing layers to show a process from broad entry, filtering, and conversion to elimination and focused retention. Include a clear main headline. Give each funnel layer a concise stage name, short sentence, or small illustration, emphasizing that the people, objects, or scope become smaller while the focus becomes stronger. Keep the hierarchy clear, preserve generous negative space, and avoid complex decoration or excessive text."
  },
  {
    "id": "IG-014",
    "group": "infographic",
    "name": "Four-Quadrant Matrix Infographic",
    "prompt": "infographic. Layout: matrix type, using two perpendicular axes to divide the content into four quadrants, preferably as a clear and readable 2×2 structure. Include a main headline and label the horizontal axis, vertical axis, and the meaning of both ends. Place one thematic unit in each quadrant, with a concise title, small illustration, and limited explanation. Keep the four areas aligned, evenly spaced, and easy to compare. Preserve generous negative space and avoid complex decoration or excessive text."
  },
  {
    "id": "IG-015",
    "group": "infographic",
    "name": "Coordinate Scatter Plot Infographic",
    "prompt": "infographic. Layout: coordinate scatter type, placing multiple different objects within a clear coordinate space and using their positions along the horizontal and vertical axes to express categories, tendencies, or relationships. Include a main headline and clearly label both axes and the meaning of their ends. Represent each object with a simple small illustration, name, and limited explanation; make the positions distinctive and easy to compare. Preserve generous negative space around the coordinate area and avoid complex decoration or excessive text."
  },
  {
    "id": "IG-016",
    "group": "infographic",
    "name": "Categorical Tree Hierarchy Infographic",
    "prompt": "infographic. Layout: category tree or hierarchy tree, beginning with one core category or root node and branching downward into several major subcategories, then continuing into more detailed child or terminal nodes. Include a clear main headline. Place the root at the top or upper center, and use connecting lines to show parent-child relationships and branch paths. Give each node a concise name or minimal explanation; the hierarchy depth, branch order, and reading path must remain clear. Keep appropriate negative space and avoid excessive decoration or unrelated information."
  },
  {
    "id": "IG-017",
    "group": "infographic",
    "name": "Mind Map Radial Infographic",
    "prompt": "infographic. Layout: mind-map type, with one central topic as the core node and multiple branches extending outward. Each branch contains concise labels or small icons, clearly expressing the hierarchy from the center to subtopics. Avoid rigid tables and dense text; use natural curved connectors, generous negative space, and simplified characters to create a clear reading path."
  },
  {
    "id": "IG-018",
    "group": "infographic",
    "name": "Relationship Network Infographic",
    "prompt": "infographic. Layout: relationship network, with multiple objects distributed across the canvas and connectors of varied color or weight showing collaboration, influence, dependency, or association. A weak center is acceptable and nodes do not need to be evenly distributed. Keep labels concise, preserve generous negative space, and avoid dense tables or explanations."
  },
  {
    "id": "IG-019",
    "group": "infographic",
    "name": "Closed-Loop Cycle Infographic",
    "prompt": "infographic. Layout: closed-loop cycle, with several stages arranged in a circular path and connected by continuous arrows. Emphasize repetition, feedback, and iteration rather than a one-way beginning-to-end process. Keep a title or key conclusion in the center, pair nodes with small visuals and short phrases, and preserve clear negative space."
  },
  {
    "id": "IG-020",
    "group": "infographic",
    "name": "Narrative Route Map Infographic",
    "prompt": "infographic. Layout: path-map type, with one winding or game-map-like route crossing the canvas and several numbered nodes, locations, or stages along it. Pair each node with a small visual and one short explanation, using arrows, dashed lines, or signposts to show direction. It does not need to be a real map; emphasize the route and node relationships while preserving generous negative space."
  },
  {
    "id": "IG-021",
    "group": "infographic",
    "name": "Geographic Map with Annotations",
    "prompt": "infographic. Layout: real map with annotations, using an authentic map outline, streets, waterways, or regional relationships as the main visual. Place location markers, very short explanations, and a few small icons on the map. Keep annotations away from important features, maintain clear hierarchy, and use a simple legend rather than a dense list."
  },
  {
    "id": "IG-022",
    "group": "infographic",
    "name": "Big Number Stat Highlight Infographic",
    "prompt": "infographic. Layout: oversized-number type, using one or more huge numbers as the absolute visual focus. Surround them only with very short explanations, units, or object names. Let the numbers occupy the main area with strong impact, subordinate all other elements, keep the background generously empty, and avoid complex charts."
  },
  {
    "id": "IG-023",
    "group": "infographic",
    "name": "Leaderboard Ranking Infographic",
    "prompt": "infographic. Layout: ranking type, arranging objects in an explicit order such as 1, 2, 3, 4, and 5. Pair each object with a small visual, a name, and one core metric. Use a vertical ranking, podium, or staggered tiered structure, emphasizing rank differences and the leading entry rather than making a generic unordered list."
  },
  {
    "id": "IG-024",
    "group": "infographic",
    "name": "Part-to-Whole Composition Infographic",
    "prompt": "infographic. Layout: part-to-whole composition, using a donut chart, pie chart, 100-person icons, or area blocks to show how much each part contributes to the whole. Include a clear legend and only a few percentage labels. Make the main chart dominant, keep explanations short, distinguish colors clearly, and avoid too many metrics."
  },
  {
    "id": "IG-025",
    "group": "infographic",
    "name": "Scale Comparison Infographic",
    "prompt": "infographic. Layout: scale comparison, arranging multiple objects from small to large according to real or relative size so that visual scale itself communicates the comparison. Keep objects highly simplified, add only very short names or stage labels, and use a baseline, arrow, or a few marks to reinforce progression. Keep the composition simple with generous negative space."
  },
  {
    "id": "IG-026",
    "group": "infographic",
    "name": "Exploded Assembly View Infographic",
    "prompt": "infographic. Layout: exploded-view type, with one complete object as the main subject and multiple parts separated and expanded around it. Use leader lines to identify each component and explain its purpose or compositional relationship. Emphasize what the object is made of rather than making a generic annotation diagram. Keep characters highly simplified, the composition simple, and the negative space generous."
  },
  {
    "id": "IG-027",
    "group": "infographic",
    "name": "Cutaway Sectional View Infographic",
    "prompt": "infographic. Layout: sectional or cutaway type, slicing an integrated building or object open to reveal its interior spaces, floors, and functional zones. Let the cutaway be the dominant visual, with only a few floor labels or very short notes alongside it. Keep the cut edge and internal structure fully readable, simplify characters, and preserve generous negative space."
  },
  {
    "id": "IG-028",
    "group": "infographic",
    "name": "Continuous Scene Panoramic Infographic",
    "prompt": "infographic. Layout: continuous-scene type, with the entire image forming one connected spatial or temporal scene and multiple information nodes naturally embedded in paths, people, buildings, and props. Do not split it into cards or a rigid grid; connect information through the scene itself, simplify characters, keep the composition clean, and preserve broad areas of sky, ground, or background negative space."
  },
  {
    "id": "IG-029",
    "group": "infographic",
    "name": "Character Ensemble Label Infographic",
    "prompt": "infographic. Layout: character group with labels, using multiple characters in free positions rather than a rigid grid. Pair each character with one short label or very brief explanation, keeping clear spacing and visual balance. Use posture, props, and size differences to distinguish them. Keep characters highly simplified, leave the background generously empty, and avoid complex decoration."
  },
  {
    "id": "IG-030",
    "group": "infographic",
    "name": "Core Hero Knowledge Map Infographic",
    "prompt": "Place one large core illustration occupying the main visual area as the primary subject. Distribute several clearly smaller visual units around it, with each unit paired with a very short label, name, or explanation. Let the smaller units form knowledge relationships around the core topic without requiring a rigid grid or perfectly even distribution. Use negative space, position, and light connections to express the overall relationship. Keep characters highly simplified, use a simple composition, and preserve generous negative space."
  },
  {
    "id": "IG-031",
    "group": "infographic",
    "name": "Encyclopedic Specimen Information Card",
    "prompt": "infographic. Layout: Encyclopedic information card. Structured in three tiers: \"top primary specimen display zone + middle asymmetrical multi-module information zone + bottom source reference zone\". The top is centered around a primary visual object/specimen, accompanied by the main title, scientific name/subtitle, classification tags, and concise foundational details. The middle section organizes 6–10 information modules through hairline grids, coordinate systems, and golden-ratio compositions, integrating subheadings, short paragraphs, diagrams, comparative charts, data bars, maps, and timelines into a well-ordered, generous typographic balance. The bottom contains an understated numbering, footnote, or reference citation area, presenting a rational design aesthetic combining herbarium archival sheets with contemporary museum exhibition boards."
  },
  {
    "id": "IG-032",
    "group": "infographic",
    "name": "Hand-Drawn Editorial Knowledge Infographic",
    "prompt": "infographic. Layout: Hand-drawn editorial knowledge infographic. Structured as \"top oversized headline + central prominent hero visual + surrounding numbered knowledge modules + bottom summary section\". The central hero visual is substantially larger than other elements, serving as the dominant visual focal point. 4 to 8 knowledge modules surround the core illustration naturally, each bearing a prominent numbered badge (such as 01, 02, 03, 04) to establish a clear reading sequence and list structure. Each numbered module contains a concise title, brief explanation, and miniature visual breakdown (such as mini-scene illustrations, icons, comparisons, process flows, thought bubbles, or mini comic panels). Modules flow organically around the core visual rather than adhering to a rigid grid, connected flexibly by arrows, tags, speech bubbles, and handwritten notes. The bottom features a concluding one-line takeaway, keywords, or checklist. The overall composition merges magazine editorial illustration, knowledge infographic diagramming, and light comic narrative into a lively hand-drawn aesthetic. Keep characters highly simplified, use a concise composition, and preserve generous negative space."
  },
  {
    "id": "IG-033",
    "group": "infographic",
    "name": "High-Density Handout Analytical Infographic",
    "prompt": "infographic. Layout: High-density handout analytical infographic. A single-page, high-density structured study handout layout following a clear \"overview, breakdown, and summary\" visual hierarchy. The top features a prominent main header bar paired with a core key takeaways/overview panel. The middle section serves as the core analytical body, composed of multiple sequentially numbered modular cards featuring subheadings, bullet points, formula containers, and localized diagrammatic explanations, flexibly interspersed with structured table containers, step-by-step procedure sequences, and flowchart/decision-tree connection zones to create an engaging visual rhythm across varied block sizes. The bottom anchors the page with full-width key conclusion and warning/error-alert callout sections, complemented by marginal annotations and compact corner callout boxes. The layout follows a strict top-to-bottom, left-to-right reading order with distinct container boundaries and structured card frames; avoids single-focal-point poster composition, avoids rigid equal grids, and strictly excludes decorative imagery outside essential informational diagrams."
  },
  {
    "id": "IG-034",
    "group": "infographic",
    "name": "Editorial Isometric Illustrated Map Infographic",
    "prompt": "infographic. Layout: Editorial Isometric Illustrated Map Infographic. A vertical long-format composition featuring a continuously unfolding isometric miniature world as the core visual subject. The main visual resembles a vertically growing miniature city, theme park, or fantasy industrial park, composed of multiple independent scene nodes varying noticeably in scale and form. The entire isometric world is centered in the canvas without filling the edges, reserving ample clean background and breathing room around the perimeter. Scene nodes are not arranged in a rigid grid or divided into uniform process modules; instead, architecture, facilities, shops, workshops, vehicles, and quirky contraptions are arranged irregularly, linked via roads, vehicles, conveyor structures, spatial orientation, and visual flow lines. The composition emphasizes \"a complete world map\" rather than a step-by-step flowchart; procedural relations may exist, but are seamlessly woven into spatial storytelling without prominent oversized arrows. Core nodes are visibly enlarged while secondary nodes are scaled down, with occasional exaggerated landmarks, billboards, monumental contraptions, or giant whimsical props creating visual rhythm and humor. Text does not cover the canvas: title, numbers, brief descriptions, small legends, and localized annotations are placed in the surrounding negative space with subtle connections to nearby scenes, avoiding bulky white cards, uniform callout boxes, rigid chapter headers, and dense spec sheets. The entire piece adopts a minimalist 2D isometric line-illustration aesthetic: secondary color A fine outlines, secondary color B architectural bodies, primary color background with restrained accent fills, strictly confined to a three-color palette with no gradients, realistic textures, or complex lighting. Buildings and machinery are highly abstracted, iconified, and cartoonish rather than technically accurate, filled with tiny characters, animals, vehicles, and humorous interactions to deliver a \"theme park map / magazine editorial map / brand world poster\" aesthetic. Focus: generous whitespace, central continuous isometric world, irregular nodes, high scale contrast, scattered peripheral annotations, engaging narrative. Avoid: edge-to-edge industrial zones, rigid partitions, standard process cards, dense text containers, heavy flowchart arrows, realistic factories, blueprints, uniform node sizes."
  },
  {
    "id": "IG-035",
    "group": "infographic",
    "name": "2.5D Isometric Miniature Scene",
    "prompt": "Layout: 2.5D Isometric Miniature Scene. 2.5D perspective, isometric composition, miniature scene."
  },
  {
    "id": "IG-036",
    "group": "infographic",
    "name": "Maze Detective High-Density Isometric Exploration Infographic",
    "prompt": "Layout: Maze Detective High-Density Isometric Exploration Infographic.<br>1. Isometric Aerial Perspective: Employs an approximate 45-degree angled aerial isometric perspective, clearly exhibiting the rooftops, facades, circulation paths, and internal activity zones of the macro scene while preserving a uniform projection angle to minimize perspective distortion.<br>2. Multi-Level Spatial Layering: Scene elements interleave across multiple elevations. Creates deep spatial dimension via foreground, midground, background, and stepped split-level platforms, interlinking varying heights into a continuous, explorable architectural structure.<br>3. High-Density Micro-Clustered Composition: Localized clusters feature high element density balanced with strategic breathing room; comfortably accommodates numerous figures, architectural structures, props, and vignette events. Elements are densely placed with crisp separation to prevent occlusions or visual chaos, ensuring every section contains captivating content.<br>4. Decentralized Multi-Zone Narrative: The composition comprises multiple interconnected micro-scenes, each possessing an independent theme, character activity, and mini-event. Rather than relying on a single focal anchor, it distributes attention across multiple focal points that collectively assemble into a cohesive macro panorama.<br>5. Continuous Visual Flow Lines: Interconnecting corridors, staircases, ramps, and pathways establish an organic visual guide. Scenes transition seamlessly along routes without rigid panel borders, offering open-ended visual navigation from any entry point.<br>6. Nested Macro-to-Micro Hierarchy: Primary buildings and arterial routes establish the macro spatial framework; medium-scale zones host specific functions and events; micro-scale figures, props, signs, and hidden details furnish the local spaces, creating a structured three-tier hierarchy: Macro Framework — Mid-scale Zone — Micro Detail.<br>7. Global Equilibrium with Local Modulation: Overall visual weight remains balanced without lopsided crowding; localized variations in structural height, spatial volume, character count, and activity density introduce dynamic rhythm, sustaining strict spatial order and zone legibility amidst dense information."
  },
  {
    "id": "IG-037",
    "group": "infographic",
    "name": "High-Detail Isometric Travel Guide Map Infographic",
    "prompt": "High-detail hand-drawn isometric map infographic, aerial bird's-eye view, miniature urban cityscape, rich architectural and street details, vibrant bright colors, unified seasonal atmosphere, clear road networks, travel guide map style, exquisite illustration texture, high-definition details, poster-level visual impact. Annotate and label information based on the theme."
  },
  {
    "id": "IG-038",
    "group": "infographic",
    "name": "Universal Infographic",
    "prompt": "Layout: This is an infographic. Please design the most suitable infographic layout and style based on the theme."
  },
  {
    "id": "EC-001",
    "group": "ecommerce",
    "name": "Single Product Hero Image",
    "prompt": "E-commerce single product hero image. Core task: Clearly present the product at first glance. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Mandatory product identification features: {Summarized based on reference image or data; leave blank if no special requirements}. Render the rest of the visual presentation around \"clear subject, prominent product, immediately understandable at first glance\". Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-002",
    "group": "ecommerce",
    "name": "Multi-Angle Display Image",
    "prompt": "E-commerce multi-angle display image. Core task: Allow users to quickly see the overall product structure and different perspectives. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Angles or structures to emphasize: {Specified by user; if unspecified, determine the most informative angles based on product morphology}. Autonomously arrange the multi-angle composition and visual presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-003",
    "group": "ecommerce",
    "name": "Detail Closeup Image",
    "prompt": "E-commerce detail closeup image. Core task: Highlight the product's most notable local details, craftsmanship, or material texture. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Key details: {Specified by user; if unspecified, extract the most valuable authentic details based on product data}. Autonomously determine the closeup angles, framing, lighting, and texture rendering. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-004",
    "group": "ecommerce",
    "name": "Packaging / Set / Contents Display Image",
    "prompt": "E-commerce packaging, set, and contents display image. Core task: Let users quickly see what is actually included upon purchase—products, packaging, accessories, or bundled items. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product and contents: {Extracted from user input, product list, or reference data; do not invent non-existent accessories or gifts}. Autonomously arrange display composition, hierarchical relations, and visual layout. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-005",
    "group": "ecommerce",
    "name": "Feature Callout Image",
    "prompt": "E-commerce feature callout image. Core task: Quickly communicate the most compelling reasons to buy. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Core selling points: {Prioritize user-provided content; if not specified, extract 3-5 authentic selling points from product data}. Priority of selling points: {Rank based on target audience and purchase decision value}. Autonomously determine annotation methods, visual hierarchy, and overall presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-006",
    "group": "ecommerce",
    "name": "Function Demonstration Image",
    "prompt": "E-commerce function demonstration image. Core task: Intuitively demonstrate what the product does and how its core functions operate. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Core function: {Extracted from user input or product data}. Function target and result: {Summarized strictly from verifiable data, do not fabricate effects}. Autonomously design the action, state representation, function visualization method, and overall visual presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-007",
    "group": "ecommerce",
    "name": "Specification & Dimension Image",
    "prompt": "E-commerce specification and dimension image. Core task: Let users quickly understand critical specifications and dimensions that influence buying decisions. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Key specifications: {Extract genuine dimensions, capacity, weight, specs, etc., from user data; do not guess if data is missing}. Specification priority: {Filter based on product category and purchase decision value}. Autonomously design measurement relations, information layout, and visual presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-008",
    "group": "ecommerce",
    "name": "Material / Structure Exploded Image",
    "prompt": "E-commerce material and structure analysis image. Core task: Explain what the product is made of, and why its materials, structure, or composition matter. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Material, composition, or structural information: {Extracted from user input or product data; interpret appropriately as ingredients, fabrics, components, layers, or internal structure depending on product type}. Autonomously select visual techniques such as cross-sections, exploded views, layering, or callout blowups. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-009",
    "group": "ecommerce",
    "name": "Lifestyle Scenario Image",
    "prompt": "E-commerce lifestyle scenario image. Core task: Enable users to naturally envision their lifestyle after owning and using the product. Audience: {Input by user, or summarized based on product positioning and data}. Theme: {Input by user, or summarized based on product data and audience}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Lifestyle setting: {Use if specified by user; otherwise summarize the most suitable setting based on product use, audience, and brand tone}. Autonomously design the characters, environment, time of day, lighting, props, and overall atmosphere. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-010",
    "group": "ecommerce",
    "name": "In-Use Demonstration Image",
    "prompt": "E-commerce in-use demonstration image. Core task: Clearly showcase the genuine usage relationship between user and product. Audience: {Input by user, or summarized based on product positioning and data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. User persona: {Specified by user; if unspecified, summarize based on target audience}. Usage action: {Specified by user, or summarized based on genuine product usage}. Autonomously design character pose, camera framing, scene setting, and interactive expression. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-011",
    "group": "ecommerce",
    "name": "Multi-Scenario Application Image",
    "prompt": "E-commerce multi-scenario application image. Core task: Showcase the versatility and applicability of the same product across multiple representative scenarios. Audience: {Input by user, or summarized based on product positioning and data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Key usage scenarios: {Prioritize user-provided scenarios; if not provided, summarize 3-5 typical scenarios based on product utility and target audience}. Autonomously determine scene arrangement, visual rhythm, and cohesive presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-012",
    "group": "ecommerce",
    "name": "Usage Steps / Tutorial Image",
    "prompt": "E-commerce usage steps or tutorial image. Core task: Allow users to quickly grasp how to use the product properly. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Usage steps: {Extract from user instructions, manuals, or product data into a clear sequence; do not fabricate key actions}. Precautions: {Extract only verifiable information}. Autonomously design step illustrations, action perspectives, and workflow layout. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-013",
    "group": "ecommerce",
    "name": "Comparative Advantage Image",
    "prompt": "E-commerce comparative advantage image. Core task: Allow users to quickly understand key differentiators between this product and alternative options. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. This product: {Specified by user, recognized from reference image, or extracted from product data}. Comparison target: {Specified by user; if unspecified, summarize only from existing comparison targets in user data, do not fabricate competitor info}. Comparison criteria: {Extract genuine differences from data and rank by purchase decision value}. Autonomously design comparison layout structure and visual expression. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-014",
    "group": "ecommerce",
    "name": "Model / SKU Comparison Image",
    "prompt": "E-commerce model and SKU comparison image. Core task: Help users quickly distinguish between different colors, sizes, capacities, configurations, or models. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. SKU / model list: {Extracted from user data}. Key differences between versions: {Organized based on authentic data; do not infer non-existent differences}. Autonomously arrange version showcase, grouping, and information hierarchy. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-015",
    "group": "ecommerce",
    "name": "Fit / Selection Guide Image",
    "prompt": "E-commerce fit and selection guide image. Core task: Help users determine which product, specification, or edition best suits their needs. Audience: {Input by user, or summarized based on product positioning and data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. User conditions: {Input by user, or summarized based on common conditions of target audience}. Selection dimensions: {Extracted from genuine data, such as sizing, capacity, compatible devices, usage scenarios, needs, etc.}. Recommendation logic: {Organized based on rules in user data; do not establish rigid recommendations without evidence}. Autonomously design selection pathways and visual representation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-016",
    "group": "ecommerce",
    "name": "FAQ / Precautions Image",
    "prompt": "E-commerce FAQ and precautions image. Core task: Centrally address the most crucial pre-purchase questions, constraints, and precautions. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Q&A content: {Prioritize user-provided content; if not provided, compile only verifiable questions and answers from existing product data; do not fabricate policies, promises, or features}. Key precautions: {Extracted from data}. Autonomously organize information grouping and visual layout. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-017",
    "group": "ecommerce",
    "name": "Quality & Craftsmanship Explanatory Image",
    "prompt": "E-commerce quality and craftsmanship explanatory image. Core task: Establish a sense of value through authentic craftsmanship, manufacturing processes, or quality details. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Quality and craftsmanship information: {Extracted from user data and organized into the most persuasive authentic information}. Autonomously design the craftsmanship presentation, detail rendering, and visual arrangement. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-018",
    "group": "ecommerce",
    "name": "Certification & Data Proof Image",
    "prompt": "E-commerce certification and data proof image. Core task: Build credibility using verifiable certifications, test results, performance metrics, or experimental data. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Certification / data: {Extracted solely from user data or clear sources; leave blank or prompt user if unverifiable, never fabricate certifications, numbers, or lab findings}. Key conclusion: {Compressed summary based on authentic data}. Autonomously determine data visualization methods. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-019",
    "group": "ecommerce",
    "name": "Review & Word-of-Mouth Image",
    "prompt": "E-commerce review and word-of-mouth image. Core task: Establish social proof through authentic customer feedback. Audience: {Input by user, or summarized based on product and user data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Review content: {Use only genuine user reviews, platform data, or verified reputation data; do not fabricate usernames, ratings, sales counts, or reviews}. Reputation keywords: {Extracted from authentic reviews}. Autonomously determine review presentation formats and visual styling. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-020",
    "group": "ecommerce",
    "name": "Brand & Origin Story Image",
    "prompt": "E-commerce brand and origin story image. Core task: Help users understand the brand, origin, design philosophy, or production background behind the product. Audience: {Input by user, or summarized based on product and brand data}. Theme: {Input by user, or summarized based on brand and product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Brand / origin information: {Extracted from user data, brand assets, or product background}. Story focus: {Select authentic content that best communicates product value}. Autonomously design narrative visuals and artistic presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-021",
    "group": "ecommerce",
    "name": "New Arrival Launch Image",
    "prompt": "E-commerce new arrival launch image. Core task: Clearly communicate that \"this is a noteworthy new product / new release\". Audience: {Input by user, or summarized based on new release positioning and data}. Theme: {Input by user, or summarized based on new release data}. Copy: {Provided by user materials or inferred and designed based on the product}. New product subject: {Specified by user, recognized from reference image, or extracted from product data}. Product highlights: {Provided by user, or extracted as authentic changes and core values from new release data}. Launch date / release info: {Use only when explicitly provided in user data}. Autonomously design the launch energy, visual impact, and graphic presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-022",
    "group": "ecommerce",
    "name": "Promotion & Sales Event Image",
    "prompt": "E-commerce promotion and sales event image. Core task: Enable users to immediately grasp promotional benefits and generate purchase intent. Audience: {Input by user, or summarized based on product and campaign data}. Theme: {Input by user, or summarized based on campaign data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Campaign mechanics: {Extract genuine discount, tiered reduction, gifts, bundles, or limited-time campaign rules from user data}. Campaign dates and limits: {Use only explicitly provided user info}. Autonomously design promotional atmosphere, focal points, and visual presentation. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-023",
    "group": "ecommerce",
    "name": "Content Seeding & UGC Image",
    "prompt": "E-commerce content seeding and UGC image. Core task: Convey product experience and recommendation reasons in a natural, organic sharing style. Audience: {Input by user, or summarized based on product and platform data}. Theme: {Input by user, or summarized based on product data}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Experience and recommendation rationale: {Prioritize user-provided content; if absent, summarize based on known product traits without faking customer testimonials}. Platform context: {Specified by user; if unspecified, infer based on task}. Autonomously design the casual snap aesthetic, everyday realism, camera angles, and visual expression. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  },
  {
    "id": "EC-024",
    "group": "ecommerce",
    "name": "Key Visual & Hero Art (KV)",
    "prompt": "E-commerce key visual, hero shot, or key art (KV). Core task: Build an intense, focused, highly communicable core visual concept around the product. Audience: {Input by user, or summarized based on product, brand, and communication data}. Theme: {Input by user, or summarized based on product and communication goals}. Copy: {Provided by user materials or inferred and designed based on the product}. Product subject: {Specified by user, recognized from reference image, or extracted from product data}. Core message: {Provided by user, or distilled from product selling points, brand positioning, and campaign goals}. Creative direction: {Prioritize user-specified direction; if unspecified, select autonomously based on product attributes and core message, e.g. surrealism, miniature world, colossal product, conceptual metaphor, art installation, fluid world, levitation visual, material realm, editorial advertising, etc.}. Except for factual and core messaging data, design the rest of visual creativity autonomously. Background scenes and surrounding elements may adopt the specified artistic style, but the product itself must strictly maintain a realistic photographic style."
  }
];

export const COLORS: HandrawColor[] = [
  {
    "id": "C-01",
    "name": "Klein Blue"
  },
  {
    "id": "C-02",
    "name": "Majorelle Blue"
  },
  {
    "id": "C-03",
    "name": "Prussian Blue"
  },
  {
    "id": "C-04",
    "name": "Cobalt Blue"
  },
  {
    "id": "C-05",
    "name": "Ultramarine"
  },
  {
    "id": "C-06",
    "name": "Peacock Blue"
  },
  {
    "id": "C-07",
    "name": "Tiffany Blue"
  },
  {
    "id": "C-08",
    "name": "Cerulean Blue"
  },
  {
    "id": "C-09",
    "name": "Mint Green"
  },
  {
    "id": "C-10",
    "name": "Sage Green"
  },
  {
    "id": "C-11",
    "name": "Emerald Green"
  },
  {
    "id": "C-12",
    "name": "Olive Green"
  },
  {
    "id": "C-13",
    "name": "Veronese Green"
  },
  {
    "id": "C-14",
    "name": "Forest Green"
  },
  {
    "id": "C-15",
    "name": "Cinnabar Red"
  },
  {
    "id": "C-16",
    "name": "Chinese Red"
  },
  {
    "id": "C-17",
    "name": "Burgundy"
  },
  {
    "id": "C-18",
    "name": "Pompeian Red"
  },
  {
    "id": "C-19",
    "name": "Rose Red"
  },
  {
    "id": "C-20",
    "name": "Magenta"
  },
  {
    "id": "C-21",
    "name": "Coral Pink"
  },
  {
    "id": "C-22",
    "name": "Dusty Rose"
  },
  {
    "id": "C-23",
    "name": "Lavender"
  },
  {
    "id": "C-24",
    "name": "Imperial Purple"
  },
  {
    "id": "C-25",
    "name": "Herm"
  },
  {
    "id": "C-26",
    "name": "Persimmon Orange"
  },
  {
    "id": "C-27",
    "name": "Naples Yellow"
  },
  {
    "id": "C-28",
    "name": "Mustard Yellow"
  },
  {
    "id": "C-29",
    "name": "Ochre"
  },
  {
    "id": "C-30",
    "name": "Ivory"
  },
  {
    "id": "C-31",
    "name": "Payne's Grey"
  },
  {
    "id": "C-32",
    "name": "Charcoal Black"
  },
  {
    "id": "C-33",
    "name": "Warm Grey"
  },
  {
    "id": "C-34",
    "name": "Cream White"
  },
  {
    "id": "C-35",
    "name": "Slate Gray"
  },
  {
    "id": "C-36",
    "name": "Taupe"
  }
];
