/* Apresentação do RDI: navegação, escala do palco e gráficos com os dados reais (dados.js). */
(() => {
  "use strict";

  const DADOS = window.RDI_DADOS || {};
  const LARGURA = 1600;
  const ALTURA = 900;
  const NS = "http://www.w3.org/2000/svg";
  const $ = (seletor) => document.querySelector(seletor);
  const slides = [...document.querySelectorAll(".slide")];
  const total = slides.length;
  let atual = 0;

  /* ── Palco ── */
  function ajustarEscala() {
    const escala = Math.min(window.innerWidth / LARGURA, window.innerHeight / ALTURA);
    document.documentElement.style.setProperty("--escala", String(escala));
  }

  slides.forEach((slide, i) => {
    slide.id = `slide-${i + 1}`;
    slide.setAttribute("aria-roledescription", "slide");
    slide.setAttribute("aria-label", `${i + 1} de ${total}: ${slide.dataset.titulo}`);
  });

  function mostrar(indice) {
    atual = Math.max(0, Math.min(total - 1, indice));
    slides.forEach((slide, i) => {
      const ativo = i === atual;
      slide.classList.toggle("ativo", ativo);
      slide.toggleAttribute("inert", !ativo);
      slide.setAttribute("aria-hidden", String(!ativo));
    });
    $("#atual").textContent = String(atual + 1);
    $("#total").textContent = String(total);
    $("#barra").style.width = `${((atual + 1) / total) * 100}%`;
    $("#anuncio").textContent = slides[atual].getAttribute("aria-label");
    document.title = `${slides[atual].dataset.titulo} · RDI`;
    const hash = `#${atual + 1}`;
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  }

  const avancar = () => mostrar(atual + 1);
  const voltar = () => mostrar(atual - 1);

  function alternarTelaCheia() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  document.addEventListener("keydown", (evento) => {
    const alvo = evento.target;
    // O controle deslizante e os botões usam as próprias teclas.
    if (alvo instanceof HTMLInputElement) return;
    const emBotao = alvo instanceof HTMLButtonElement;
    switch (evento.key) {
      case "ArrowRight": case "ArrowDown": case "PageDown": avancar(); break;
      case " ": if (emBotao) return; avancar(); break;
      case "ArrowLeft": case "ArrowUp": case "PageUp": voltar(); break;
      case "Home": mostrar(0); break;
      case "End": mostrar(total - 1); break;
      case "f": case "F": alternarTelaCheia(); break;
      default: return;
    }
    evento.preventDefault();
  });

  $("#proximo").addEventListener("click", avancar);
  $("#anterior").addEventListener("click", voltar);
  $("#tela-cheia").addEventListener("click", alternarTelaCheia);

  let toqueX = null;
  document.addEventListener("touchstart", (e) => { toqueX = e.changedTouches[0].clientX; }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (toqueX === null || e.target.closest("input")) return;
    const dx = e.changedTouches[0].clientX - toqueX;
    if (Math.abs(dx) > 60) (dx < 0 ? avancar : voltar)();
    toqueX = null;
  }, { passive: true });

  // Os controles somem quando o mouse fica parado: não disputam atenção com o slide.
  const controles = $(".controles");
  let parado;
  document.addEventListener("mousemove", () => {
    controles.classList.remove("quieto");
    clearTimeout(parado);
    parado = setTimeout(() => controles.classList.add("quieto"), 2500);
  });

  window.addEventListener("resize", ajustarEscala);
  window.addEventListener("hashchange", () => {
    const n = parseInt(window.location.hash.slice(1), 10);
    if (n >= 1 && n <= total) mostrar(n - 1);
  });

  /* ── Números a partir dos dados ── */
  const valorEm = (caminho) => caminho.split(".").reduce((o, k) => (o == null ? undefined : o[k]), DADOS);
  const num = (v, casas) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const menos = (texto) => texto.replace("-", "−");
  const maiores4 = (lista) => [...lista].sort((a, b) => b - a).slice(0, 4);
  const FORMATOS = {
    inteiro: (v) => num(Math.round(v), 0),
    decimal: (v) => num(v, 1),
    ha: (v) => `${num(v, 1)} ha`,
    coord: (v) => menos(num(v, 5)),
    abs2: (v) => num(Math.abs(v), 2),
    "rosa-min": (v) => `${Math.round(Math.min(...maiores4(v)) * 100)}%`,
    "rosa-max": (v) => `${Math.round(Math.max(...maiores4(v)) * 100)}%`,
  };
  document.querySelectorAll("[data-valor]").forEach((el) => {
    const v = valorEm(el.dataset.valor);
    if (v === undefined) return;  // fica o texto escrito no HTML
    const formato = FORMATOS[el.dataset.formato];
    el.textContent = formato ? formato(v) : String(v);
  });

  /* ── SVG ── */
  function svg(nome, atributos = {}, pai) {
    const el = document.createElementNS(NS, nome);
    for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, String(v));
    if (pai) pai.appendChild(el);
    return el;
  }
  function texto(pai, x, y, conteudo, atributos = {}) {
    const el = svg("text", { x, y, ...atributos }, pai);
    el.textContent = conteudo;
    return el;
  }
  const COR = { texto: "#eef3f1", apagado: "#aab6b2", borda: "#26312e", aqua: "#68e8d8", lima: "#c8e878", magenta: "#e45fa6" };
  const MONO = "Atkinson Hyperlegible Mono, monospace";

  /* Rosa dos 12 setores da borda: ângulo 0 = leste, crescendo no sentido anti-horário. */
  function desenharRosa(alvo, valores) {
    const T = 560, c = T / 2, r0 = 78, r1 = 236;
    const ponto = (graus, r) => {
      const a = (graus * Math.PI) / 180;
      return [c + r * Math.cos(a), c - r * Math.sin(a)];
    };
    const raiz = svg("svg", { viewBox: `0 0 ${T} ${T}`, role: "img" });
    const maior = Math.max(...valores);
    svg("title", {}, raiz).textContent =
      `Parte da borda abaixo do normal em cada setor: até ${Math.round(maior * 100)}% no sul, sudoeste e oeste; quase nada no norte e no leste.`;
    svg("circle", { cx: c, cy: c, r: r1, fill: "#131e1c", stroke: COR.borda }, raiz);
    [0.25, 0.5, 0.75].forEach((f) => svg("circle", { cx: c, cy: c, r: r0 + f * (r1 - r0), fill: "none", stroke: COR.borda, "stroke-dasharray": "3 6" }, raiz));
    valores.forEach((v, s) => {
      const a0 = s * 30 + 1.2, a1 = (s + 1) * 30 - 1.2, r = r0 + v * (r1 - r0);
      if (v > 0.005) {
        const [x0, y0] = ponto(a0, r0), [x1, y1] = ponto(a0, r), [x2, y2] = ponto(a1, r), [x3, y3] = ponto(a1, r0);
        svg("path", {
          d: `M${x0} ${y0} L${x1} ${y1} A${r} ${r} 0 0 0 ${x2} ${y2} L${x3} ${y3} A${r0} ${r0} 0 0 1 ${x0} ${y0} Z`,
          fill: `rgba(228, 95, 166, ${0.3 + 0.7 * v})`,
        }, raiz);
      }
      if (v >= 0.5) {
        const [tx, ty] = ponto((a0 + a1) / 2, r + 24);
        texto(raiz, tx, ty + 6, `${Math.round(v * 100)}%`, { fill: COR.texto, "font-size": 18, "font-weight": 700, "text-anchor": "middle", "font-family": MONO });
      }
    });
    svg("circle", { cx: c, cy: c, r: r0, fill: "#0b1413", stroke: COR.aqua, "stroke-width": 1.5 }, raiz);
    texto(raiz, c, c - 4, "interior", { fill: COR.aqua, "font-size": 18, "text-anchor": "middle", "font-family": MONO });
    texto(raiz, c, c + 20, "0%", { fill: COR.apagado, "font-size": 16, "text-anchor": "middle", "font-family": MONO });
    [["N", 90], ["L", 0], ["S", 270], ["O", 180]].forEach(([rotulo, graus]) => {
      const [x, y] = ponto(graus, r1 + 30);
      texto(raiz, x, y + 8, rotulo, { fill: COR.lima, "font-size": 24, "font-weight": 700, "text-anchor": "middle", "font-family": MONO });
    });
    alvo.replaceChildren(raiz);
  }

  /* Linha do tempo do contraste borda − interior, pivô com laudo contra o controle. */
  const DIA = 86400000;
  const quando = (data) => new Date(`${data}T12:00:00`).getTime();
  const dataBR = (t) => new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

  function desenharTempo(alvo, indice) {
    const falha = (DADOS.linha_do_tempo || {})[`BR_MT_165_${indice}`] || [];
    const controle = (DADOS.linha_do_tempo || {})[`BR_MT_105_${indice}`] || [];
    const vigor = (DADOS.linha_do_tempo || {}).BR_MT_165_NDVI || [];
    if (!falha.length) return;
    const W = 920, H = 520, m = { l: 92, r: 96, t: 54, b: 58 };
    const datas = [...falha, ...controle].map((p) => quando(p.data));
    const x0 = Math.min(...datas) - 4 * DIA, x1 = Math.max(...datas) + 4 * DIA;
    const y0 = -0.09, y1 = 0.03;
    const X = (t) => m.l + ((t - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (v) => m.t + ((y1 - Math.max(y0, Math.min(y1, v))) / (y1 - y0)) * (H - m.t - m.b);
    const laudo = quando("2023-07-12");
    const fechada = new Map(vigor.map((p) => [p.data, p.media > 0.8]));
    const primeiro = falha.find((p) => p.detectado && fechada.get(p.data));
    const dias = primeiro ? Math.round((laudo - quando(primeiro.data)) / DIA) : null;

    const raiz = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" });
    svg("title", {}, raiz).textContent = primeiro
      ? `Contraste entre a borda e o interior, de maio a setembro de 2023. O BR_MT_165 cruza o limite de alerta em ${dataBR(quando(primeiro.data))}${dias > 0 ? `, ${dias} dias antes do laudo` : ""}; o controle nunca cruza.`
      : "Contraste entre a borda e o interior, de maio a setembro de 2023.";

    // Emergência e colheita: lavoura sem dossel fechado, onde o teste não vale
    vigor.filter((p) => p.media <= 0.8).forEach((p) => {
      const t = quando(p.data);
      svg("rect", { x: X(t - 2.6 * DIA), y: m.t, width: X(t + 2.6 * DIA) - X(t - 2.6 * DIA), height: H - m.t - m.b, fill: "rgb(255 255 255 / 5%)" }, raiz);
    });
    // Grade e eixo vertical
    [-0.08, -0.06, -0.04, -0.02, 0, 0.02].forEach((v) => {
      svg("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: COR.borda, "stroke-width": v === 0 ? 1.5 : 1 }, raiz);
      texto(raiz, m.l - 14, Y(v) + 6, menos(num(v, 2)), { fill: COR.apagado, "font-size": 16, "text-anchor": "end", "font-family": MONO });
    });
    texto(raiz, 22, (m.t + H - m.b) / 2, "borda − interior", { fill: COR.apagado, "font-size": 17, "text-anchor": "middle", transform: `rotate(-90 22 ${(m.t + H - m.b) / 2})` });
    // Meses no eixo horizontal, no meio de cada mês
    ["2023-05-15", "2023-06-15", "2023-07-15", "2023-08-15", "2023-09-15"].forEach((d) => {
      const t = quando(d);
      if (t < x0 || t > x1) return;
      texto(raiz, X(t), H - m.b + 32, new Date(t).toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), { fill: COR.apagado, "font-size": 17, "text-anchor": "middle", "font-family": MONO });
    });
    // Limite de alerta e laudo
    svg("line", { x1: m.l, x2: W - m.r, y1: Y(-0.02), y2: Y(-0.02), stroke: COR.lima, "stroke-width": 2, "stroke-dasharray": "8 7" }, raiz);
    texto(raiz, W - m.r + 12, Y(-0.02) - 4, "limite de", { fill: COR.lima, "font-size": 16, "font-family": MONO });
    texto(raiz, W - m.r + 12, Y(-0.02) + 16, "alerta", { fill: COR.lima, "font-size": 16, "font-family": MONO });
    svg("line", { x1: X(laudo), x2: X(laudo), y1: m.t - 10, y2: H - m.b, stroke: COR.texto, "stroke-width": 1.5, "stroke-dasharray": "3 5" }, raiz);
    texto(raiz, X(laudo) + 8, m.t - 18, "laudo de campo · 12/07", { fill: COR.texto, "font-size": 16, "font-family": MONO });
    // Séries
    const linha = (serie, cor, largura) => {
      const d = serie.map((p, i) => `${i ? "L" : "M"}${X(quando(p.data))} ${Y(p.C)}`).join(" ");
      svg("path", { d, fill: "none", stroke: cor, "stroke-width": largura, "stroke-linejoin": "round" }, raiz);
      serie.forEach((p) => svg("circle", { cx: X(quando(p.data)), cy: Y(p.C), r: 5, fill: cor }, raiz));
    };
    linha(controle, COR.aqua, 2.5);
    linha(falha, COR.magenta, 3.5);
    falha.filter((p) => p.detectado && fechada.get(p.data)).forEach((p) => {
      svg("circle", { cx: X(quando(p.data)), cy: Y(p.C), r: 11, fill: "none", stroke: COR.texto, "stroke-width": 2.5 }, raiz);
    });
    if (primeiro && dias > 0) {
      const px = X(quando(primeiro.data)), py = Y(primeiro.C);
      svg("line", { x1: px, x2: px, y1: py + 14, y2: py + 58, stroke: COR.texto, "stroke-width": 1.5 }, raiz);
      texto(raiz, px, py + 80, `1º alerta · ${dataBR(quando(primeiro.data))}`, { fill: COR.texto, "font-size": 18, "font-weight": 700, "text-anchor": "middle" });
      texto(raiz, px, py + 102, `${dias} dias antes do laudo`, { fill: COR.lima, "font-size": 16, "text-anchor": "middle", "font-family": MONO });
    }
    // Legenda
    [["BR_MT_165 · laudo de baixa pressão", COR.magenta], ["BR_MT_105 · controle, sem falha", COR.aqua]].forEach(([rotulo, cor], i) => {
      const ly = 16 + i * 24;
      svg("circle", { cx: m.l + 8, cy: ly - 5, r: 6, fill: cor }, raiz);
      texto(raiz, m.l + 22, ly, rotulo, { fill: COR.texto, "font-size": 17 });
    });
    alvo.replaceChildren(raiz);
  }

  /* ── Montagem ── */
  const rosa = $("#rosa");
  const setores = valorEm("mascaras.BR_MT_165_NDVI.rosa_setores");
  if (rosa && setores) desenharRosa(rosa, setores);

  const tempo = $("#tempo");
  if (tempo) {
    desenharTempo(tempo, "NDMI");
    document.querySelectorAll(".alternar button").forEach((botao) => {
      botao.addEventListener("click", () => {
        document.querySelectorAll(".alternar button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
        desenharTempo(tempo, botao.dataset.indice);
      });
    });
  }

  const comparar = $("#antes-depois");
  const corte = $("#corte");
  if (comparar && corte) {
    const aplicar = () => comparar.style.setProperty("--corte", `${corte.value}%`);
    corte.addEventListener("input", aplicar);
    aplicar();
  }

  const zona = valorEm("mascaras.BR_MT_165_NDVI.zonas.0");
  if (zona && zona.pos_img) {
    const { x, y } = zona.pos_img;
    const mapa = $("#zona-mapa");
    if (mapa) {
      // O contorno da zona vem pronto em brmt165-zona1.png; aqui só o pino no centro dela.
      const pino = document.createElement("span");
      pino.className = "pino";
      pino.style.cssText = `left:${x * 100}%;top:${y * 100}%`;
      mapa.append(pino);
    }
    const pinoCelular = $("#pino-celular");
    if (pinoCelular) pinoCelular.style.cssText = `left:calc(10px + ${x} * (100% - 20px));top:calc(10px + ${y} * (100% - 20px))`;
  }

  ajustarEscala();
  const inicial = parseInt(window.location.hash.slice(1), 10);
  mostrar(inicial >= 1 && inicial <= total ? inicial - 1 : 0);
})();
