document.addEventListener("DOMContentLoaded", function () {

  /* =====================================================
     ELEMENTOS PRINCIPAIS
     ===================================================== */

  const main =
    document.getElementById("quarto-document-content") ||
    document.querySelector("main.content");

  const header = document.getElementById("meu-header");
  const readButton = document.getElementById("botao-leitura");


  /* =====================================================
     TÍTULO CENTRALIZADO NO HEADER
     ===================================================== */

  const headerTitulo =
    document.querySelector("#meu-header .header-titulo");

  const tituloPrincipal =
    document.querySelector("#title-block-header .title");

  if (headerTitulo && tituloPrincipal) {
    headerTitulo.textContent = tituloPrincipal.textContent;
  }


  /* =====================================================
     ALTURA DO HEADER
     ===================================================== */

  function headerHeight() {
    return header
      ? header.getBoundingClientRect().height
      : 0;
  }


  /* =====================================================
     CELULAR: ABRIR SOMENTE COM O ÍNDICE
     =====================================================

     No celular (até 768px) o livro abre mostrando apenas o
     índice, em tela cheia. Ao tocar em um item, o índice é
     escondido e o conteúdo da seção é exibido. O botão
     "Índice", no cabeçalho, volta para o índice.
     ===================================================== */

  const telaCelular =
    window.matchMedia("(max-width: 768px)");

  function mostrarIndiceCelular() {

    if (!telaCelular.matches) {
      return;
    }

    /* O modo leitura não se aplica ao índice em tela cheia */
    if (
      readButton &&
      document.body.classList.contains("modo-leitura")
    ) {
      readButton.click();
    }

    document.body.classList.add("mostrando-indice");

    document.body.classList.remove("subindice-aberto");

    window.scrollTo(0, 0);

    const sidebarIndice =
      document.getElementById("quarto-sidebar-toc-left");

    if (sidebarIndice) {
      sidebarIndice.scrollTop = 0;
    }

  }

  function esconderIndiceCelular() {

    document.body.classList.remove("mostrando-indice");

  }


  if (header) {

    const indiceButton =
      document.createElement("button");

    indiceButton.id = "botao-indice";

    indiceButton.type = "button";

    indiceButton.setAttribute(
      "aria-label",
      "Voltar ao índice"
    );

    indiceButton.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg"
           width="24"
           height="24"
           viewBox="0 -960 960 960"
           fill="currentColor"
           aria-hidden="true">
        <path d="M120-240v-80h720v80H120Zm0-200v-80h720v80H120Zm0-200v-80h720v80H120Z"/>
      </svg>
      Índice
    `;

    indiceButton.addEventListener(
      "click",
      mostrarIndiceCelular
    );

    header.insertBefore(
      indiceButton,
      readButton
        ? readButton.nextSibling
        : header.firstChild
    );

  }


  /* Com o índice aberto, o botão "Modo de leitura" fecha o índice
     e abre o conteúdo. Este ouvinte vem antes do que alterna o modo
     leitura, que então o ativa normalmente. */

  if (readButton) {

    readButton.addEventListener(
      "click",
      function () {

        if (
          telaCelular.matches &&
          document.body.classList.contains("mostrando-indice")
        ) {

          esconderIndiceCelular();

          window.scrollTo(0, 0);

        }

      }
    );

  }


  /* Tocar em um item do índice abre o conteúdo.
     Este ouvinte é registrado antes do que troca de página,
     para o conteúdo já estar visível quando a rolagem ocorrer. */

  document.addEventListener(
    "click",
    function (event) {

      if (event.target.closest("#TOC a[href^='#']")) {
        esconderIndiceCelular();
      }

    }
  );


  /* Ao voltar para a tela larga, o índice em tela cheia sai */

  telaCelular.addEventListener(
    "change",
    function () {

      if (!telaCelular.matches) {
        esconderIndiceCelular();
      }

    }
  );


  /* Abertura no celular: o índice fica recolhido e o livro abre
     na capa (ou na seção indicada no endereço). O botão "Índice",
     no cabeçalho, mostra o índice em tela cheia. */


  /* =====================================================
     MODO LEITURA
     ===================================================== */

  if (readButton) {

    const menuIcon = `
      <svg xmlns="http://www.w3.org/2000/svg"
           width="24"
           height="24"
           viewBox="0 -960 960 960"
           fill="currentColor"
           aria-hidden="true">

        <path d="M120-240v-80h720v80H120Zm0-200v-80h720v80H120Zm0-200v-80h720v80H120Z"/>

      </svg>
    `;


    const bookIcon = `
      <svg xmlns="http://www.w3.org/2000/svg"
           width="24"
           height="24"
           viewBox="0 -960 960 960"
           fill="currentColor"
           aria-hidden="true">

        <path d="M440-278v-394q-41-24-87-36t-93-12q-36 0-71.5 7T120-692v396q35-12 69.5-18t70.5-6q47 0 91.5 10.5T440-278Zm40 118q-48-38-104-59t-116-21q-42 0-82.5 11T100-198q-21 11-40.5-1T40-234v-482q0-11 5.5-21T62-752q46-24 96-36t102-12q74 0 126 17t112 52q11 6 16.5 14t5.5 21v418q44-21 88.5-31.5T700-320q36 0 70.5 6t69.5 18v-481q15 5 29.5 11t28.5 14q11 5 16.5 15t5.5 21v482q0 23-19.5 35t-40.5 1q-37-20-77.5-31T700-240q-60 0-116 21t-104 59Zm140-240v-440l120-40v440l-120 40Zm-340-99Z"/>

      </svg>
    `;


    function updateReadButton() {

      const active =
        document.body.classList.contains("modo-leitura");

      readButton.innerHTML =
        active
          ? menuIcon
          : `${bookIcon} Modo de leitura`;

      readButton.setAttribute(
        "title",
        active
          ? "Voltar ao modo normal"
          : "Modo leitura"
      );

      readButton.setAttribute(
        "aria-label",
        active
          ? "Voltar ao modo normal"
          : "Ativar modo leitura"
      );
    }


    readButton.addEventListener("click", function () {

      document.body.classList.toggle("modo-leitura");

      updateReadButton();

    });


    updateReadButton();

  }


  /* =====================================================
     BAIXAR PDF
     =====================================================

     Abre a janela de impressão do navegador com o livro
     inteiro (as regras @media print do styles.css mostram
     todas as páginas e escondem a interface). Basta escolher
     "Salvar como PDF" como destino.
     ===================================================== */

  const pdfButton = document.getElementById("botao-pdf");

  if (pdfButton) {

    pdfButton.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg"
           width="24"
           height="24"
           viewBox="0 -960 960 960"
           fill="currentColor"
           aria-hidden="true">
        <path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z"/>
      </svg>
      Baixar PDF
    `;

    pdfButton.setAttribute(
      "title",
      "Abre a janela de impressão com o livro completo; escolha \"Salvar como PDF\""
    );

    pdfButton.addEventListener("click", function () {
      window.print();
    });

  }

  /* Impressão a partir do menu do navegador no celular:
     o índice em tela cheia não deve esconder o texto. */

  window.addEventListener("beforeprint", function () {
    document.body.classList.remove("mostrando-indice");
    document.body.classList.remove("subindice-aberto");
  });


  /* =====================================================
     PESQUISA NO ÍNDICE LATERAL
     ===================================================== */

  function normalize(text) {

    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  }


  function addTocSearch() {

    const sidebar =
      document.getElementById(
        "quarto-sidebar-toc-left"
      );

    const toc =
      document.getElementById("TOC");

    if (!sidebar || !toc) {
      return false;
    }


    if (
      document.getElementById(
        "toc-pesquisa-container"
      )
    ) {
      return true;
    }


    const container =
      document.createElement("div");

    container.id =
      "toc-pesquisa-container";


    const icone =
      document.createElement("span");

    icone.className =
      "material-symbols-outlined toc-pesquisa-icone";

    icone.setAttribute(
      "aria-hidden",
      "true"
    );

    icone.textContent = "search";


    const input =
      document.createElement("input");

    input.id =
      "toc-pesquisa";

    input.type =
      "search";

    input.placeholder =
      "Pesquisar no índice";

    input.setAttribute(
      "aria-label",
      "Pesquisar no índice"
    );


    container.append(
      icone,
      input
    );


    sidebar.insertBefore(
      container,
      toc
    );


    input.addEventListener(
      "input",
      function () {

        const term =
          normalize(input.value);

        const items =
          toc.querySelectorAll("li");

        const links =
          toc.querySelectorAll(
            "a.nav-link"
          );


        sidebar.classList.toggle(
          "toc-pesquisando",
          Boolean(term)
        );


        items.forEach(
          function (item) {

            item.classList.toggle(
              "toc-item-oculto",
              Boolean(term)
            );

          }
        );


        if (!term) {
          return;
        }


        links.forEach(
          function (link) {

            if (
              !normalize(
                link.textContent
              ).includes(term)
            ) {
              return;
            }


            let item =
              link.closest("li");


            while (
              item &&
              item !== toc
            ) {

              item.classList.remove(
                "toc-item-oculto"
              );

              item =
                item.parentElement.closest(
                  "li"
                );

            }

          }
        );

      }
    );


    return true;

  }


  let attempts = 0;


  const tocTimer =
    setInterval(
      function () {

        attempts += 1;

        if (
          addTocSearch() ||
          attempts >= 100
        ) {

          clearInterval(
            tocTimer
          );

        }

      },
      100
    );


  if (!main) {
    return;
  }


  /* =====================================================
     IDENTIFICA OS H1 PRINCIPAIS
     ===================================================== */

  /* O h1 do bloco de título do Quarto (escondido pelo CSS,
     substituído pela capa) não vira página. */

  const headings =
    Array.from(
      main.querySelectorAll("h1")
    ).filter(function (heading) {
      return !heading.closest("#title-block-header");
    });


  if (headings.length < 2) {
    return;
  }


  /* =====================================================
     CADA H1 PRINCIPAL VIRA UMA PÁGINA
     ===================================================== */

  const pages =
    headings.map(
      function (heading, index) {

        if (!heading.id) {

          heading.id =
            `secao-${index + 1}`;

        }


        const quartoSection =
          heading.closest(
            "section"
          );


        if (
          quartoSection &&
          main.contains(quartoSection)
        ) {

          quartoSection.classList.add(
            "pagina-secao"
          );

          return quartoSection;

        }


        const nextHeading =
          headings[index + 1];

        const nodes = [];


        for (
          let node = heading;
          node && node !== nextHeading;
          node = node.nextElementSibling
        ) {

          nodes.push(node);

        }


        const page =
          document.createElement(
            "section"
          );

        page.className =
          "pagina-secao";


        heading.parentElement.insertBefore(
          page,
          heading
        );


        nodes.forEach(
          function (node) {

            page.appendChild(node);

          }
        );


        return page;

      }
    );


  /* =====================================================
     NOTAS DE RODAPÉ
     =====================================================

     O Quarto/Pandoc normalmente coloca todas as notas
     em uma única section.footnotes no final do documento.

     Aqui identificamos quais notas pertencem a cada
     página/seção para mostrar somente as notas utilizadas
     naquela seção.
     ===================================================== */

  const footnotesSection =
    main.querySelector(
      "section.footnotes"
    );


  const footnoteItemsByPage =
    new Map();


  if (footnotesSection) {

    const footnoteItems =
      Array.from(
        footnotesSection.querySelectorAll(
          "li[id]"
        )
      );


    /* ---------------------------------------------------
       Mantém a numeração original
       --------------------------------------------------- */

    footnoteItems.forEach(
      function (item, index) {

        item.setAttribute(
          "value",
          String(index + 1)
        );

      }
    );


    /* ---------------------------------------------------
       Mapa ID → nota
       --------------------------------------------------- */

    const itemById =
      new Map();


    footnoteItems.forEach(
      function (item) {

        itemById.set(
          item.id,
          item
        );

      }
    );


    /* ---------------------------------------------------
       Inicializa o conjunto de notas de cada página
       --------------------------------------------------- */

    pages.forEach(
      function (page) {

        footnoteItemsByPage.set(
          page,
          new Set()
        );

      }
    );


    /* ---------------------------------------------------
       Descobre em qual página cada nota é utilizada
       --------------------------------------------------- */

    const footnoteRefs =
      main.querySelectorAll(
        "a.footnote-ref[href^='#']"
      );


    footnoteRefs.forEach(
      function (ref) {

        const page =
          ref.closest(
            ".pagina-secao"
          );


        const href =
          ref.getAttribute(
            "href"
          );


        if (!href) {
          return;
        }


        const id =
          decodeURIComponent(
            href.slice(1)
          );


        const item =
          itemById.get(id);


        if (
          page &&
          item &&
          footnoteItemsByPage.has(page)
        ) {

          footnoteItemsByPage
            .get(page)
            .add(item);

        }

      }
    );


    /* ---------------------------------------------------
       Inicialmente esconde as notas.
       updateFootnotes() exibirá as notas da página ativa.
       --------------------------------------------------- */

    footnotesSection.hidden = true;

  }


  /* =====================================================
     ATUALIZA AS NOTAS DA PÁGINA ATIVA
     ===================================================== */

  function updateFootnotes(page) {

    if (!footnotesSection) {
      return;
    }


    const activeItems =
      footnoteItemsByPage.get(page) ||
      new Set();


    footnotesSection
      .querySelectorAll("li[id]")
      .forEach(
        function (item) {

          item.hidden =
            !activeItems.has(item);

        }
      );


    footnotesSection.hidden =
      activeItems.size === 0;

  }


  /* =====================================================
     ROLAGEM GENÉRICA
     ===================================================== */

  function scrollToTarget(target, instantaneo) {

    if (!target) {
      return;
    }


    const top =
      target.getBoundingClientRect().top +
      window.scrollY -
      headerHeight() -
      16;


    window.scrollTo({

      top: Math.max(0, top),

      behavior: instantaneo ? "instant" : "smooth"

    });

  }


  /* =====================================================
     NOTAS DE RODAPÉ — NAVEGAÇÃO INTERNA
     =====================================================

     IMPORTANTE:

     O clique em uma referência de nota NÃO deve:

       - alterar a página;
       - alterar o hash;
       - chamar showPage();
       - chamar openCurrentHash();
       - abrir uma página vazia.

     Ele simplesmente localiza a nota e rola até ela.
     ===================================================== */

  document.addEventListener(
    "click",
    function (event) {

      const ref =
        event.target.closest(
          "a.footnote-ref[href^='#']"
        );


      if (!ref) {
        return;
      }


      /* Impede a navegação padrão do navegador */
      event.preventDefault();


      /* Impede outros handlers de tratarem o hash */
      event.stopPropagation();


      const href =
        ref.getAttribute(
          "href"
        );


      if (!href) {
        return;
      }


      const id =
        decodeURIComponent(
          href.slice(1)
        );


      const target =
        document.getElementById(
          id
        );


      if (!target) {
        return;
      }


      /* A nota já deve estar visível graças ao
         updateFootnotes() da página atual. */

      scrollToTarget(
        target
      );

    },
    true
  );


  /* =====================================================
     VOLTAR DA NOTA PARA O TEXTO
     =====================================================

     O Pandoc normalmente cria links como:

       <a href="#fnref-1">↩︎</a>

     ou estruturas semelhantes dentro da nota.

     Também interceptamos esses links para impedir que
     o sistema de páginas interprete a referência como
     uma nova página.
     ===================================================== */

  document.addEventListener(
    "click",
    function (event) {

      const link =
        event.target.closest(
          "section.footnotes a[href^='#']"
        );


      if (!link) {
        return;
      }


      event.preventDefault();
      event.stopPropagation();


      const href =
        link.getAttribute(
          "href"
        );


      if (!href) {
        return;
      }


      const id =
        decodeURIComponent(
          href.slice(1)
        );


      const target =
        document.getElementById(
          id
        );


      if (!target) {
        return;
      }


      scrollToTarget(
        target
      );

    },
    true
  );


  /* =====================================================
     SUBÍNDICE DIREITO
     ===================================================== */

  const rightIndex =
    document.createElement(
      "aside"
    );


  rightIndex.id =
    "subindice-direito";


  rightIndex.setAttribute(
    "aria-label",
    "Subíndice da página atual"
  );


  document.body.appendChild(
    rightIndex
  );


  let rightIndexEntries = [];


  /* =====================================================
     CELULAR: SUBÍNDICE QUE DESLIZA DA DIREITA
     =====================================================

     No celular o subíndice "Nesta página" vira um painel que
     desliza da direita para a esquerda. Abre pelo botão do
     cabeçalho ou arrastando a partir da borda direita; fecha
     tocando fora dele, em um item, ou arrastando para a direita.
     ===================================================== */

  const subindiceOverlay =
    document.createElement("div");

  subindiceOverlay.id = "subindice-overlay";

  document.body.appendChild(subindiceOverlay);


  function abrirSubindice() {

    if (
      !telaCelular.matches ||
      rightIndex.hidden ||
      document.body.classList.contains("mostrando-indice")
    ) {
      return;
    }

    document.body.classList.add("subindice-aberto");

  }


  function fecharSubindice() {

    document.body.classList.remove("subindice-aberto");

  }


  if (header) {

    const subindiceButton =
      document.createElement("button");

    subindiceButton.id = "botao-subindice";

    subindiceButton.type = "button";

    subindiceButton.setAttribute(
      "aria-label",
      "Mostrar o índice desta página"
    );

    subindiceButton.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg"
           width="24"
           height="24"
           viewBox="0 -960 960 960"
           fill="currentColor"
           aria-hidden="true">
        <path d="M400-240v-80h440v80H400Zm0-200v-80h440v80H400Zm0-200v-80h440v80H400ZM160-240q-17 0-28.5-11.5T120-280q0-17 11.5-28.5T160-320q17 0 28.5 11.5T200-280q0 17-11.5 28.5T160-240Zm0-200q-17 0-28.5-11.5T120-480q0-17 11.5-28.5T160-520q17 0 28.5 11.5T200-480q0 17-11.5 28.5T160-440Zm0-200q-17 0-28.5-11.5T120-680q0-17 11.5-28.5T160-720q17 0 28.5 11.5T200-680q0 17-11.5 28.5T160-640Z"/>
      </svg>
      Nesta página
    `;

    subindiceButton.addEventListener(
      "click",
      function () {

        if (
          document.body.classList.contains("subindice-aberto")
        ) {
          fecharSubindice();
        } else {
          abrirSubindice();
        }

      }
    );

    const logosHeader =
      header.querySelector(".header-direita");

    header.insertBefore(
      subindiceButton,
      logosHeader
    );

  }


  subindiceOverlay.addEventListener(
    "click",
    fecharSubindice
  );


  /* Tocar em um item fecha o painel (a rolagem é feita pelo
     ouvinte do próprio item). */

  rightIndex.addEventListener(
    "click",
    function (event) {

      if (event.target.closest("a")) {
        fecharSubindice();
      }

    }
  );


  telaCelular.addEventListener(
    "change",
    fecharSubindice
  );


  /* Gestos no celular:
       - arrastar da borda direita para a esquerda abre o subíndice;
       - com o subíndice aberto, arrastar para a direita o fecha;
       - no texto, arrastar vira a página como num livro: a folha
         acompanha o dedo, girando sobre a "lombada" à esquerda, e
         a página seguinte (ou anterior) aparece por baixo; ao
         soltar, a folha termina de virar ou volta ao lugar.
     O gesto de troca de página é ignorado quando começa em blocos
     que rolam na horizontal (código, tabelas, fórmulas), no
     simulador, nas bordas da tela, durante o desenho das anotações
     ou com texto selecionado. */

  const ZONA_SEM_GESTO =
    "pre, table, .sourceCode, mjx-container, .math.display, " +
    "iframe, canvas, input, textarea, select, " +
    "#anot-barra, #anot-menu, #subindice-direito, " +
    "#quarto-sidebar-toc-left, #meu-header";

  const semMovimento =
    window.matchMedia("(prefers-reduced-motion: reduce)");

  const ANGULO_MAX = 100; // passa de 90° para a folha sumir de vista

  function rolaNaHorizontal(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 2) {
        const ox = getComputedStyle(n).overflowX;
        if (ox === "auto" || ox === "scroll") {
          return true;
        }
      }
    }
    return false;
  }

  function indiceAtual() {
    return pages.findIndex(function (p) {
      return !p.hidden;
    });
  }

  /* Mostra uma página fora do fluxo, alinhada ao topo da tela,
     por cima ("cima") ou por baixo ("baixo") da página atual. */
  /* A página sobreposta vira uma "janela" do tamanho da tela,
     mostrando o mesmo trecho que o leitor via (deslocamento).
     Assim só a parte visível é desenhada e girada: girar uma
     página inteira, que pode ter dezenas de milhares de pixels de
     altura, esgota a memória gráfica do celular. */
  function sobrepor(pagina, camada, deslocamento) {
    const pai = pagina.parentElement;
    pai.classList.add("paginas-folheaveis");
    if (!pai.style.minHeight) {
      pai.style.minHeight = pai.offsetHeight + "px"; // mantém a rolagem
    }
    const topoPai = pai.getBoundingClientRect().top;
    pagina.hidden = false;
    pagina.classList.add("sobreposta", "sobreposta-" + camada);
    pagina.style.top = (headerHeight() - topoPai) + "px";
    pagina.style.height = (window.innerHeight - headerHeight()) + "px";
    pagina.scrollTop = Math.max(0, deslocamento || 0);
  }

  function desfazerSobreposicao(pagina, esconder) {
    pagina.classList.remove("sobreposta", "sobreposta-cima", "sobreposta-baixo", "sobreposta-folha");
    pagina.style.top = "";
    pagina.style.height = "";
    pagina.scrollTop = 0;
    const pai = pagina.parentElement;
    if (pai && !pai.querySelector(".sobreposta")) {
      pai.style.minHeight = "";
    }
    if (esconder) {
      pagina.hidden = true;
    }
  }

  /* Eixo de rotação: a lombada (borda esquerda) na altura do meio
     da tela, como se o leitor segurasse o livro aberto. */
  function prepararVirada(pagina) {
    pagina.style.transformOrigin = "0px 50%";
    pagina.classList.add("virando");
  }

  function poseVirada(pagina, fracao) {
    /* fracao: 0 = folha deitada; 1 = folha virada por completo */
    const f = Math.max(0, Math.min(1, fracao));
    pagina.style.transform =
      "perspective(1400px) rotateY(" + (-ANGULO_MAX * f) + "deg)";
    pagina.style.setProperty("--sombra-virada", (0.5 * f).toFixed(3));
  }

  function limparVirada(pagina) {
    pagina.classList.remove("virando");
    pagina.style.transform = "";
    pagina.style.transformOrigin = "";
    pagina.style.removeProperty("--sombra-virada");
  }

  function animarFracao(pagina, de, ate, duracao, aoTerminar) {
    if (semMovimento.matches || duracao <= 0) {
      poseVirada(pagina, ate);
      aoTerminar();
      return;
    }
    const t0 = performance.now();
    function passo(agora) {
      const u = Math.min(1, (agora - t0) / duracao);
      const suave = 1 - Math.pow(1 - u, 3);
      poseVirada(pagina, de + (ate - de) * suave);
      if (u < 1) {
        requestAnimationFrame(passo);
      } else {
        aoTerminar();
      }
    }
    requestAnimationFrame(passo);
  }

  let virandoAgora = false;
  let toqueInicio = null;
  let arrasto = null;

  /* Início do arrasto em uma direção: prepara a folha que gira
     e a página que aparece por baixo dela. */
  function iniciarDirecao(a, direcao) {
    encerrarDirecao(a);
    a.direcao = direcao;
    if (direcao === 1) {
      /* Para frente: o trecho visível da atual gira; a próxima
         fica por baixo, a partir do seu início. */
      a.folha = pages[a.atual];
      a.fundo = pages[a.atual + 1];
      const desl = headerHeight() - a.folha.getBoundingClientRect().top;
      sobrepor(a.fundo, "baixo", 0);
      sobrepor(a.folha, "folha", desl);
    } else {
      /* Para trás: o início da anterior desce girando por cima. */
      a.folha = pages[a.atual - 1];
      a.fundo = null;
      sobrepor(a.folha, "cima", 0);
    }
    prepararVirada(a.folha);
    poseVirada(a.folha, direcao === 1 ? 0 : 1);
  }

  function encerrarDirecao(a) {
    if (!a.direcao) {
      return;
    }
    limparVirada(a.folha);
    if (a.direcao === 1) {
      desfazerSobreposicao(a.folha, false);
      desfazerSobreposicao(a.fundo, true);
    } else {
      desfazerSobreposicao(a.folha, true);
    }
    a.direcao = 0;
    a.folha = null;
    a.fundo = null;
  }

  function concluir(a, velocidade) {
    const andou = a.direcao === 1 ? a.fracao : 1 - a.fracao;
    const vira = andou > 0.25 || velocidade > 0.45;
    virandoAgora = true;

    if (a.direcao === 1 && vira) {
      animarFracao(a.folha, a.fracao, 1, 260 * (1 - a.fracao) + 60, function () {
        limparVirada(a.folha);
        desfazerSobreposicao(a.folha, false);
        desfazerSobreposicao(a.fundo, false);
        showPage(a.atual + 1, headings[a.atual + 1], true, true);
        virandoAgora = false;
      });
      return;
    }

    if (a.direcao === -1 && vira) {
      animarFracao(a.folha, a.fracao, 0, 260 * a.fracao + 60, function () {
        limparVirada(a.folha);
        desfazerSobreposicao(a.folha, false);
        showPage(a.atual - 1, headings[a.atual - 1], true, true);
        virandoAgora = false;
      });
      return;
    }

    /* Não virou: a folha volta ao lugar. */
    animarFracao(a.folha, a.fracao, a.direcao === 1 ? 0 : 1, 200, function () {
      encerrarDirecao(a);
      virandoAgora = false;
    });
  }

  document.addEventListener(
    "touchstart",
    function (event) {

      arrasto = null;

      if (event.touches.length !== 1 || virandoAgora) {
        toqueInicio = null;
        return;
      }

      const toque = event.touches[0];
      const alvo = event.target instanceof Element ? event.target : null;
      const corpo = document.body.classList;
      const selecao = window.getSelection();

      toqueInicio = {
        x: toque.clientX,
        y: toque.clientY,
        t: Date.now(),
        podePaginar:
          telaCelular.matches &&
          !!alvo &&
          !alvo.closest(ZONA_SEM_GESTO) &&
          !rolaNaHorizontal(alvo) &&
          toque.clientX >= 24 &&
          toque.clientX <= window.innerWidth - 40 &&
          !corpo.contains("subindice-aberto") &&
          !corpo.contains("mostrando-indice") &&
          !corpo.contains("anot-desenhando") &&
          !(selecao && !selecao.isCollapsed)
      };

    },
    { passive: true }
  );

  document.addEventListener(
    "touchmove",
    function (event) {

      if (!toqueInicio || !toqueInicio.podePaginar) {
        return;
      }

      const toque = event.touches[0];
      const dx = toque.clientX - toqueInicio.x;
      const dy = toque.clientY - toqueInicio.y;

      if (!arrasto) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
          return;
        }
        if (Math.abs(dx) < Math.abs(dy) * 1.3) {
          toqueInicio.podePaginar = false; // é rolagem vertical
          return;
        }
        const atual = indiceAtual();
        if (atual < 0) {
          toqueInicio.podePaginar = false;
          return;
        }
        arrasto = { atual: atual, direcao: 0, fracao: 0, folha: null, fundo: null };
      }

      event.preventDefault();

      const largura = window.innerWidth;
      const a = arrasto;

      if (dx < 0) {
        if (a.atual >= pages.length - 1) {
          encerrarDirecao(a); // última página: nada a virar
          return;
        }
        if (a.direcao !== 1) {
          iniciarDirecao(a, 1);
        }
        a.fracao = Math.min(1, -dx / largura);
      } else {
        if (a.atual <= 0) {
          encerrarDirecao(a); // primeira página: nada a desvirar
          return;
        }
        if (a.direcao !== -1) {
          iniciarDirecao(a, -1);
        }
        a.fracao = 1 - Math.min(1, dx / largura);
      }

      poseVirada(a.folha, a.fracao);

    },
    { passive: false }
  );

  document.addEventListener(
    "touchend",
    function (event) {

      if (!toqueInicio || !telaCelular.matches) {
        toqueInicio = null;
        return;
      }

      const toque = event.changedTouches[0];
      const dx = toque.clientX - toqueInicio.x;
      const dy = toque.clientY - toqueInicio.y;
      const inicio = toqueInicio;
      const velocidade = Math.abs(dx) / Math.max(1, Date.now() - inicio.t);

      toqueInicio = null;

      if (arrasto) {
        const a = arrasto;
        arrasto = null;
        if (a.direcao) {
          concluir(a, velocidade);
        }
        return;
      }

      /* Gestos do subíndice */
      if (
        Math.abs(dx) < 60 ||
        Math.abs(dx) < Math.abs(dy) * 1.5
      ) {
        return;
      }

      if (dx < 0 && inicio.x > window.innerWidth - 40) {
        abrirSubindice();
      } else if (
        dx > 0 &&
        document.body.classList.contains("subindice-aberto")
      ) {
        fecharSubindice();
      }

    },
    { passive: true }
  );

  document.addEventListener(
    "touchcancel",
    function () {
      if (arrasto) {
        const a = arrasto;
        arrasto = null;
        if (a.direcao) {
          a.fracao = a.direcao === 1 ? 0 : 1;
          encerrarDirecao(a);
        }
      }
      toqueInicio = null;
    },
    { passive: true }
  );


  /* =====================================================
     ATUALIZA SUBÍNDICE DIREITO
     ===================================================== */

  function updateRightIndex(page) {

    rightIndex.innerHTML = "";

    rightIndexEntries = [];


    const subtitles =
      Array.from(
        page.querySelectorAll(
          "h2, h3"
        )
      );


    rightIndex.hidden =
      subtitles.length === 0;


    document.body.classList.toggle(
      "sem-subindice",
      rightIndex.hidden
    );

    fecharSubindice();


    if (!subtitles.length) {
      return;
    }


    const title =
      document.createElement(
        "h2"
      );


    title.textContent =
      "Nesta página";


    const list =
      document.createElement(
        "ul"
      );


    const mainHeading =
      page.querySelector(
        "h1"
      );


    /* ---------------------------------------------------
       Título principal
       --------------------------------------------------- */

    if (mainHeading) {

      const mainItem =
        document.createElement(
          "li"
        );


      const mainLink =
        document.createElement(
          "a"
        );


      mainLink.className =
        "subindice-principal";


      mainLink.href =
        `#${mainHeading.id}`;


      mainLink.textContent =
        mainHeading.textContent;


      mainLink.addEventListener(
        "click",
        function (event) {

          event.preventDefault();


          history.pushState(
            null,
            "",
            `#${encodeURIComponent(
              mainHeading.id
            )}`
          );


          scrollToTarget(
            mainHeading
          );

        }
      );


      rightIndexEntries.push({

        heading: mainHeading,

        link: mainLink

      });


      mainItem.appendChild(
        mainLink
      );


      list.appendChild(
        mainItem
      );

    }


    /* ---------------------------------------------------
       H2 e H3
       --------------------------------------------------- */

    subtitles.forEach(
      function (subtitle, index) {

        if (!subtitle.id) {

          subtitle.id =
            `${page.querySelector("h1").id}-sub-${index + 1}`;

        }


        const item =
          document.createElement(
            "li"
          );


        if (
          subtitle.tagName === "H3"
        ) {

          item.className =
            "subindice-nivel-3";

        }


        const link =
          document.createElement(
            "a"
          );


        link.href =
          `#${subtitle.id}`;


        link.textContent =
          subtitle.textContent;


        link.addEventListener(
          "click",
          function (event) {

            event.preventDefault();


            history.pushState(
              null,
              "",
              `#${encodeURIComponent(
                subtitle.id
              )}`
            );


            scrollToTarget(
              subtitle
            );

          }
        );


        rightIndexEntries.push({

          heading: subtitle,

          link: link

        });


        item.appendChild(
          link
        );


        list.appendChild(
          item
        );

      }
    );


    rightIndex.append(
      title,
      list
    );


    updateRightIndexActive();

  }


  /* =====================================================
     ATUALIZA ITEM ATIVO DO SUBÍNDICE
     ===================================================== */

  function updateRightIndexActive() {

    if (!rightIndexEntries.length) {
      return;
    }


    let active =
      rightIndexEntries[0];


    rightIndexEntries.forEach(
      function (entry) {

        if (
          entry.heading.getBoundingClientRect().top <=
          headerHeight() + 80
        ) {

          active = entry;

        }

      }
    );


    rightIndexEntries.forEach(
      function (entry) {

        entry.link.classList.toggle(
          "active",
          entry === active
        );

      }
    );

  }


  window.addEventListener(
    "scroll",
    updateRightIndexActive,
    {
      passive: true
    }
  );


  /* =====================================================
     MOSTRAR PÁGINA
     ===================================================== */

  function showPage(
    index,
    target,
    updateHash,
    instantaneo
  ) {

    if (
      index < 0 ||
      index >= pages.length
    ) {
      return;
    }


    /* ---------------------------------------------------
       Esconde todas as páginas, exceto a atual
       --------------------------------------------------- */

    pages.forEach(
      function (page, pageIndex) {

        page.hidden =
          pageIndex !== index;

      }
    );


    const destination =
      target ||
      headings[index];


    /* ---------------------------------------------------
       Atualiza componentes da página
       --------------------------------------------------- */

    updateRightIndex(
      pages[index]
    );


    updateFootnotes(
      pages[index]
    );


    /* ---------------------------------------------------
       Atualiza hash somente para páginas/seções
       --------------------------------------------------- */

    if (updateHash) {

      history.pushState(
        null,
        "",
        `#${encodeURIComponent(
          destination.id
        )}`
      );

    }


    scrollToTarget(
      destination,
      instantaneo
    );

  }


  /* =====================================================
     BOTÕES ANTERIOR / PRÓXIMO
     ===================================================== */

  pages.forEach(
    function (page, index) {

      const navigation =
        document.createElement(
          "nav"
        );


      navigation.className =
        "navegacao-secoes";


      navigation.setAttribute(
        "aria-label",
        "Navegação entre seções principais"
      );


      /* ---------------------------------------------------
         BOTÃO ANTERIOR
         --------------------------------------------------- */

      if (index > 0) {

        const previous =
          document.createElement(
            "button"
          );


        previous.type =
          "button";


        previous.className =
          "nav-secao nav-secao-anterior";


        previous.innerHTML =
          '<span aria-hidden="true">←</span> Anterior';


        previous.addEventListener(
          "click",
          function () {

            showPage(
              index - 1,
              headings[index - 1],
              true
            );

          }
        );


        navigation.appendChild(
          previous
        );

      } else {

        navigation.appendChild(
          document.createElement(
            "span"
          )
        );

      }


      /* ---------------------------------------------------
         BOTÃO PRÓXIMO
         --------------------------------------------------- */

      if (
        index <
        pages.length - 1
      ) {

        const next =
          document.createElement(
            "button"
          );


        next.type =
          "button";


        next.className =
          "nav-secao nav-secao-proxima";


        next.innerHTML =
          'Próximo <span aria-hidden="true">→</span>';


        next.addEventListener(
          "click",
          function () {

            showPage(
              index + 1,
              headings[index + 1],
              true
            );

          }
        );


        navigation.appendChild(
          next
        );

      }


      page.appendChild(
        navigation
      );

    }
  );


  /* =====================================================
     ÍNDICE ESQUERDO
     =====================================================

     Quando o usuário clica em uma seção principal no
     índice esquerdo, abrimos a página correspondente.
     ===================================================== */

  document.addEventListener(
    "click",
    function (event) {

      const link =
        event.target.closest(
          "#TOC a[href^='#']"
        );


      if (!link) {
        return;
      }


      const id =
        decodeURIComponent(
          link.getAttribute(
            "href"
          ).slice(1)
        );


      const target =
        document.getElementById(
          id
        );


      const page =
        target &&
        target.closest(
          ".pagina-secao"
        );


      if (!page) {
        return;
      }


      event.preventDefault();


      showPage(
        pages.indexOf(page),
        target,
        true
      );

    }
  );


  /* =====================================================
     ABRIR PÁGINA A PARTIR DO HASH
     ===================================================== */

  function openCurrentHash() {

    const hash =
      window.location.hash.slice(1);


    if (!hash) {

      showPage(
        0,
        headings[0],
        false
      );

      return;

    }


    const id =
      decodeURIComponent(
        hash
      );


    /* ---------------------------------------------------
       IMPORTANTE:

       Se o hash pertence a uma nota de rodapé, NÃO
       tratamos como uma seção do livro.

       Isso evita que o sistema abra a primeira página
       ou uma página vazia quando o navegador resolve
       uma âncora de nota.
       --------------------------------------------------- */

    const footnoteTarget =
      document.getElementById(
        id
      );


    if (
      footnoteTarget &&
      footnotesSection &&
      footnotesSection.contains(
        footnoteTarget
      )
    ) {

      return;

    }


    const target =
      document.getElementById(
        id
      );


    const page =
      target &&
      target.closest(
        ".pagina-secao"
      );


    showPage(
      page
        ? pages.indexOf(page)
        : 0,

      target ||
        headings[0],

      false
    );

  }


  /* =====================================================
     HASHCHANGE
     ===================================================== */

  window.addEventListener(
    "hashchange",
    function () {

      const id =
        decodeURIComponent(
          window.location.hash.slice(1)
        );


      /* ---------------------------------------------------
         Se for uma nota de rodapé, não muda de página.
         --------------------------------------------------- */

      const target =
        document.getElementById(
          id
        );


      if (
        target &&
        footnotesSection &&
        footnotesSection.contains(
          target
        )
      ) {

        return;

      }


      openCurrentHash();

    }
  );


  /* =====================================================
     INICIALIZAÇÃO
     ===================================================== */

  openCurrentHash();

});