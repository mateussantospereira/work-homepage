const COR_PADRAO = "#62d84e";
const FUNDO_PADRAO = "#0f0f0f";
const CORES_PADRAO = {
  panel: "#161616",
  panel2: "#1f1f1f",
  line: "#2e2e2e",
  lineHover: "#525252",
  text: "#f0f0f0",
  muted: "#a3a3a3",
};
const CHAVE = "pagina-inicial-links-v2";
const ESQUEMAS_PERMITIDOS = /^(https?|mailto):/i;

const PROVEDORES = {
  google: { nome: "Google", url: "https://www.google.com/search", q: "q" },
  bing: { nome: "Bing", url: "https://www.bing.com/search", q: "q" },
  duckduckgo: { nome: "DuckDuckGo", url: "https://duckduckgo.com/", q: "q" },
  yahoo: { nome: "Yahoo", url: "https://search.yahoo.com/search", q: "p" },
};
const PROVEDOR_PADRAO = "google";

const copia = (o) => JSON.parse(JSON.stringify(o));
const texto = (v) => (typeof v === "string" ? v.trim() : "");
const corValida = (v) => /^#[0-9a-f]{6}$/i.test(v || "");
const FONTE_PADRAO = 14;
const tamanhoFonte = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(24, Math.max(11, Math.round(n))) : FONTE_PADRAO;
};
const FONTES = {
  monospace: { nome: "Monospace", valor: 'ui-monospace, "SFMono-Regular", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace' },
  arial: { nome: "Arial", valor: "Arial, Helvetica, sans-serif" },
  system: { nome: "System UI", valor: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' },
};
const FONTE_FAMILIA_PADRAO = "monospace";

const GRUPOS_PADRAO = [
  { nome: "Trabalho", links: [] },
  { nome: "Estudos", links: [] },
];

const PADRAO = {
  cor: COR_PADRAO,
  fundo: FUNDO_PADRAO,
  ativo: 0,
  searchProvider: PROVEDOR_PADRAO,
  ...CORES_PADRAO,
  fontSize: FONTE_PADRAO,
  fontFamily: FONTE_FAMILIA_PADRAO,
  linksMaiusculos: true,
  abrirNovaAba: true,
  ambientes: ["Ambiente 1", "Ambiente 2"].map((nome) => ({
    nome,
    url: "",
    grupos: copia(GRUPOS_PADRAO),
  })),
};

let estado;
let editando = false;
let arrasto = null;
let busca = "";

function normalizarUrl(u) {
  u = texto(u).replace(/^\.\//, "");
  if (!u) return "";
  if (u.startsWith("//")) return "https:" + u;
  if (u.startsWith("/")) return u;
  if (ESQUEMAS_PERMITIDOS.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return "";
  return "https://" + u;
}

function normalizarInstancia(v) {
  v = texto(v).replace(/\/+$/, "");
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return "";
  return "https://" + v;
}

function faviconCandidatos(u, iconeManual) {
  const candidatos = [];
  const manual = texto(iconeManual);
  if (manual) {
    const m = normalizarUrl(manual);
    if (m && /^https?:\/\//i.test(m)) candidatos.push(m);
  }
  try {
    const href = normalizarUrl(u);
    if (!href || href.startsWith("/")) return candidatos;
    const url = new URL(href);
    if (!/^https?:$/i.test(url.protocol)) return candidatos;
    const origem = url.origin;
    candidatos.push(origem + "/favicon.ico");
    candidatos.push("https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=" + encodeURIComponent(origem) + "&size=32");
    candidatos.push("https://icons.duckduckgo.com/ip3/" + encodeURIComponent(url.hostname) + ".ico");
  } catch {}
  return [...new Set(candidatos)];
}

function criarFavicon(link) {
  const candidatos = faviconCandidatos(link?.url, link?.icone);
  if (!candidatos.length) return null;
  let i = 0;
  const img = el("img", { className: "favicon", alt: "", width: 16, height: 16, loading: "lazy" });
  img.onerror = () => {
    i += 1;
    if (i < candidatos.length) img.src = candidatos[i];
    else img.style.display = "none";
  };
  img.src = candidatos[0];
  return img;
}

function validarLink(l) {
  const nome = texto(l?.nome);
  const url = normalizarUrl(l?.url);
  if (!nome || !url) return null;
  const icone = normalizarUrl(texto(l?.icone));
  const link = { nome, url };
  if (icone && /^https?:\/\//i.test(icone)) link.icone = icone;
  return link;
}

function validarGrupo(g, i) {
  return {
    nome: texto(g?.nome) || "Grupo " + (i + 1),
    links: Array.isArray(g?.links) ? g.links.map(validarLink).filter(Boolean) : [],
  };
}

function validarAmbiente(a, i, gruposFallback) {
  return {
    nome: texto(a?.nome) || "Ambiente " + (i + 1),
    url: normalizarInstancia(a?.url),
    grupos: (Array.isArray(a?.grupos) ? a.grupos : gruposFallback).map(validarGrupo).filter(Boolean),
  };
}

function normalizarEstado(e) {
  const base = e && typeof e === "object" ? e : {};
  const gruposAntigos = Array.isArray(base.grupos) ? base.grupos : copia(GRUPOS_PADRAO);
  const ambientesBrutos = Array.isArray(base.ambientes) ? base.ambientes : copia(PADRAO.ambientes);

  // Migração: antes os links eram globais em estado.grupos. Agora cada ambiente tem seus próprios grupos.
  const ambientes = ambientesBrutos
    .map((a, i) => validarAmbiente(a, i, gruposAntigos))
    .filter((a) => a.nome);

  const ativo = Number.isInteger(base.ativo) && base.ativo >= 0 && base.ativo < ambientes.length ? base.ativo : 0;
  return {
    ambientes,
    ativo,
    searchProvider: PROVEDORES[base.searchProvider] ? base.searchProvider : PROVEDOR_PADRAO,
    cor: corValida(base.cor) ? base.cor : COR_PADRAO,
    fundo: corValida(base.fundo) ? base.fundo : FUNDO_PADRAO,
    panel: corValida(base.panel) ? base.panel : CORES_PADRAO.panel,
    panel2: corValida(base.panel2) ? base.panel2 : CORES_PADRAO.panel2,
    line: corValida(base.line) ? base.line : CORES_PADRAO.line,
    lineHover: corValida(base.lineHover) ? base.lineHover : CORES_PADRAO.lineHover,
    text: corValida(base.text) ? base.text : CORES_PADRAO.text,
    muted: corValida(base.muted) ? base.muted : CORES_PADRAO.muted,
    fontSize: tamanhoFonte(base.fontSize),
    fontFamily: FONTES[base.fontFamily] ? base.fontFamily : FONTE_FAMILIA_PADRAO,
    linksMaiusculos: base.linksMaiusculos !== false,
    abrirNovaAba: base.abrirNovaAba !== false,
  };
}

function carregar() {
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) return normalizarEstado(JSON.parse(s));
  } catch (e) {}
  return normalizarEstado(copia(PADRAO));
}

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
  } catch (e) {}
}

const gruposAtivos = () => estado.ambientes[estado.ativo].grupos;
const corSite = () => (corValida(estado.cor) ? estado.cor : COR_PADRAO);
const corFundo = () => (corValida(estado.fundo) ? estado.fundo : FUNDO_PADRAO);

function abrirLink(l, novaAba) {
  const url = normalizarUrl(l.url);
  if (!url) return;
  const abrir = novaAba ?? (estado.abrirNovaAba !== false);
  window.open(url, abrir ? "_blank" : "_self", "noopener,noreferrer");
}

function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "dataset" && v && typeof v === "object") Object.assign(e.dataset, v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  filhos.flat().forEach((f) => {
    if (f !== null && f !== undefined && f !== false) e.append(f);
  });
  return e;
}

const dlg = document.getElementById("dlg");

function dialogo({ titulo, mensagem, campos = [], salvarTexto = "Salvar", perigo = false, aoSalvar, aoExcluir }) {
  const form = dlg.querySelector("form");
  form.replaceChildren(el("h3", { textContent: titulo }));
  if (mensagem) form.append(el("p", { className: "msg", textContent: mensagem }));

  const inputs = campos.map((c, i) => {
    const id = "campo-" + i;
    const tipo = c.tipo || "text";
    const inp = el("input", {
      id,
      type: tipo,
      value: c.valor || (tipo === "color" ? COR_PADRAO : ""),
      required: !c.opcional && tipo !== "color",
      autocomplete: "off",
    });
    if (tipo === "text") inp.placeholder = c.dica || "";
    form.append(el("label", { htmlFor: id, textContent: c.rotulo }), inp);
    if (tipo === "color" && aoSalvar) {
      const aplicarCor = () => aoSalvar?.(inputs.map((i) => i.value.trim()));
      inp.addEventListener("input", aplicarCor);
      inp.addEventListener("change", aplicarCor);
    }
    return inp;
  });

  const ok = el("button", { type: "submit", className: perigo ? "danger" : "", textContent: salvarTexto });
  const acoes = el("div", { className: "acoes" }, ok, el("button", { type: "button", textContent: "Cancelar", onclick: () => dlg.close() }));
  if (aoExcluir) {
    acoes.append(el("button", { type: "button", className: "danger", textContent: "Excluir", onclick: () => { dlg.close(); aoExcluir(); } }));
  }
  form.append(acoes);
  form.onsubmit = (ev) => {
    ev.preventDefault();
    const valores = inputs.map((i) => i.value.trim());
    if (aoSalvar?.(valores) !== false) dlg.close();
  };
  dlg.showModal();
  (inputs[0] || ok).focus();
}

function dialogoLink(g, li) {
  const novo = li === undefined;
  const l = novo ? { nome: "", url: "", icone: "" } : g.links[li];
  dialogo({
    titulo: novo ? "Novo link em “" + g.nome + "”" : "Editar link",
    campos: [
      { rotulo: "Nome", valor: l.nome, dica: "ex.: Meu link" },
      { rotulo: "Endereço", valor: l.url, dica: "https://... ou caminho" },
      { rotulo: "Ícone (URL, opcional)", valor: l.icone || "", dica: "https://.../favicon.ico", opcional: true },
    ],
    aoSalvar: ([nome, url, icone]) => {
      const urlNormalizada = normalizarUrl(url);
      if (!nome || !urlNormalizada) {
        alert("Informe nome e endereço válido.");
        return false;
      }
      const iconeNormalizado = normalizarUrl(icone);
      const link = { nome, url: urlNormalizada };
      if (iconeNormalizado && /^https?:\/\//i.test(iconeNormalizado)) link.icone = iconeNormalizado;
      if (novo) g.links.push(link);
      else g.links[li] = link;
      salvar();
      desenhar();
    },
    aoExcluir: novo ? null : () => { g.links.splice(li, 1); salvar(); desenhar(); },
  });
}

function dialogoAmbiente(i) {
  const novo = i === undefined;
  const amb = novo ? { nome: "", url: "", grupos: copia(GRUPOS_PADRAO) } : estado.ambientes[i];
  dialogo({
    titulo: novo ? "Novo ambiente" : "Editar ambiente",
    campos: [{ rotulo: "Nome", valor: amb.nome, dica: "ex.: Pessoal, Trabalho" }],
    aoSalvar: ([nome]) => {
      if (novo) estado.ambientes.push({ nome, url: "", grupos: copia(GRUPOS_PADRAO) });
      else estado.ambientes[i] = { ...amb, nome, grupos: amb.grupos || [] };
      salvar();
      desenhar();
    },
    aoExcluir: novo || estado.ambientes.length < 2 ? null : () => {
      estado.ambientes.splice(i, 1);
      if (estado.ativo >= estado.ambientes.length) estado.ativo = 0;
      salvar();
      desenhar();
    },
  });
}

function moverLink(g0, l0, g1, dest) {
  const grupos = gruposAtivos();
  const [item] = grupos[g0].links.splice(l0, 1);
  if (g0 === g1 && l0 < dest) dest--;
  grupos[g1].links.splice(dest, 0, item);
  salvar();
  desenhar();
}

function moverGrupo(g0, g1) {
  const grupos = gruposAtivos();
  const [g] = grupos.splice(g0, 1);
  grupos.splice(g1, 0, g);
  salvar();
  desenhar();
}

function limparAlvos() {
  document.querySelectorAll(".alvo-antes, .alvo-depois, .alvo-grupo").forEach((e) => e.classList.remove("alvo-antes", "alvo-depois", "alvo-grupo"));
}

const correspondeBusca = (...valores) => valores.some((v) => String(v).toLowerCase().includes(busca.toLowerCase()));
const grupoVisivel = (g) => !busca || correspondeBusca(g.nome) || g.links.some((l) => correspondeBusca(l.nome, l.url));
const linkVisivel = (g, l) => !busca || correspondeBusca(g.nome) || correspondeBusca(l.nome, l.url);

function desenharAmbientes() {
  const raiz = document.getElementById("ambientes");
  raiz.replaceChildren();
  estado.ambientes.forEach((amb, i) => {
    const b = el("button", {
      type: "button",
      textContent: amb.nome + (editando ? " editar" : ""),
      title: amb.url || "Sem URL",
      "aria-label": editando ? "Editar ambiente " + amb.nome : "Selecionar ambiente " + amb.nome,
    });
    b.setAttribute("aria-pressed", String(i === estado.ativo));
    b.onclick = () => {
      if (editando) return dialogoAmbiente(i);
      estado.ativo = i;
      salvar();
      desenhar();
    };
    raiz.append(b);
  });
}

function atualizarBuscaSite() {
  const p = PROVEDORES[estado.searchProvider] || PROVEDORES[PROVEDOR_PADRAO];
  document.getElementById("siteSearch").action = p.url;
  document.getElementById("siteSearchQ").name = p.q;
  document.getElementById("siteSearchQ").placeholder = "Buscar no " + p.nome + "...";
  document.getElementById("siteSearchSubmit").textContent = p.nome;
}

function desenhar() {
  document.documentElement.style.setProperty("--accent", corSite());
  document.documentElement.style.setProperty("--bg", corFundo());
  document.documentElement.style.setProperty("--panel", corValida(estado.panel) ? estado.panel : CORES_PADRAO.panel);
  document.documentElement.style.setProperty("--panel-2", corValida(estado.panel2) ? estado.panel2 : CORES_PADRAO.panel2);
  document.documentElement.style.setProperty("--line", corValida(estado.line) ? estado.line : CORES_PADRAO.line);
  document.documentElement.style.setProperty("--line-hover", corValida(estado.lineHover) ? estado.lineHover : CORES_PADRAO.lineHover);
  document.documentElement.style.setProperty("--text", corValida(estado.text) ? estado.text : CORES_PADRAO.text);
  document.documentElement.style.setProperty("--muted", corValida(estado.muted) ? estado.muted : CORES_PADRAO.muted);
  document.documentElement.style.setProperty("--font-size", tamanhoFonte(estado.fontSize) + "px");
  document.documentElement.style.setProperty("--font-family", (FONTES[estado.fontFamily] || FONTES[FONTE_FAMILIA_PADRAO]).valor);
  document.documentElement.style.setProperty("--link-transform", estado.linksMaiusculos ? "uppercase" : "none");
  document.getElementById("principal").classList.toggle("editando", editando);
  atualizarBuscaSite();
  const btnEditar = document.getElementById("btnEditar");
  btnEditar.textContent = editando ? "Concluir" : "Editar";
  btnEditar.title = "Atalho: E";
  desenharAmbientes();

  const grupos = gruposAtivos();
  const raiz = document.getElementById("grupos");
  raiz.replaceChildren();
  let totalVisiveis = 0;

  grupos.forEach((g, gi) => {
    if (!grupoVisivel(g)) return;
    const linksVisiveis = g.links.map((l, li) => ({ l, li })).filter(({ l }) => linkVisivel(g, l));
    if (!linksVisiveis.length && !editando) return;
    totalVisiveis += linksVisiveis.length;

    const topoEsquerda = el("div", {}, el("h2", { textContent: g.nome }));
    const topo = el("div", { className: "grupo-topo" }, topoEsquerda);

    if (editando) {
      topoEsquerda.prepend(el("span", { className: "alca", textContent: "⋮⋮", title: "Arraste para reordenar" }));
      topo.draggable = !busca;
      topo.ondragstart = (ev) => {
        if (busca) return;
        arrasto = { tipo: "grupo", gi };
        ev.dataTransfer.effectAllowed = "move";
        ev.dataTransfer.setData("text/plain", g.nome);
      };
      topo.ondragend = () => { arrasto = null; limparAlvos(); };
      topo.append(el("div", { className: "topo-acoes" },
        el("button", { type: "button", textContent: "Renomear", onclick: () => dialogo({ titulo: "Renomear grupo", campos: [{ rotulo: "Nome", valor: g.nome }], aoSalvar: ([n]) => { if (!n) return false; g.nome = n; salvar(); desenhar(); } }) }),
        el("button", { type: "button", className: "danger", textContent: "Remover", onclick: () => dialogo({ titulo: "Remover grupo", mensagem: "Remover “" + g.nome + "” e todos os links dele?", salvarTexto: "Remover", perigo: true, aoSalvar: () => { grupos.splice(gi, 1); salvar(); desenhar(); } }) })
      ));
    }

    const ul = el("ul");
    linksVisiveis.forEach(({ l, li }) => {
      const a = el("a");
      const fav = criarFavicon(l);
      if (fav) a.append(fav);
      a.append(el("span", { className: "link-nome", textContent: l.nome }));
      const item = el("li", { dataset: { g: String(gi), l: String(li) } });
      if (editando) {
        a.tabIndex = 0;
        a.setAttribute("role", "button");
        a.onclick = () => dialogoLink(g, li);
        a.onkeydown = (ev) => {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); dialogoLink(g, li); }
          else if (ev.altKey && (ev.key === "ArrowUp" || ev.key === "ArrowDown")) {
            ev.preventDefault();
            if (busca) return;
            const novo = li + (ev.key === "ArrowUp" ? -1 : 1);
            if (novo < 0 || novo >= g.links.length) return;
            const [it] = g.links.splice(li, 1);
            g.links.splice(novo, 0, it);
            salvar(); desenhar();
            document.querySelector('li[data-g="' + gi + '"][data-l="' + novo + '"] a')?.focus();
          }
        };
        item.draggable = !busca;
        item.ondragstart = (ev) => { if (busca) return; ev.stopPropagation(); arrasto = { tipo: "link", gi, li }; ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", l.nome); };
        item.ondragend = () => { arrasto = null; limparAlvos(); };
        item.append(el("span", { className: "alca", textContent: "⋮⋮" }), a, el("button", { type: "button", className: "x", textContent: "×", title: "Remover link", onclick: () => { g.links.splice(li, 1); salvar(); desenhar(); } }));
      } else {
        const abrirNovaAba = estado.abrirNovaAba !== false;
        a.href = normalizarUrl(l.url);
        a.target = abrirNovaAba ? "_blank" : "_self";
        a.rel = abrirNovaAba ? "noopener noreferrer" : "";
        item.append(a);
      }
      ul.append(item);
    });

    const grupo = el("section", { className: "grupo" }, topo, ul);
    if (editando) {
      grupo.ondragover = (ev) => {
        if (!arrasto || busca) return;
        ev.preventDefault(); limparAlvos();
        const alvo = ev.target.closest("li");
        if (arrasto.tipo === "link" && alvo) {
          const r = alvo.getBoundingClientRect();
          alvo.classList.add(ev.clientY < r.top + r.height / 2 ? "alvo-antes" : "alvo-depois");
        } else grupo.classList.add("alvo-grupo");
      };
      grupo.ondrop = (ev) => {
        if (!arrasto || busca) return;
        ev.preventDefault();
        const a = arrasto; arrasto = null; limparAlvos();
        if (a.tipo === "grupo") { if (a.gi !== gi) moverGrupo(a.gi, gi); return; }
        let dest = g.links.length;
        const alvo = ev.target.closest("li");
        if (alvo) {
          const r = alvo.getBoundingClientRect();
          dest = Number(alvo.dataset.l) + (ev.clientY < r.top + r.height / 2 ? 0 : 1);
        }
        moverLink(a.gi, a.li, gi, dest);
      };
      grupo.append(el("button", { type: "button", className: "add", textContent: "+ Adicionar link", onclick: () => dialogoLink(g) }));
    }
    raiz.append(grupo);
  });

  document.getElementById("sem-resultados").classList.toggle("oculto", totalVisiveis > 0);
  const painel = document.getElementById("painel");
  painel.replaceChildren();
  if (!editando) return;

  const providerSelect = el("select", { id: "provider" });
  Object.entries(PROVEDORES).forEach(([id, p]) => providerSelect.append(el("option", { value: id, textContent: p.nome, selected: estado.searchProvider === id })));
  providerSelect.onchange = () => { estado.searchProvider = providerSelect.value; salvar(); atualizarBuscaSite(); };

  const fontSelect = el("select", { id: "fontFamily" });
  Object.entries(FONTES).forEach(([id, f]) => fontSelect.append(el("option", { value: id, textContent: f.nome, selected: estado.fontFamily === id })));
  fontSelect.onchange = () => { estado.fontFamily = fontSelect.value; salvar(); desenhar(); };

  painel.append(el("div", { className: "painel" },
    el("p", { className: "painel-dica", textContent: "Cada ambiente tem seus próprios grupos e links. Clique em um link/ambiente para editar, arraste para reordenar, ou use Alt + setas." }),

    el("section", { className: "painel-secao" },
      el("h3", { textContent: "Estrutura" }),
      el("div", { className: "acoes" },
        el("button", { type: "button", textContent: "+ Novo grupo", onclick: () => dialogo({ titulo: "Novo grupo", campos: [{ rotulo: "Nome" }], aoSalvar: ([n]) => { if (!n) return false; gruposAtivos().push({ nome: n, links: [] }); salvar(); desenhar(); } }) }),
        el("button", { type: "button", textContent: "+ Novo ambiente", onclick: () => dialogoAmbiente() })
      )
    ),

    el("section", { className: "painel-secao" },
      el("h3", { textContent: "Buscador" }),
      el("div", { className: "painel-linha" }, el("label", { htmlFor: "provider", textContent: "Buscador da web" }), providerSelect)
    ),

    el("section", { className: "painel-secao" },
      el("h3", { textContent: "Tipografia" }),
      el("div", { className: "painel-linha" },
        el("label", { htmlFor: "fontFamily", textContent: "Fonte" }),
        fontSelect
      ),
      el("div", { className: "painel-linha" },
        el("label", { htmlFor: "fontSize", textContent: "Tamanho da fonte" }),
        el("input", { id: "fontSize", type: "number", min: "11", max: "24", value: String(tamanhoFonte(estado.fontSize)), oninput: (ev) => { estado.fontSize = tamanhoFonte(ev.target.value); salvar(); document.documentElement.style.setProperty("--font-size", estado.fontSize + "px"); } })
      ),
      el("div", { className: "painel-linha" },
        el("label", { htmlFor: "linksMaiusculos", textContent: "Links em maiúsculas" }),
        el("input", { id: "linksMaiusculos", type: "checkbox", checked: estado.linksMaiusculos !== false, onchange: (ev) => { estado.linksMaiusculos = ev.target.checked; salvar(); desenhar(); } })
      )
    ),

    el("section", { className: "painel-secao" },
      el("h3", { textContent: "Comportamento" }),
      el("div", { className: "painel-linha" },
        el("label", { htmlFor: "abrirNovaAba", textContent: "Abrir links em nova aba" }),
        el("input", { id: "abrirNovaAba", type: "checkbox", checked: estado.abrirNovaAba !== false, onchange: (ev) => { estado.abrirNovaAba = ev.target.checked; salvar(); desenhar(); } })
      )
    ),

    el("section", { className: "painel-secao" },
      el("h3", { textContent: "Cores" }),
      el("div", { className: "acoes" },
        el("button", { type: "button", textContent: "Cor do site", onclick: () => dialogo({ titulo: "Cor do site", campos: [{ rotulo: "Cor", tipo: "color", valor: corSite() }], aoSalvar: ([cor]) => { if (corValida(cor)) estado.cor = cor; salvar(); desenhar(); } }) }),
        el("button", { type: "button", textContent: "Cor do fundo", onclick: () => dialogo({ titulo: "Cor do fundo", campos: [{ rotulo: "Cor", tipo: "color", valor: corFundo() }], aoSalvar: ([cor]) => { if (corValida(cor)) estado.fundo = cor; salvar(); desenhar(); } }) }),
        el("button", { type: "button", textContent: "Cor do painel", onclick: () => dialogo({ titulo: "Cor do painel", campos: [{ rotulo: "Cor", tipo: "color", valor: estado.panel || CORES_PADRAO.panel }], aoSalvar: ([cor]) => { if (corValida(cor)) estado.panel = cor; salvar(); desenhar(); } }) }),
        el("button", { type: "button", textContent: "Cor do header", onclick: () => dialogo({ titulo: "Cor do header", campos: [{ rotulo: "Cor", tipo: "color", valor: estado.panel2 || CORES_PADRAO.panel2 }], aoSalvar: ([cor]) => { if (corValida(cor)) estado.panel2 = cor; salvar(); desenhar(); } }) }),
        el("button", { type: "button", textContent: "Cor da borda", onclick: () => dialogo({ titulo: "Cor da borda", campos: [{ rotulo: "Cor", tipo: "color", valor: estado.line || CORES_PADRAO.line }], aoSalvar: ([cor]) => { if (corValida(cor)) estado.line = cor; salvar(); desenhar(); } }) }),
        el("button", { type: "button", textContent: "Cor do texto", onclick: () => dialogo({ titulo: "Cor do texto", campos: [{ rotulo: "Cor", tipo: "color", valor: estado.text || CORES_PADRAO.text }], aoSalvar: ([cor]) => { if (corValida(cor)) estado.text = cor; salvar(); desenhar(); } }) }),
        el("button", { type: "button", textContent: "Cor secundária", onclick: () => dialogo({ titulo: "Cor secundária", campos: [{ rotulo: "Cor", tipo: "color", valor: estado.muted || CORES_PADRAO.muted }], aoSalvar: ([cor]) => { if (corValida(cor)) estado.muted = cor; salvar(); desenhar(); } }) })
      )
    ),

    el("section", { className: "painel-secao" },
      el("h3", { textContent: "Backup" }),
      el("div", { className: "acoes" },
        el("button", { type: "button", textContent: "Exportar", onclick: exportar }),
        el("button", { type: "button", textContent: "Importar", onclick: () => document.getElementById("arquivo").click() }),
        el("button", { type: "button", className: "danger", textContent: "Restaurar padrão", onclick: () => dialogo({ titulo: "Restaurar padrão", mensagem: "Apagar suas alterações e voltar aos padrões?", salvarTexto: "Restaurar", perigo: true, aoSalvar: () => { estado = normalizarEstado(copia(PADRAO)); salvar(); desenhar(); } }) })
      )
    )
  ));
}

function exportar() {
  const blob = new Blob([JSON.stringify(estado, null, 2)], { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: "meus-links.json" });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

document.getElementById("arquivo").onchange = async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (!f) return;
  try {
    const novo = JSON.parse(await f.text());
    if (!novo || typeof novo !== "object" || Array.isArray(novo)) throw new Error("formato");
    estado = normalizarEstado(novo);
    salvar(); desenhar();
  } catch (e) { alert("Não consegui ler esse arquivo."); }
};

function atualizarData() {
  const d = new Date();
  const dias = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  document.getElementById("relogio").textContent = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  document.getElementById("data").textContent = `${dias[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")} ${meses[d.getMonth()]} ${d.getFullYear()}`;
}

document.getElementById("buscaAtalho").onclick = () => abrirBuscaKeyboard();

// Busca pelo teclado: aperte "/" para procurar links e trocar de ambiente.
const kb = document.getElementById("busca-keyboard");
const buscaTxt = document.getElementById("buscaTxt");
const lista = document.getElementById("resultados");
let achados = [];
let sel = 0;
const norm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function filtrarKeyboard() {
  const q = norm(buscaTxt.value.trim());
  const itens = [];
  gruposAtivos().forEach((g) => g.links.forEach((l) => itens.push({ tipo: "link", nome: l.nome, grupo: g.nome, link: l })));
  estado.ambientes.forEach((a, i) => itens.push({ tipo: "amb", nome: a.nome, grupo: "Ambiente", idx: i }));
  achados = itens.map((it) => {
    const n = norm(it.nome); const g = norm(it.grupo);
    return { it, s: !q ? 1 : n.startsWith(q) ? 0 : n.includes(q) ? 1 : g.includes(q) ? 2 : -1 };
  }).filter((x) => x.s >= 0).sort((a, b) => a.s - b.s).map((x) => x.it);
  sel = 0; lista.replaceChildren();
  if (!achados.length) lista.append(el("li", { className: "vazio", textContent: "Nada encontrado" }));
  achados.forEach((it, i) => {
    const filhos = [];
    if (it.tipo === "link") {
      const fav = criarFavicon(it.link);
      if (fav) filhos.push(fav);
    }
    filhos.push(el("span", { textContent: it.nome }), el("span", { className: "g", textContent: it.grupo }));
    const li = el("li", {}, ...filhos);
    li.onclick = (ev) => escolherKeyboard(it, ev.ctrlKey || undefined);
    li.onmousemove = () => { if (sel !== i) { sel = i; marcarKeyboard(); } };
    lista.append(li);
  });
  marcarKeyboard();
}

function marcarKeyboard() {
  [...lista.children].forEach((li, i) => li.classList.toggle("sel", i === sel && achados.length > 0));
  lista.children[sel]?.scrollIntoView({ block: "nearest" });
}

function escolherKeyboard(it, novaAba) {
  kb.close();
  if (it.tipo === "amb") { estado.ativo = it.idx; salvar(); desenhar(); }
  else abrirLink(it.link, novaAba);
}

function abrirBuscaKeyboard() {
  if (editando || kb.open) return;
  buscaTxt.value = ""; filtrarKeyboard(); kb.showModal(); buscaTxt.focus();
}

buscaTxt.oninput = filtrarKeyboard;
buscaTxt.onkeydown = (ev) => {
  if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
    ev.preventDefault();
    if (!achados.length) return;
    sel = (sel + (ev.key === "ArrowDown" ? 1 : -1) + achados.length) % achados.length;
    marcarKeyboard();
  } else if (ev.key === "Enter") {
    ev.preventDefault();
    if (achados[sel]) escolherKeyboard(achados[sel], true);
  }
};
kb.onclick = (ev) => { if (ev.target === kb) kb.close(); };

document.addEventListener("keydown", (ev) => {
  if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (dlg.open || kb.open) return;
  const alvo = ev.target;
  const digitando = alvo instanceof HTMLElement && (alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName));
  if (digitando) return;
  if (ev.key === "/") { ev.preventDefault(); abrirBuscaKeyboard(); return; }
  if (ev.key?.toLowerCase() === "e") { ev.preventDefault(); editando = !editando; desenhar(); return; }
  if (/^[1-9]$/.test(ev.key)) {
    const idx = Number(ev.key) - 1;
    if (idx < estado.ambientes.length) { ev.preventDefault(); estado.ativo = idx; salvar(); desenhar(); }
  }
});

document.getElementById("btnEditar").onclick = () => { editando = !editando; desenhar(); };

atualizarData();
setInterval(atualizarData, 30000);
estado = carregar();
desenhar();
