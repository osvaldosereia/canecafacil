// Prompts enviados ao gerador. Os comandos marcados entram como instruções do dono.

import { formatarCm } from "./medidas.js";

export function montarPromptArte({ comandos = [], extra = "", arte, pixels, inspiracoes = 0 }) {
  const instrucoes = [...comandos, extra]
    .map((t) => String(t || "").trim())
    .filter(Boolean);
  const partes = [
    "Create ONE flat, print-ready artwork for sublimation printing on a white ceramic 350 ml (11 oz) mug.",
    `FORMAT: a single horizontal wrap-around band, ${pixels.largura} x ${pixels.altura} px, printed at ${formatarCm(arte.largura)} x ${formatarCm(arte.altura)} cm. The design fills the whole canvas edge to edge: no border, no frame, no margins painted in, no rounded corners.`,
    "OUTPUT IS ONLY THE ARTWORK: never draw a mug, mockup, hands, table, room, paper sheet, shadows of a product or a preview scene. Never make a collage, contact sheet or several alternative versions.",
    "HOW THE MUG SHOWS IT: the band wraps around the mug. The left half is seen on one side, the right half on the other side, and both short ends meet behind the handle. Compose it so each half looks complete and attractive on its own, and the left and right ends join smoothly (continuous background, nothing cut in half at the ends).",
    "SAFE AREA: keep faces, main subjects and every letter at least 10 mm away from the left and right ends and 6 mm away from the top and bottom edges. Backgrounds and decorative patterns may run to the edges (bleed).",
    "PRINT QUALITY: crisp clean shapes, rich but printable colors, strong contrast, no tiny details that disappear when printed, no noise, no watermark, no signature, no UI elements.",
    "TEXT: write only the text explicitly requested in the instructions below, spelled exactly as given (Brazilian Portuguese, with accents). If no text is requested, the art has no text at all.",
  ];
  if (inspiracoes > 0) {
    partes.push(
      `INSPIRATION: the ${inspiracoes > 1 ? `${inspiracoes} attached images are` : "attached image is"} the reference. Follow its theme, subject, style, color palette and mood closely, but recompose it as a new artwork shaped for this horizontal mug band.`,
    );
  }
  if (instrucoes.length) {
    partes.push("OWNER INSTRUCTIONS (highest priority, Portuguese):\n" + instrucoes.map((t) => `- ${t}`).join("\n"));
  }
  return partes.join("\n\n");
}

export function montarPromptMockup() {
  return [
    "One single photorealistic commercial product photograph in SQUARE 1:1 format, as shot by a professional studio product photographer for an e-commerce listing.",
    "SUBJECT: the SAME white glossy ceramic mug (350 ml / 11 oz, classic straight cylinder, C-shaped handle) shown TWICE side by side, so both printed sides of one wrap-around design are visible.",
    "INPUTS: Image 1 is the exact print for the LEFT side of the mug. Image 2 is the exact print for the RIGHT side. They are the ONLY graphics allowed on the mugs.",
    "LAYOUT: two mugs of identical size and height, standing on the same surface, centered with a small gap between them, nothing cropped, comfortable margin around both. LEFT mug: handle pointing to the LEFT, its visible body shows Image 1. RIGHT mug: handle pointing to the RIGHT, its visible body shows Image 2.",
    "PRINT PLACEMENT (most important): each image covers the visible face of its mug as a sublimation print, between a small margin under the rim and above the base. Keep the full composition and original proportions; never crop, stretch, mirror, recolor, redraw or reinterpret it. Every letter and element stays exactly as in the print file. Follow the cylinder with natural subtle curvature and foreshortening toward the edges. Ink is fused into the glaze: no sticker edge, no paper, no film. White areas of the print merge with the white ceramic.",
    "CAMERA: 85 mm lens equivalent, f/8, camera at mid-mug height tilted slightly down (5-10 degrees), straight on, no wide-angle distortion, tack sharp, high detail, no noise.",
    "LIGHT: large softbox key light from upper left at 45 degrees, white bounce fill on the right, thin rim light behind. One long soft specular highlight along each glossy cylinder that never washes out the print. True-to-file colors, accurate whites.",
    "MATERIAL: real glazed ceramic with very fine surface texture, rounded rim, visible interior at the rim, natural handle thickness and inner shadow.",
    "BACKGROUND: seamless warm light-gray studio backdrop with a gentle gradient, soft contact shadows and a faint reflection under each mug.",
    "NEVER: extra text, captions, logos, watermarks, borders, hands, props, drinks, steam, extra mugs or extra graphics. Do not swap sides.",
  ].join("\n\n");
}

/** Um só lado da caneca, para quando cada lado é criado separadamente. */
export function montarPromptLado({ comandos = [], extra = "", area, pixels, inspiracoes = 0 }) {
  const instrucoes = [...comandos, extra].map((t) => String(t || "").trim()).filter(Boolean);
  const partes = [
    "Create ONE flat, print-ready artwork for sublimation printing on ONE SIDE of a white ceramic 350 ml (11 oz) mug.",
    `FORMAT: ${pixels.largura} x ${pixels.altura} px, printed at ${formatarCm(area.largura)} x ${formatarCm(area.altura)} cm. A single centered composition: no frame, no border, no painted margins.`,
    "OUTPUT IS ONLY THE ARTWORK: never draw a mug, mockup, hands, table, paper sheet or preview scene, and never a collage or several versions.",
    "SAFE AREA: keep faces, main subjects and every letter at least 8 mm away from all four edges.",
    "PRINT QUALITY: crisp clean shapes, printable colors, strong contrast, no tiny details, no watermark, no signature.",
    "TEXT: write only the text explicitly requested below, spelled exactly as given (Brazilian Portuguese). If no text is requested, no text at all.",
    "Ignore any instruction about the other side of the mug or about wrapping around it: this image is only one side.",
  ];
  if (inspiracoes > 0) partes.push("INSPIRATION: follow the theme, subject, style and palette of the attached reference, recomposed for this format.");
  if (instrucoes.length) partes.push("OWNER INSTRUCTIONS (highest priority, Portuguese):\n" + instrucoes.map((t) => `- ${t}`).join("\n"));
  return partes.join("\n\n");
}

// palavras entre aspas vão também soletradas, para o gerador não trocar letras
const soletrar = (pedido) => [...String(pedido).matchAll(/["“]([^"“”]{2,40})["”]/g)]
  .map(([, palavra]) => `Write exactly "${palavra}", spelled ${[...palavra].map((l) => (l === " " ? "(space)" : l)).join("-")}.`);

/** Refaz só a área coberta pelo retângulo magenta (nomes e detalhes errados). */
export function montarPromptArea(pedido) {
  return [
    "Edit the attached artwork, which will be printed on a mug.",
    "The flat solid magenta rectangle is a marker, not part of the art: it covers the area that must be redone. Paint that area again from scratch following the request below, matching the surrounding style, colors, lighting and background, so that no magenta remains anywhere.",
    "Everything outside the rectangle stays exactly as it is.",
    "If the request gives a name or word, letter it exactly as spelled, in the same lettering style used elsewhere in the art.",
    ...soletrar(pedido),
    "Output only the flat artwork, with no mug, mockup, frame or margins.",
    "REQUEST (Portuguese):\n" + String(pedido).trim(),
  ].join("\n\n");
}

/** Mudança pontual numa arte que já existe. */
export function montarPromptAjuste(pedido) {
  return [
    "Edit the attached artwork, which will be printed on a mug.",
    "Change ONLY what is asked below and keep everything else identical: composition, characters, colors, style and existing text.",
    ...soletrar(pedido),
    "Output only the flat artwork, with no mug, mockup, frame or margins.",
    "CHANGE REQUESTED (Portuguese):\n" + String(pedido).trim(),
  ].join("\n\n");
}
