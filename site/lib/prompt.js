// Prompts enviados ao gerador. Os comandos marcados entram como instruções do dono.

import { formatarCm } from "./medidas.js";
import { soletrar } from "./texto.js";

// Arte solta no branco: nada chega à borda, então nada parece cortado.
const SOLTA = [
  "WHITE EDGES (most important rule): the design is an isolated vignette floating on a pure white (#FFFFFF) canvas. Every element is COMPLETE and ends before the edge: no flower, leaf, animal, letter, splash, stain, texture or color wash touches or is cropped by any of the four edges.",
  "A continuous strip of plain, empty pure white runs along all four edges, about 5% of the canvas height wide or more. The outer silhouette is organic and irregular, with loose elements and soft fades into the white: never a straight cut, rectangle, frame, border or outline.",
].join(" ");

// Como a arte solta, mas a cena pode se apoiar na borda de baixo.
const BASE = [
  "ORGANIC EDGES (most important composition rule): the artwork must blend into the white ceramic, as if it had been painted directly on the mug. The canvas is pure white (#FFFFFF) and the white is part of the design. On the LEFT, RIGHT and TOP the art finishes by itself, before the edge, with a beautiful irregular silhouette that suits the style: branches, leaves, flowers, clouds, smoke, light, stars, ribbons or solid brush shapes, all crisp and complete, smaller and sparser toward the ends. Never worn, scratchy, dry-brush or half-erased paint: printed on the mug it looks like a defect. Leave plain empty white along those three edges, at least 4% of the canvas width at the left and right and 5% of the height at the top.",
  "Never: a rectangle, panel, frame, border line, colored background reaching the left, right or top edge, a straight cut, or an element sliced at those three sides. If the instructions ask for a background color, pattern or scenery, make it a loose organic shape behind the subject that dissolves into the white.",
  "This includes very pale backgrounds: no light wash, tint, cream, paper texture, watercolor haze or sky may reach the left, right or top edge, not even faintly, because its cut edge shows on the white mug. The corners of the canvas, especially the two top corners, are exact pure white #FFFFFF.",
  "HANDLE ENDS (strict): the left and right ends of the canvas sit next to the mug handle, where a cut background is very visible. Whenever there is any background that is not white (color, sky, scenery, texture), it runs along the band and then ENDS WITH A CRAFTED FINISH close to each end, at about 3% to 6% of the canvas width: an uneven, hand-made silhouette in the language of the art, such as separate solid brush strokes of different lengths with rounded clean ends, foliage, clouds, waves, cut paper or petals, with a few loose pieces beyond it. Do this on BOTH ends and also along the top. Never a straight vertical line, never an even fade or blur, never a soft rectangle.",
  "Only the BOTTOM edge is free: ground, foliage, clothing or a half-length figure may run off it naturally; anything else that does not run off it ends softly in white.",
  "The finish is deliberate and rich, with details that get lighter and sparser toward the ends, and it links the picture and the text into one harmonious composition. Never a lonely thin line used as a decoration or divider.",
].join(" ");

// Estampa miúda, espalhada pela faixa inteira: aqui não há figura principal nem cena.
const PADRAO = [
  "SCATTERED MINI PATTERN (most important rule): the artwork is a minimalist all-over print of many VERY SMALL separate drawings sprinkled across the WHOLE band, evenly from the left end to the right end and from top to bottom, on a pure white (#FFFFFF) canvas. There is no main subject, no scene, no focal point, no large element and no text.",
  "SIZE: each drawing is tiny, between 4% and 12% of the canvas height (about 45 to 135 px on a 1120 px high canvas), with a clear mix of small, smaller and minuscule ones. About 60 to 90 drawings in total. At least 75% of the canvas stays empty white.",
  "PLACEMENT: irregular and airy, like confetti placed by hand: different angles and rotations, uneven but balanced gaps, never in rows, columns, a grid, a wreath or clusters, and never overlapping. Vary the drawings; do not stamp one identical picture.",
  "EDGES: every drawing is COMPLETE; none touches or is cropped by the canvas edge. No background color, tint, texture, frame or border.",
].join(" ");

// Estampa cheia, como a das canecas de cerâmica pintadas à mão: listras, xadrez, ondas, flores recortadas.
const FAIXA = [
  "BOLD WRAP PATTERN (most important rule): the artwork is a confident contemporary ceramic pattern, like a hand-painted designer mug. It covers the band from the left end to the right end with the same scale, rhythm and density everywhere. Shapes are medium to large, few and well spaced, readable from two meters away, in 3 to 5 flat opaque colors with crisp, slightly hand-drawn outlines. No shading, no gradients, no scene, no tiny filler.",
  "MAIN DRAWINGS: when the instructions give one drawing for each side, they sit ON TOP of the pattern, complete and clearly readable: the first centered exactly at 25% of the canvas width, the other at 75%, both at mid height, each about 45% to 60% of the canvas height and never wider than 36% of the canvas width. Each one is filled with solid opaque color and has a clean, even white outline around it, like a sticker, so the pattern stops there and never shows through, tints or mixes with it. Nothing else competes with them, and no other drawing sits in the middle of the canvas. When no drawing is given for each side, the pattern itself is the whole art, with no focal point.",
  "ENDS: the canvas is pure white (#FFFFFF) and the pattern finishes by itself before all four edges, leaving plain white of about 2% to 3% of the canvas width at the left and right ends and 3% to 5% of the height at the top and bottom. It ends in WHOLE elements: complete stripes with soft rounded hand-painted tips, complete squares, complete flowers. Plan the number of rows and columns first, so the last row and the last column are as tall and as wide as all the others: never a thin partial row, half square or half stripe at any edge. Nothing is sliced. When the pattern has a colored background, that color ends in an uneven hand-painted brush or wavy cut-paper edge, never in a straight cut, a fade, a frame or a border line.",
].join(" ");

const FRASE = "TEXT: you write the phrase. Study the attached image (or the requested theme) and create ONE short original phrase of 3 to 8 words in natural, correct Brazilian Portuguese, with accents, that fits its subject and emotion perfectly. Make it warm, clever and giftable, not a generic cliché. Never copy, translate or reuse words, names or phrases that appear in the image. Letter it legibly, as part of the design. If the instructions also give an exact text, write it exactly as given too. No other text.";

/**
 * O dono quer o texto em no máximo 70% de um lado da caneca, com respiro nos quatro lados, nas artes do robô e nas feitas à mão.
 * O gerador passa do que se pede, então o alvo é menor que o limite. `umLado`: a imagem é só um lado, e não a faixa toda.
 */
const tamanhoDoTexto = (umLado) => [
  "TYPE SIZE AND BREATHING SPACE (strict, applies to every text in the art and overrides the size of any lettering seen in a reference): refined boutique-gift typography, not a poster or a banner. ALL the text is one compact block" + (umLado ? "." : " that lives on ONE half of the canvas only and never crosses the middle."),
  `Target size: the whole block, from its first to its last letter, fits in an invisible box of ${umLado ? "48% of the canvas width by 36% of the canvas height" : "24% of the canvas width by 36% of the canvas height (about 650 x 400 px on a 2720 x 1120 px canvas)"}. More than 60% of the canvas height is free of letters. Measure it before you paint: if the letters would be taller or wider than this box, make every letter smaller.${umLado ? "" : " It is centered in its half: its center sits at 25% of the canvas width if it is on the left half, or at 75% if it is on the right half, and at mid height."}`,
  `All four sides of the block (above, below, left, right) keep wide, calm empty space, at least 15% of ${umLado ? "the canvas" : "that half"}: no figure, ornament, splash or canvas edge comes near the letters. Loose ornaments stay small and away from the text. If the text sits on a color patch, the patch extends well beyond the letters on every side.`,
  "Break the text into short balanced lines; the more lines, the smaller the letters, so the block keeps its size. A short text of one or two words stays small too: never enlarge it to fill the space. A small text with lots of air is correct; the illustration is the hero.",
  "SOLID LETTERS: every letter is complete, with one even opaque color from edge to edge and strong contrast with what is behind it. No worn, stamped, scratched, dry-brush, faded or half-painted letters, no stains or ornaments inside them and no specks around them: on the mug that looks like a printing defect.",
  "ONE PLACE ONLY: each text appears once on the whole canvas, unless the instructions ask to repeat it. If it is lettered on an object or balloon of the drawing, it stays there, with clear margins inside that object, and there are no words anywhere else; otherwise the figure and its objects carry no words.",
].join(" ");

const RELEITURA = [
  "INSPIRATION, NOT A COPY (most important rule): you are the artist and you start from a BLANK canvas. The attached reference is only a small mood note (shown mirrored on purpose, so ignore its text direction). Do NOT edit, extend, redraw or restyle it. Take from it ONLY the theme, the emotion and the general illustration technique.",
  "Your artwork must differ from the reference at first glance in ALL of these: (1) LAYOUT: a different structure, for example a scene that crosses the whole band, a central subject with text around it, or several small vignettes, never one subject on one side and text on the other if the reference does that; (2) SUBJECT: another pose, angle, expression and accessories, seen full body and doing something in a small setting that fits the theme; (3) DECORATION: drop the small ornaments of the reference and invent others that tell the same theme; (4) COLORS: another dominant palette, including the colors of the lettering and the background; (5) LETTERING: another kind of letter, for example rounded capitals or a serif instead of a brush script.",
  "Never reproduce its figures, text, logos, signatures or known characters. If the instructions ask to portray the person or pet in the photo, keep only that likeness and change everything else.",
].join(" ");

// Quando o comando pede só uma parte da imagem anexada, no lugar de seguir tudo de perto.
const USAR = {
  fiel: "REFERENCE (very important): the attached image is the owner's reference and the new artwork is another piece of the same collection: same subject, same kind of character or object, same attitude and joke, same drawing technique, line, shading, color palette, lettering style and mood. It is a NEW drawing from a blank canvas: the pose, the angle, the details and the arrangement are the ones in the instructions, visibly different from the reference. Never trace, paste, crop or repeat its figure in the same pose. Never add a new idea or message that the reference does not have. The only words allowed are the ones quoted in the instructions; if none are quoted, the art has no words, letters or numbers at all. Never copy a watermark, signature, user name or logo. If the reference is a photo of a product or a screenshot, look only at the design printed on it.",
  estilo: "INSPIRATION: take ONLY the drawing style of the attached reference (technique, line, texture, finish). Ignore its subject, characters, scene, layout and text: the subject comes from the instructions.",
  tema: "INSPIRATION: take ONLY the theme and the characters of the attached reference. Draw them in another illustration style, in a new scene, new poses and a new layout. Do not copy its text.",
  colecao: "INSPIRATION: the attached reference is another piece of the same collection. Match its drawing style, palette, lettering style and type of composition, so both look like siblings, but draw a DIFFERENT subject, the one in the instructions. Do not copy its text or figures.",
};

export function montarPromptArte({ comandos = [], extra = "", arte, pixels, inspiracoes = 0, solta = false, releitura = false, criarFrase = false, usar = "", textoLivre = false }) {
  const instrucoes = [...comandos, extra]
    .map((t) => String(t || "").trim())
    .filter(Boolean);
  const estampa = solta === "padrao";
  const cheia = solta === "faixa";
  const partes = [
    "Create ONE flat, print-ready artwork for sublimation printing on a white ceramic 350 ml (11 oz) mug.",
    ...(releitura && inspiracoes > 0 ? [RELEITURA] : []),
    `FORMAT: a single horizontal wrap-around band, ${pixels.largura} x ${pixels.altura} px, printed at ${formatarCm(arte.largura)} x ${formatarCm(arte.altura)} cm. ${estampa ? "Tiny drawings are sprinkled over the whole band." : cheia ? "A bold pattern covers the band and ends by itself just before the edges." : solta === "base" ? "The design spreads along the band and dissolves organically into the white at the left, right and top; it may rest on the bottom edge." : solta ? "The design spreads along the whole band but stays loose on white, never reaching the edges." : "The design fills the whole canvas edge to edge: no border, no frame, no margins painted in, no rounded corners."}`,
    "OUTPUT IS ONLY THE ARTWORK: never draw a mug, mockup, hands, table, room, paper sheet, shadows of a product or a preview scene. Never make a collage, contact sheet or several alternative versions.",
    `HOW THE MUG SHOWS IT: the band wraps around the mug. The left half is seen on one side, the right half on the other side, and both short ends meet behind the handle. ${estampa ? "The sprinkle has the same density everywhere, so every side of the mug looks alike." : cheia ? "The pattern has the same rhythm everywhere, so the mug looks good from every side." : solta ? "Compose it so each half looks complete and attractive on its own; the two short ends are both plain white, so they join naturally." : "Compose it so each half looks complete and attractive on its own, and the left and right ends join smoothly (continuous background, nothing cut in half at the ends)."}`,
    estampa ? PADRAO : cheia ? FAIXA : solta === "base" ? BASE : solta ? SOLTA : "SAFE AREA: keep faces, main subjects and every letter at least 10 mm away from the left and right ends and 6 mm away from the top and bottom edges. Backgrounds and decorative patterns may run to the edges (bleed).",
    "PRINT QUALITY: crisp clean shapes, rich but printable colors, strong contrast, no tiny details that disappear when printed, no noise, no watermark, no signature, no UI elements.",
    criarFrase ? FRASE : "TEXT: write only the text explicitly requested in the instructions below, spelled exactly as given (Brazilian Portuguese, with accents). If no text is requested, the art has no text at all.",
  ];
  if (inspiracoes > 0 && !releitura) {
    partes.push(USAR[usar] ||
      `INSPIRATION: the ${inspiracoes > 1 ? `${inspiracoes} attached images are` : "attached image is"} the reference. Follow its theme, subject, style, color palette and mood closely, but recompose it as a new artwork shaped for this horizontal mug band.`,
    );
  }
  if (instrucoes.length) {
    partes.push("OWNER INSTRUCTIONS (highest priority, Portuguese):\n" + instrucoes.map((t) => `- ${t}`).join("\n"));
  }
  if (!textoLivre) partes.push(tamanhoDoTexto(false));
  return partes.join("\n\n");
}

/**
 * Foto de estúdio de um lado da caneca. Com `referencia`, a 1ª imagem é a caneca 3D
 * com a arte exata, já no ângulo da foto; a última é sempre a arte plana daquele lado.
 */
export function montarPromptMockup(lado, referencia = true) {
  const alca = lado === "esq" ? "LEFT" : "RIGHT";
  return [
    "One real photograph in SQUARE 1:1 format of ONE white glossy ceramic mug (350 ml / 11 oz), taken by a professional product photographer with a full-frame camera. It must be indistinguishable from a real photo: never a 3D render, illustration or CGI look.",
    referencia
      ? `INPUTS: Image 1 is a 3D layout of the photo: it defines the exact mug shape, its size and position in the frame, the camera angle, the handle on the ${alca} and exactly where each part of the print sits on the cylinder. Image 2 is the flat print file, for the fine detail of the same print. Reshoot Image 1 as a real photograph.`
      : `INPUT: the attached image is the flat print for this side of the mug. The handle points to the ${alca} and the visible face shows the whole print, following the cylinder with natural curvature.`,
    "PRINT (most important): keep it identical to the input. Same characters, faces, expressions, colors, positions and crop at the edges; every letter spelled and shaped exactly the same. Never redraw, simplify, move, mirror, add or remove anything. It is sublimated INTO the glaze: no sticker edge, no relief, no paper; white areas of the print are the white ceramic itself.",
    "CERAMIC: real glazed porcelain. Tiny natural irregularities in the glaze, soft wavy reflections, slightly uneven rounded rim, glaze pooling where the handle meets the body, subtle depth inside the mug.",
    "LIGHT: large softbox from the upper left and white bounce on the right. A soft-edged window-like highlight runs down the glossy body and passes OVER the print without hiding faces or letters. Real falloff, gentle shading toward the edges of the cylinder, accurate whites with detail, no blown areas.",
    "SCENE: the mug stands directly on a light natural stone tabletop with fine visible texture, softly blurred warm neutral background. Realistic contact shadow and a faint reflection of the mug on the surface. No turntable, no plate, no props.",
    "CAMERA: 100 mm macro lens, f/8, ISO 100, tripod. Tack-sharp focus on the whole print and rim, fine micro-contrast, natural optical depth of field behind the mug, no noise, no oversharpening halos.",
    "NEVER: extra text, logos, watermarks, borders, hands, drinks, steam, a second mug or extra graphics.",
  ].join("\n\n");
}

/** Um só lado da caneca, para quando cada lado é criado separadamente. */
export function montarPromptLado({ comandos = [], extra = "", area, pixels, inspiracoes = 0, solta = false, releitura = false, criarFrase = false, usar = "", textoLivre = false }) {
  const instrucoes = [...comandos, extra].map((t) => String(t || "").trim()).filter(Boolean);
  const partes = [
    "Create ONE flat, print-ready artwork for sublimation printing on ONE SIDE of a white ceramic 350 ml (11 oz) mug.",
    ...(releitura && inspiracoes > 0 ? [RELEITURA] : []),
    `FORMAT: ${pixels.largura} x ${pixels.altura} px, printed at ${formatarCm(area.largura)} x ${formatarCm(area.altura)} cm. A single centered composition: no frame, no border, no painted margins.`,
    "OUTPUT IS ONLY THE ARTWORK: never draw a mug, mockup, hands, table, paper sheet or preview scene, and never a collage or several versions.",
    solta ? SOLTA : "SAFE AREA: keep faces, main subjects and every letter at least 8 mm away from all four edges.",
    "PRINT QUALITY: crisp clean shapes, printable colors, strong contrast, no tiny details, no watermark, no signature.",
    criarFrase ? FRASE : "TEXT: write only the text explicitly requested below, spelled exactly as given (Brazilian Portuguese). If no text is requested, no text at all.",
    "Ignore any instruction about the other side of the mug or about wrapping around it: this image is only one side.",
  ];
  if (inspiracoes > 0 && !releitura) partes.push(USAR[usar] || "INSPIRATION: follow the theme, subject, style and palette of the attached reference, recomposed for this format.");
  if (instrucoes.length) partes.push("OWNER INSTRUCTIONS (highest priority, Portuguese):\n" + instrucoes.map((t) => `- ${t}`).join("\n"));
  if (!textoLivre) partes.push(tamanhoDoTexto(true));
  return partes.join("\n\n");
}

/** Refaz só a área coberta pelo retângulo magenta (nomes e detalhes errados). */
export function montarPromptArea(pedido) {
  return [
    "Edit the attached artwork, which will be printed on a mug.",
    "The flat solid magenta rectangle is a marker, not part of the art: it covers the area that must be redone. Paint that area again from scratch following the request below, matching the surrounding style, colors, lighting and background, so that no magenta remains anywhere.",
    "Everything outside the rectangle stays exactly as it is.",
    "If the request gives a name or word, letter it exactly as spelled, in the same lettering style used elsewhere in the art.",
    ...soletrar(pedido),
    "Output only the flat artwork, with no mug, mockup or added frame. If the edges are plain white, keep them plain white.",
    "REQUEST (Portuguese):\n" + String(pedido).trim(),
  ].join("\n\n");
}

/** Mudança pontual numa arte que já existe. */
export function montarPromptAjuste(pedido) {
  return [
    "Edit the attached artwork, which will be printed on a mug.",
    "Change ONLY what is asked below and keep everything else identical: composition, characters, colors, style and existing text.",
    ...soletrar(pedido),
    "Output only the flat artwork, with no mug, mockup or added frame. If the edges are plain white, keep them plain white.",
    "CHANGE REQUESTED (Portuguese):\n" + String(pedido).trim(),
  ].join("\n\n");
}
