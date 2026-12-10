/* =========================================================
   ANOTAÇÕES DO LEITOR
   =========================================================

   Permite ao leitor:
     - destacar trechos do texto (selecionar e escolher a cor);
     - desenhar sobre a página (caneta, marca-texto, borracha).

   Tudo fica salvo no próprio navegador (localStorage), separado
   por página do livro. Ao sair e voltar, as anotações reaparecem.
   Nada é enviado a servidor algum. O leitor pode exportar um
   arquivo .json de backup e importá-lo em outro navegador.

   Depende do leitura.js: cada h1 vira uma "section.pagina-secao".
   Este arquivo deve ser carregado DEPOIS do leitura.js.
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {

  "use strict";

  const CHAVE = "principios-econometria:anotacoes:v1";

  const CORES_DESTAQUE = [
    { nome: "Amarelo", valor: "#fff176" },
    { nome: "Verde", valor: "#b9f6ca" },
    { nome: "Azul", valor: "#b3e5fc" },
    { nome: "Rosa", valor: "#f8bbd0" }
  ];

  const CORES_CANETA = [
    { nome: "Preto", valor: "#111111" },
    { nome: "Vermelho", valor: "#d32f2f" },
    { nome: "Azul", valor: "#1565c0" },
    { nome: "Verde", valor: "#2e7d32" }
  ];

  const main =
    document.getElementById("quarto-document-content") ||
    document.querySelector("main.content");

  if (!main) {
    return;
  }


  /* =====================================================
     ARMAZENAMENTO
     ===================================================== */

  let armazenamentoOk = true;

  function carregar() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      const dados = bruto ? JSON.parse(bruto) : null;
      if (dados && dados.v === 1) {
        dados.destaques = dados.destaques || [];
        dados.desenhos = dados.desenhos || {};
        return dados;
      }
    } catch (e) {
      armazenamentoOk = false;
    }
    return { v: 1, destaques: [], desenhos: {} };
  }

  let dados = carregar();

  function salvar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(dados));
      armazenamentoOk = true;
    } catch (e) {
      armazenamentoOk = false;
    }
    atualizarAviso();
  }

  function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }


  /* =====================================================
     PÁGINAS
     ===================================================== */

  function paginas() {
    const lista = Array.from(main.querySelectorAll(".pagina-secao"));
    return lista.length ? lista : [main];
  }

  function idPagina(pagina) {
    if (pagina === main) {
      return "documento";
    }
    const h1 = pagina.querySelector("h1");
    return (h1 && h1.id) || pagina.id || "pagina";
  }

  function paginaAtual() {
    return paginas().find(function (p) {
      return !p.hidden;
    }) || paginas()[0];
  }

  function paginaPorId(id) {
    return paginas().find(function (p) {
      return idPagina(p) === id;
    });
  }


  /* =====================================================
     TEXTO DA PÁGINA
     O texto de referência ignora fórmulas (MathJax altera o
     DOM delas), botões, o simulador e a navegação, para que
     as posições salvas não mudem entre uma visita e outra.
     ===================================================== */

  const IGNORAR =
    ".math, mjx-container, script, style, button, iframe, svg, " +
    ".navegacao-secoes, .anchorjs-link, .anot-canvas, textarea, input";

  const PAIS_SEM_TEXTO =
    /^(TABLE|THEAD|TBODY|TFOOT|TR|UL|OL|DL|COLGROUP|SELECT)$/;

  function nosDeTexto(raiz) {
    const lista = [];
    const walker = document.createTreeWalker(
      raiz,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function (no) {
          const pai = no.parentElement;
          if (!pai || pai.closest(IGNORAR)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      lista.push(n);
    }
    return lista;
  }

  function mapaTexto(raiz) {
    const nos = nosDeTexto(raiz);
    const inicios = [];
    let texto = "";
    nos.forEach(function (n) {
      inicios.push(texto.length);
      texto += n.nodeValue;
    });
    return { nos: nos, inicios: inicios, texto: texto };
  }

  /* Converte posições [inicio, fim) do texto da página em
     trechos de nós de texto. */
  function trechos(mapa, inicio, fim) {
    const lista = [];
    mapa.nos.forEach(function (n, i) {
      const a = mapa.inicios[i];
      const b = a + n.nodeValue.length;
      if (b <= inicio || a >= fim) {
        return;
      }
      lista.push({
        no: n,
        de: Math.max(0, inicio - a),
        ate: Math.min(n.nodeValue.length, fim - a)
      });
    });
    return lista;
  }


  /* =====================================================
     DESTAQUES
     ===================================================== */

  function envolver(trechosLista, destaque) {
    trechosLista.forEach(function (t) {
      const pai = t.no.parentNode;
      if (!pai || PAIS_SEM_TEXTO.test(pai.nodeName)) {
        return;
      }
      const parte = t.no.nodeValue.slice(t.de, t.ate);
      if (!parte.trim()) {
        return;
      }
      let alvo = t.no;
      if (t.de > 0) {
        alvo = alvo.splitText(t.de);
      }
      if (t.ate - t.de < alvo.nodeValue.length) {
        alvo.splitText(t.ate - t.de);
      }
      const mark = document.createElement("mark");
      mark.className = "anot-destaque";
      mark.dataset.anotId = destaque.id;
      mark.style.setProperty("--anot-cor", destaque.cor);
      alvo.parentNode.insertBefore(mark, alvo);
      mark.appendChild(alvo);
    });
  }

  function desembrulhar(id) {
    document
      .querySelectorAll('mark.anot-destaque[data-anot-id="' + id + '"]')
      .forEach(function (mark) {
        const pai = mark.parentNode;
        while (mark.firstChild) {
          pai.insertBefore(mark.firstChild, mark);
        }
        pai.removeChild(mark);
        pai.normalize();
      });
  }

  /* Localiza o trecho salvo: primeiro na posição original;
     se o texto mudou, procura a mesma citação com o mesmo
     contexto (prefixo/sufixo) mais próxima da posição antiga. */
  function localizar(mapa, d) {
    const t = mapa.texto;
    if (t.slice(d.inicio, d.fim) === d.texto) {
      return [d.inicio, d.fim];
    }
    let melhor = null;
    let melhorNota = -Infinity;
    for (let i = t.indexOf(d.texto); i !== -1; i = t.indexOf(d.texto, i + 1)) {
      let nota = -Math.abs(i - d.inicio) / 1000;
      if (d.prefixo && t.slice(Math.max(0, i - d.prefixo.length), i) === d.prefixo) {
        nota += 10;
      }
      const f = i + d.texto.length;
      if (d.sufixo && t.slice(f, f + d.sufixo.length) === d.sufixo) {
        nota += 10;
      }
      if (nota > melhorNota) {
        melhorNota = nota;
        melhor = [i, f];
      }
    }
    return melhor;
  }

  function aplicarDestaque(d) {
    const pagina = paginaPorId(d.pagina);
    if (!pagina) {
      return false;
    }
    const mapa = mapaTexto(pagina);
    const pos = localizar(mapa, d);
    if (!pos) {
      return false;
    }
    envolver(trechos(mapa, pos[0], pos[1]), d);
    return true;
  }

  function criarDestaque(range, cor) {
    const no = range.commonAncestorContainer;
    const elemento = no.nodeType === 1 ? no : no.parentElement;
    const pagina = elemento && elemento.closest(".pagina-secao");
    const raiz = pagina || (main.contains(elemento) ? main : null);
    if (!raiz) {
      return;
    }
    const mapa = mapaTexto(raiz);
    let inicio = -1;
    let fim = -1;
    mapa.nos.forEach(function (n, i) {
      if (!range.intersectsNode(n)) {
        return;
      }
      const de = n === range.startContainer ? range.startOffset : 0;
      const ate = n === range.endContainer ? range.endOffset : n.nodeValue.length;
      if (ate <= de) {
        return;
      }
      if (inicio < 0) {
        inicio = mapa.inicios[i] + de;
      }
      fim = mapa.inicios[i] + ate;
    });
    if (inicio < 0 || fim <= inicio) {
      return;
    }
    const d = {
      id: novoId(),
      pagina: idPagina(raiz),
      inicio: inicio,
      fim: fim,
      texto: mapa.texto.slice(inicio, fim),
      prefixo: mapa.texto.slice(Math.max(0, inicio - 30), inicio),
      sufixo: mapa.texto.slice(fim, fim + 30),
      cor: cor,
      criado: new Date().toISOString()
    };
    if (!d.texto.trim()) {
      return;
    }
    envolver(trechos(mapa, inicio, fim), d);
    dados.destaques.push(d);
    salvar();
  }

  function removerDestaque(id) {
    desembrulhar(id);
    dados.destaques = dados.destaques.filter(function (d) {
      return d.id !== id;
    });
    salvar();
  }

  function mudarCorDestaque(id, cor) {
    const d = dados.destaques.find(function (x) {
      return x.id === id;
    });
    if (!d) {
      return;
    }
    d.cor = cor;
    document
      .querySelectorAll('mark.anot-destaque[data-anot-id="' + id + '"]')
      .forEach(function (m) {
        m.style.setProperty("--anot-cor", cor);
      });
    salvar();
  }


  /* =====================================================
     MENU FLUTUANTE (seleção de texto e clique em destaque)
     ===================================================== */

  const menu = document.createElement("div");
  menu.id = "anot-menu";
  menu.setAttribute("role", "toolbar");
  menu.setAttribute("aria-label", "Destacar trecho");
  menu.hidden = true;
  document.body.appendChild(menu);

  let rangeAtual = null;
  let destaqueAtual = null;

  function mostrarMenu(retangulo, modo) {
    menu.innerHTML = "";
    CORES_DESTAQUE.forEach(function (c) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "anot-cor";
      b.style.background = c.valor;
      b.title = (modo === "editar" ? "Mudar para " : "Destacar em ") + c.nome.toLowerCase();
      b.setAttribute("aria-label", b.title);
      b.addEventListener("mousedown", function (e) {
        e.preventDefault();
      });
      b.addEventListener("click", function () {
        if (modo === "editar" && destaqueAtual) {
          mudarCorDestaque(destaqueAtual, c.valor);
        } else if (rangeAtual) {
          criarDestaque(rangeAtual, c.valor);
          const sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
          }
        }
        esconderMenu();
      });
      menu.appendChild(b);
    });
    if (modo === "editar") {
      const r = document.createElement("button");
      r.type = "button";
      r.className = "anot-remover";
      r.textContent = "Remover";
      r.addEventListener("click", function () {
        if (destaqueAtual) {
          removerDestaque(destaqueAtual);
        }
        esconderMenu();
      });
      menu.appendChild(r);
    }
    menu.hidden = false;
    const larg = menu.offsetWidth;
    const alt = menu.offsetHeight;
    let x = retangulo.left + retangulo.width / 2 - larg / 2;
    x = Math.max(8, Math.min(window.innerWidth - larg - 8, x));
    let y = retangulo.top - alt - 10;
    if (y < 56) {
      y = retangulo.bottom + 10;
    }
    menu.style.left = x + "px";
    menu.style.top = y + "px";
  }

  function esconderMenu() {
    menu.hidden = true;
    rangeAtual = null;
    destaqueAtual = null;
  }

  function verificarSelecao() {
    if (ferramenta !== null) {
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      if (!destaqueAtual) {
        esconderMenu();
      }
      return;
    }
    const range = sel.getRangeAt(0);
    const no = range.commonAncestorContainer;
    const el = no.nodeType === 1 ? no : no.parentElement;
    if (!el || !main.contains(el) || el.closest("#meu-header")) {
      return;
    }
    if (!sel.toString().trim()) {
      return;
    }
    rangeAtual = range.cloneRange();
    destaqueAtual = null;
    const rects = range.getClientRects();
    const ret = rects.length ? rects[0] : range.getBoundingClientRect();
    mostrarMenu(ret, "criar");
  }

  let timerSelecao = null;

  document.addEventListener("selectionchange", function () {
    clearTimeout(timerSelecao);
    timerSelecao = setTimeout(verificarSelecao, 350);
  });

  document.addEventListener("click", function (e) {
    if (menu.contains(e.target)) {
      return;
    }
    const mark = e.target.closest && e.target.closest("mark.anot-destaque");
    const sel = window.getSelection();
    if (mark && ferramenta === null && (!sel || sel.isCollapsed)) {
      destaqueAtual = mark.dataset.anotId;
      rangeAtual = null;
      mostrarMenu(mark.getBoundingClientRect(), "editar");
      return;
    }
    if (!sel || sel.isCollapsed) {
      esconderMenu();
    }
  });

  window.addEventListener("scroll", function () {
    if (!menu.hidden) {
      esconderMenu();
    }
  }, { passive: true });


  /* =====================================================
     DESENHO
     Os traços são guardados em coordenadas relativas à largura
     da página (x/L, y/L). Com outra largura de janela o texto
     se redistribui, então o desenho pode ficar deslocado.
     ===================================================== */

  let ferramenta = null; // null | "caneta" | "marcador" | "borracha"
  let corCaneta = CORES_CANETA[0].valor;
  let corMarcador = CORES_DESTAQUE[0].valor;

  const telas = new Map();

  function telaDa(pagina) {
    let t = telas.get(pagina);
    if (t) {
      return t;
    }
    const canvas = document.createElement("canvas");
    canvas.className = "anot-canvas";
    canvas.setAttribute("aria-hidden", "true");
    pagina.classList.add("anot-pagina");
    pagina.appendChild(canvas);
    t = { canvas: canvas, ctx: canvas.getContext("2d"), largura: 0 };
    telas.set(pagina, t);
    new ResizeObserver(function () {
      ajustar(pagina);
    }).observe(pagina);
    ligarPonteiro(pagina, t);
    ajustar(pagina);
    return t;
  }

  function ajustar(pagina) {
    const t = telas.get(pagina);
    if (!t || pagina.hidden) {
      return;
    }
    const L = pagina.offsetWidth;
    const A = pagina.offsetHeight;
    if (!L || !A) {
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    t.canvas.width = Math.round(L * dpr);
    t.canvas.height = Math.round(A * dpr);
    t.canvas.style.width = L + "px";
    t.canvas.style.height = A + "px";
    t.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    t.largura = L;
    redesenhar(pagina);
  }

  function tracosDe(pagina) {
    const id = idPagina(pagina);
    if (!dados.desenhos[id]) {
      dados.desenhos[id] = [];
    }
    return dados.desenhos[id];
  }

  function desenharTraco(ctx, L, tr) {
    const p = tr.pts;
    if (!p.length) {
      return;
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = tr.cor;
    ctx.fillStyle = tr.cor;
    ctx.globalAlpha = tr.alfa;
    ctx.lineWidth = tr.largura;
    if (tr.alfa < 1) {
      ctx.globalCompositeOperation = "multiply";
    }
    ctx.beginPath();
    ctx.moveTo(p[0][0] * L, p[0][1] * L);
    if (p.length === 1) {
      ctx.arc(p[0][0] * L, p[0][1] * L, tr.largura / 2, 0, 2 * Math.PI);
      ctx.fill();
      ctx.restore();
      return;
    }
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2;
      const my = (p[i][1] + p[i + 1][1]) / 2;
      ctx.quadraticCurveTo(p[i][0] * L, p[i][1] * L, mx * L, my * L);
    }
    const u = p[p.length - 1];
    ctx.lineTo(u[0] * L, u[1] * L);
    ctx.stroke();
    ctx.restore();
  }

  function redesenhar(pagina) {
    const t = telas.get(pagina);
    if (!t) {
      return;
    }
    const L = t.largura;
    t.ctx.clearRect(0, 0, t.canvas.width, t.canvas.height);
    tracosDe(pagina).forEach(function (tr) {
      desenharTraco(t.ctx, L, tr);
    });
  }

  function ligarPonteiro(pagina, t) {
    let atual = null;

    function ponto(e) {
      const r = t.canvas.getBoundingClientRect();
      const L = t.largura || r.width;
      return [(e.clientX - r.left) / L, (e.clientY - r.top) / L];
    }

    function apagarEm(pt) {
      const L = t.largura;
      const raio = 12 / L;
      const lista = tracosDe(pagina);
      const antes = lista.length;
      for (let i = lista.length - 1; i >= 0; i--) {
        const tr = lista[i];
        const alcance = raio + tr.largura / 2 / L;
        if (tr.pts.some(function (q) {
          return Math.hypot(q[0] - pt[0], q[1] - pt[1]) < alcance;
        })) {
          lista.splice(i, 1);
        }
      }
      if (lista.length !== antes) {
        redesenhar(pagina);
        salvar();
      }
    }

    t.canvas.addEventListener("pointerdown", function (e) {
      if (!ferramenta || e.button > 0) {
        return;
      }
      e.preventDefault();
      t.canvas.setPointerCapture(e.pointerId);
      const pt = ponto(e);
      if (ferramenta === "borracha") {
        atual = { borracha: true };
        apagarEm(pt);
        return;
      }
      const marcador = ferramenta === "marcador";
      atual = {
        cor: marcador ? corMarcador : corCaneta,
        largura: marcador ? 16 : 2.5,
        alfa: marcador ? 0.55 : 1,
        pts: [pt]
      };
    });

    t.canvas.addEventListener("pointermove", function (e) {
      if (!atual) {
        return;
      }
      const pt = ponto(e);
      if (atual.borracha) {
        apagarEm(pt);
        return;
      }
      const u = atual.pts[atual.pts.length - 1];
      if (Math.hypot(pt[0] - u[0], pt[1] - u[1]) * t.largura < 1.5) {
        return;
      }
      atual.pts.push(pt);
      redesenhar(pagina);
      desenharTraco(t.ctx, t.largura, atual);
    });

    function terminar() {
      if (!atual) {
        return;
      }
      if (!atual.borracha) {
        atual.pts = atual.pts.map(function (q) {
          return [Math.round(q[0] * 1e4) / 1e4, Math.round(q[1] * 1e4) / 1e4];
        });
        tracosDe(pagina).push(atual);
        redesenhar(pagina);
        salvar();
      }
      atual = null;
    }

    t.canvas.addEventListener("pointerup", terminar);
    t.canvas.addEventListener("pointercancel", terminar);
  }

  function prepararTelas() {
    paginas().forEach(function (p) {
      const id = idPagina(p);
      if ((dados.desenhos[id] && dados.desenhos[id].length) || !p.hidden) {
        telaDa(p);
      }
    });
  }

  /* Quando o leitor troca de página, garante a tela da nova página */
  new MutationObserver(function () {
    const p = paginaAtual();
    if (p) {
      telaDa(p);
      ajustar(p);
    }
  }).observe(main, { attributes: true, subtree: true, attributeFilter: ["hidden"] });


  /* =====================================================
     BARRA DE FERRAMENTAS
     ===================================================== */

  const icone = {
    lapis: '<path d="M200-200h57l391-391-57-57-391 391v57Zm-80 80v-170l528-527q12-11 26.5-17t30.5-6q16 0 31 6t26 18l55 56q12 11 17.5 26t5.5 30q0 16-5.5 30.5T817-647L290-120H120Zm640-584-56-56 56 56Zm-141 85-28-29 57 57-29-28Z"/>',
    marcador: '<path d="m499-287 335-335-52-52-335 335 52 52Zm-261 87q-100-5-149-42T40-349q0-65 53.5-105.5T242-503q39-3 58.5-12.5T320-542q0-26-29.5-39T193-600l7-80q103 8 151.5 41.5T400-542q0 53-38.5 83T248-423q-64 5-96 23.5T120-349q0 35 28 50.5t94 18.5l-4 80Zm280 7L353-358l382-382q20-20 47.5-20t47.5 20l70 70q20 20 20 47.5T900-575L518-193Zm-159 33q-17 4-30-9t-9-30l33-159 165 165-159 33Z"/>',
    borracha: '<path d="M690-240h190v80H610l80-80Zm-500 80-85-85q-23-23-23.5-57t22.5-58l440-456q23-24 56.5-24t56.5 23l199 199q23 23 23 57t-23 57L520-160H190Zm296-80 314-322-198-198-442 456 64 64h262Zm-6-240Z"/>',
    texto: '<path d="M280-160v-520H80v-120h520v120H400v520H280Zm360 0v-320H520v-120h360v120H760v320H640Z"/>'
  };

  function svg(path) {
    return '<svg viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true">' + path + "</svg>";
  }

  const barra = document.createElement("div");
  barra.id = "anot-barra";
  barra.innerHTML =
    '<button type="button" id="anot-abrir" aria-expanded="false" title="Destaques e desenhos">' +
      svg(icone.lapis) + "<span>Anotações</span>" +
    "</button>" +
    '<div id="anot-painel" hidden>' +
      '<div class="anot-linha" role="group" aria-label="Ferramenta">' +
        '<button type="button" class="anot-ferr" data-ferr="" title="Ler e destacar texto (selecione um trecho)">' + svg(icone.texto) + "<span>Texto</span></button>" +
        '<button type="button" class="anot-ferr" data-ferr="caneta" title="Caneta">' + svg(icone.lapis) + "<span>Caneta</span></button>" +
        '<button type="button" class="anot-ferr" data-ferr="marcador" title="Marca-texto livre">' + svg(icone.marcador) + "<span>Marcador</span></button>" +
        '<button type="button" class="anot-ferr" data-ferr="borracha" title="Borracha (apaga traços inteiros)">' + svg(icone.borracha) + "<span>Borracha</span></button>" +
      "</div>" +
      '<div class="anot-linha anot-cores" id="anot-cores" role="group" aria-label="Cor"></div>' +
      '<div class="anot-linha anot-acoes">' +
        '<button type="button" data-acao="desfazer">Desfazer traço</button>' +
        '<button type="button" data-acao="limpar">Limpar esta página</button>' +
        '<button type="button" data-acao="ocultar">Ocultar anotações</button>' +
      "</div>" +
      '<div class="anot-linha anot-acoes">' +
        '<button type="button" data-acao="exportar">Exportar backup</button>' +
        '<button type="button" data-acao="importar">Importar backup</button>' +
        '<input type="file" id="anot-arquivo" accept="application/json,.json" hidden>' +
      "</div>" +
      '<p class="anot-nota" id="anot-nota"></p>' +
    "</div>";
  document.body.appendChild(barra);

  const botaoAbrir = barra.querySelector("#anot-abrir");
  const painel = barra.querySelector("#anot-painel");
  const caixaCores = barra.querySelector("#anot-cores");
  const nota = barra.querySelector("#anot-nota");

  function atualizarAviso() {
    if (!armazenamentoOk) {
      nota.textContent = "Este navegador não permite salvar: as anotações serão perdidas ao sair. Use \"Exportar backup\".";
      nota.classList.add("anot-alerta");
      return;
    }
    nota.classList.remove("anot-alerta");
    const n = dados.destaques.length;
    const t = Object.values(dados.desenhos).reduce(function (s, l) {
      return s + l.length;
    }, 0);
    nota.textContent =
      "Salvas só neste navegador (" + n + " destaque" + (n === 1 ? "" : "s") +
      ", " + t + " traço" + (t === 1 ? "" : "s") + "). " +
      "Para destacar, selecione um trecho do texto. Limpar os dados do navegador apaga as anotações.";
  }

  function desenharCores() {
    caixaCores.innerHTML = "";
    const marcador = ferramenta === "marcador";
    const lista = marcador ? CORES_DESTAQUE : CORES_CANETA;
    const atual = marcador ? corMarcador : corCaneta;
    caixaCores.hidden = !(ferramenta === "caneta" || marcador);
    lista.forEach(function (c) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "anot-cor" + (c.valor === atual ? " ativa" : "");
      b.style.background = c.valor;
      b.title = c.nome;
      b.setAttribute("aria-label", c.nome);
      b.setAttribute("aria-pressed", String(c.valor === atual));
      b.addEventListener("click", function () {
        if (marcador) {
          corMarcador = c.valor;
        } else {
          corCaneta = c.valor;
        }
        desenharCores();
      });
      caixaCores.appendChild(b);
    });
  }

  function escolherFerramenta(f) {
    ferramenta = f || null;
    document.body.classList.toggle("anot-desenhando", ferramenta !== null);
    document.body.dataset.anotFerramenta = ferramenta || "";
    barra.querySelectorAll(".anot-ferr").forEach(function (b) {
      const ativo = (b.dataset.ferr || null) === ferramenta;
      b.classList.toggle("ativa", ativo);
      b.setAttribute("aria-pressed", String(ativo));
    });
    if (ferramenta) {
      esconderMenu();
      const p = paginaAtual();
      if (p) {
        telaDa(p);
        ajustar(p);
      }
      if (document.body.classList.contains("anot-ocultas")) {
        alternarVisibilidade();
      }
    }
    desenharCores();
  }

  function alternarVisibilidade() {
    const oculto = document.body.classList.toggle("anot-ocultas");
    barra.querySelector('[data-acao="ocultar"]').textContent =
      oculto ? "Mostrar anotações" : "Ocultar anotações";
    if (oculto && ferramenta) {
      escolherFerramenta(null);
    }
  }

  botaoAbrir.addEventListener("click", function () {
    const abrir = painel.hidden;
    painel.hidden = !abrir;
    botaoAbrir.setAttribute("aria-expanded", String(abrir));
    if (!abrir) {
      escolherFerramenta(null);
    } else {
      atualizarAviso();
    }
  });

  barra.querySelectorAll(".anot-ferr").forEach(function (b) {
    b.addEventListener("click", function () {
      escolherFerramenta(b.dataset.ferr);
    });
  });

  barra.querySelector('[data-acao="desfazer"]').addEventListener("click", function () {
    const p = paginaAtual();
    const lista = p ? tracosDe(p) : [];
    if (lista.length) {
      lista.pop();
      redesenhar(p);
      salvar();
    }
  });

  barra.querySelector('[data-acao="limpar"]').addEventListener("click", function () {
    const p = paginaAtual();
    if (!p) {
      return;
    }
    const id = idPagina(p);
    const nDest = dados.destaques.filter(function (d) {
      return d.pagina === id;
    }).length;
    const nTrac = (dados.desenhos[id] || []).length;
    if (!nDest && !nTrac) {
      return;
    }
    if (!window.confirm("Apagar " + nDest + " destaque(s) e " + nTrac + " traço(s) desta página?")) {
      return;
    }
    dados.destaques
      .filter(function (d) {
        return d.pagina === id;
      })
      .forEach(function (d) {
        desembrulhar(d.id);
      });
    dados.destaques = dados.destaques.filter(function (d) {
      return d.pagina !== id;
    });
    dados.desenhos[id] = [];
    redesenhar(p);
    salvar();
  });

  barra.querySelector('[data-acao="ocultar"]').addEventListener("click", alternarVisibilidade);

  barra.querySelector('[data-acao="exportar"]').addEventListener("click", function () {
    const blob = new Blob([JSON.stringify(dados, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "anotacoes-principios-de-econometria.json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  });

  const arquivo = barra.querySelector("#anot-arquivo");

  barra.querySelector('[data-acao="importar"]').addEventListener("click", function () {
    arquivo.value = "";
    arquivo.click();
  });

  arquivo.addEventListener("change", function () {
    const f = arquivo.files && arquivo.files[0];
    if (!f) {
      return;
    }
    f.text().then(function (txt) {
      const novo = JSON.parse(txt);
      if (!novo || novo.v !== 1 || !Array.isArray(novo.destaques)) {
        throw new Error("formato");
      }
      if (!window.confirm("Substituir as anotações deste navegador pelas do arquivo?")) {
        return;
      }
      dados = { v: 1, destaques: novo.destaques, desenhos: novo.desenhos || {} };
      salvar();
      window.location.reload();
    }).catch(function () {
      nota.textContent = "Não foi possível ler esse arquivo de anotações.";
      nota.classList.add("anot-alerta");
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      esconderMenu();
      if (ferramenta) {
        escolherFerramenta(null);
      }
    }
  });


  /* =====================================================
     INICIALIZAÇÃO
     ===================================================== */

  setTimeout(function () {
    /* Destaques cujo texto não existe mais (o livro foi revisto)
       continuam guardados, mas não aparecem. */
    dados.destaques.forEach(aplicarDestaque);
    prepararTelas();
    escolherFerramenta(null);
    atualizarAviso();
  }, 0);

});
