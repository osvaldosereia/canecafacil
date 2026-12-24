// Tela cheia para ver de perto: a caneca (arrastar gira) ou a arte aberta (arrastar move).
// Zoom com dois dedos, roda do mouse, toque duplo ou botões.

const MAX_ZOOM = 4;
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * `el`: criador de elementos. `cena`: caneca 3D, ou null sem 3D. `url`: arte aberta.
 * `girar(delta)` recebe quanto a caneca deve virar; `barra` é o controle de giro desta tela.
 */
export function ampliar({ el, cena, url, girar, barra, aba = "caneca", aoFechar }) {
  const palco = el("div", { class: "lupa-palco" });
  const arte = el("img", { src: url, alt: "Arte aberta", draggable: "false" });
  const dica = el("p", { class: "lupa-dica" });
  const abas = [];
  let atual = cena ? aba : "arte";
  let zoom = 1;
  let x = 0;
  let y = 0;

  function desenhar() {
    const { clientWidth: l, clientHeight: a } = palco;
    if (!l || !a) return;
    if (atual === "caneca") {
      const folga = (Math.min(l, a) * zoom - a * 0.6) / 2;
      y = limitar(y, -Math.max(0, folga), Math.max(0, folga));
      cena.enquadrar({ largura: l, altura: a, zoom, y });
    } else {
      const [fx, fy] = [Math.max(0, (arte.offsetWidth * zoom - l) / 2), Math.max(0, (arte.offsetHeight * zoom - a) / 2)];
      x = limitar(x, -fx, fx);
      y = limitar(y, -fy, fy);
      arte.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
    }
  }
  function mudarZoom(novo) {
    const antes = zoom;
    zoom = limitar(novo, 1, MAX_ZOOM);
    x *= zoom / antes;
    y *= zoom / antes;
    desenhar();
  }
  function trocar(nova) {
    atual = nova;
    zoom = 1;
    x = y = 0;
    for (const b of abas) b.setAttribute("aria-pressed", String(b.dataset.aba === nova));
    palco.replaceChildren(nova === "caneca" ? cena.canvas : arte);
    barra.hidden = nova !== "caneca";
    dica.textContent = nova === "caneca" ? "Arraste para girar. Use dois dedos para aproximar." : "Use dois dedos para aproximar e arraste para ver cada parte.";
    desenhar();
  }

  const dedos = new Map();
  let ultimoToque = 0;
  const distancia = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  palco.addEventListener("pointerdown", (e) => {
    palco.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
  });
  palco.addEventListener("pointermove", (e) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    const antes = dedos.size === 2 && distancia();
    d.x = e.clientX;
    d.y = e.clientY;
    if (antes) { mudarZoom(zoom * distancia() / antes); return; }
    if (dedos.size > 1) return;
    y += dy;
    if (atual === "caneca") { girar(dx * 2.4 / (Math.min(palco.clientWidth, palco.clientHeight) * zoom)); desenhar(); }
    else { x += dx; desenhar(); }
  });
  const soltar = (e) => {
    const d = dedos.get(e.pointerId);
    dedos.delete(e.pointerId);
    if (!d || e.type !== "pointerup" || dedos.size || Math.hypot(d.x - d.x0, d.y - d.y0) > 8) return;
    if (e.timeStamp - ultimoToque < 350) { mudarZoom(zoom > 1.2 ? 1 : 2.5); ultimoToque = 0; } else ultimoToque = e.timeStamp;
  };
  palco.addEventListener("pointerup", soltar);
  palco.addEventListener("pointercancel", soltar);
  palco.addEventListener("wheel", (e) => { e.preventDefault(); mudarZoom(zoom * Math.exp(-e.deltaY / 500)); }, { passive: false });

  const botao = (texto, onclick, mais = {}) => el("button", { type: "button", onclick, ...mais }, texto);
  if (cena) for (const [nome, texto] of [["caneca", "Caneca"], ["arte", "Arte aberta"]]) abas.push(botao(texto, () => trocar(nome), { "data-aba": nome }));
  const janela = el("dialog", { class: "lupa", "aria-label": "Ver de perto" },
    el("div", { class: "lupa-topo" }, el("div", { class: "lin" }, abas), botao("Fechar", () => janela.close())),
    palco,
    el("div", { class: "lupa-pe" }, barra, el("div", { class: "lin" },
      botao("−", () => mudarZoom(zoom / 1.5), { "aria-label": "Afastar" }), dica, botao("+", () => mudarZoom(zoom * 1.5), { "aria-label": "Aproximar" }))));
  const olho = new ResizeObserver(desenhar);
  janela.addEventListener("close", () => { olho.disconnect(); janela.remove(); aoFechar(); });
  document.body.append(janela);
  janela.showModal();
  trocar(atual);
  olho.observe(palco);
  arte.addEventListener("load", desenhar);
  return janela;
}
