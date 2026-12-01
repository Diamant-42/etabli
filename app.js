(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const T = [];
const add = (id, name, hint, html, init) => T.push({ id, name, hint, html, init });
const msg = (r, t, ok) => { const m = $(".msg", r); m.textContent = t; m.className = "msg " + (ok ? "ok" : "err"); };
const setK = (r, k, v) => { $("[data-k=" + k + "]", r).textContent = v; };
const rowsHtml = a => a.map(([l, k]) => `<div class="row"><span class="k">${l}</span><code data-k="${k}"></code><button class="ghost" data-copy="[data-k=${k}]">Copier</button></div>`).join("");
const hex2 = b => b.toString(16).padStart(2, "0");

/* Outil générique : entrée -> actions -> résultat */
function io(id, name, hint, acts) {
  const btns = acts.map((a, i) => `<button data-a="${i}">${a[0]}</button>`).join("");
  add(id, name, hint,
    `<textarea class="in" rows="7" spellcheck="false" aria-label="Entrée"></textarea>
<div class="actions">${btns}</div><p class="msg" role="status"></p>
<textarea class="out" rows="7" readonly spellcheck="false" aria-label="Résultat"></textarea>
<div class="actions"><button class="ghost" data-copy=".out">Copier le résultat</button><button class="ghost" data-swap>Résultat vers entrée</button></div>`,
    r => {
      r.addEventListener("click", async e => {
        const b = e.target.closest("[data-a]");
        if (!b) return;
        try { $(".out", r).value = await acts[b.dataset.a][1]($(".in", r).value); msg(r, "", true); }
        catch (x) { msg(r, "Erreur : " + (x.message || x), false); }
      });
      $("[data-swap]", r).onclick = () => { $(".in", r).value = $(".out", r).value; };
    });
}

const sk = v => {
  if (Array.isArray(v)) return v.map(sk);
  if (v && typeof v === "object") { const o = {}; Object.keys(v).sort().forEach(k => { o[k] = sk(v[k]); }); return o; }
  return v;
};
const toB64 = s => { let r = ""; new TextEncoder().encode(s).forEach(b => { r += String.fromCharCode(b); }); return btoa(r); };
const fromB64 = s => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.trim().replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
const words = s => s.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2").match(/[\p{L}\p{N}]+/gu) || [];
const cap = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

io("json", "JSON", "Formate, compresse ou trie un JSON, et repère les erreurs.", [
  ["Formater", s => JSON.stringify(JSON.parse(s), null, 2)],
  ["Minifier", s => JSON.stringify(JSON.parse(s))],
  ["Trier les clés", s => JSON.stringify(sk(JSON.parse(s)), null, 2)]
]);
io("base64", "Base64", "Encode ou décode du texte UTF-8, accents compris.", [
  ["Encoder", toB64], ["Décoder", fromB64]
]);
io("url", "URL", "Encode, décode ou découpe une URL.", [
  ["Encoder", encodeURIComponent],
  ["Décoder", decodeURIComponent],
  ["Analyser", s => {
    let u;
    try { u = new URL(s.trim()); } catch (e) { throw new Error("URL invalide : commence par https://"); }
    let t = "Protocole : " + u.protocol + "\nHôte : " + u.host + "\nChemin : " + u.pathname + "\nAncre : " + (u.hash || "aucune"), n = 0;
    u.searchParams.forEach((v, k) => { t += "\nParamètre " + k + " = " + v; n++; });
    return n ? t : t + "\nParamètres : aucun";
  }]
]);
io("jwt", "JWT", "Lis le contenu d’un jeton JWT. La signature n’est pas vérifiée.", [
  ["Décoder", s => {
    const p = s.trim().split(".");
    if (p.length < 2) throw new Error("un JWT contient au moins deux parties séparées par des points.");
    const h = JSON.parse(fromB64(p[0])), d = JSON.parse(fromB64(p[1]));
    let t = "En-tête :\n" + JSON.stringify(h, null, 2) + "\n\nCorps :\n" + JSON.stringify(d, null, 2) + "\n";
    ["iat", "nbf", "exp"].forEach(k => { if (typeof d[k] === "number") t += "\n" + k + " : " + new Date(d[k] * 1000).toLocaleString("fr-FR"); });
    return t;
  }]
]);
io("casse", "Casse", "Change la casse ou le style d’écriture d’un texte.", [
  ["MAJUSCULES", s => s.toUpperCase()],
  ["minuscules", s => s.toLowerCase()],
  ["Titre", s => s.replace(/\p{L}[\p{L}\p{N}'’]*/gu, cap)],
  ["camelCase", s => words(s).map((w, i) => i ? cap(w) : w.toLowerCase()).join("")],
  ["PascalCase", s => words(s).map(cap).join("")],
  ["snake_case", s => words(s).join("_").toLowerCase()],
  ["kebab-case", s => words(s).join("-").toLowerCase()]
]);

add("compteur", "Compteur de texte", "Statistiques mises à jour pendant que tu écris.",
  `<textarea class="in" rows="9" spellcheck="false" aria-label="Texte"></textarea><div class="out" role="status" style="margin-top:12px"></div>`,
  r => {
    const i = $(".in", r), o = $(".out", r);
    const up = () => {
      const s = i.value, w = (s.match(/[\p{L}\p{N}'’-]+/gu) || []).length;
      o.textContent = "Caractères : " + [...s].length + "\nSans espaces : " + [...s.replace(/\s/g, "")].length + "\nMots : " + w +
        "\nLignes : " + (s ? s.split("\n").length : 0) + "\nOctets (UTF-8) : " + new TextEncoder().encode(s).length +
        "\nLecture : environ " + (w ? Math.max(1, Math.round(w / 200)) : 0) + " min";
    };
    i.oninput = up; up();
  });

add("regex", "Regex", "Teste une expression régulière JavaScript en direct.",
  `<label>Expression</label><input type="text" class="re" placeholder="(\\d+)-(\\w+)" spellcheck="false">
<label>Drapeaux</label><input type="text" class="fl" value="g" spellcheck="false">
<label>Texte</label><textarea class="in" rows="6" spellcheck="false"></textarea>
<label>Remplacer par (facultatif)</label><input type="text" class="rp" placeholder="$1" spellcheck="false">
<p class="msg" role="status"></p><div class="out"></div>`,
  r => {
    const up = () => {
      const o = $(".out", r), p = $(".re", r).value;
      if (!p) { o.textContent = ""; msg(r, "", true); return; }
      try {
        const f = $(".fl", r).value, s = $(".in", r).value;
        const m = [...s.matchAll(new RegExp(p, f.includes("g") ? f : f + "g"))];
        let t = m.length + " correspondance(s)";
        m.slice(0, 100).forEach((x, i) => {
          t += "\n#" + (i + 1) + " à la position " + x.index + " : " + JSON.stringify(x[0]);
          for (let j = 1; j < x.length; j++) t += "\n    groupe " + j + " : " + JSON.stringify(x[j]);
          if (x.groups) t += "\n    groupes nommés : " + JSON.stringify(x.groups);
        });
        if (m.length > 100) t += "\n(100 premières affichées)";
        const rp = $(".rp", r).value;
        if (rp) t += "\n\nAprès remplacement :\n" + s.replace(new RegExp(p, f), rp);
        o.textContent = t; msg(r, "", true);
      } catch (e) { o.textContent = ""; msg(r, "Expression invalide : " + e.message, false); }
    };
    r.addEventListener("input", up);
  });

add("diff", "Comparateur de texte", "Compare deux textes ligne par ligne.",
  `<div class="grid2"><div><label>Avant</label><textarea class="a" rows="9" spellcheck="false"></textarea></div>
<div><label>Après</label><textarea class="b" rows="9" spellcheck="false"></textarea></div></div>
<div class="actions"><button class="go">Comparer</button></div><p class="msg" role="status"></p><div class="out diff"></div>`,
  r => {
    $(".go", r).onclick = () => {
      const x = $(".a", r).value.split("\n"), y = $(".b", r).value.split("\n"), n = x.length, m = y.length, o = $(".out", r);
      o.textContent = "";
      if (n * m > 4e6) { msg(r, "Textes trop longs (limite : environ 2 000 lignes chacun).", false); return; }
      const L = [];
      for (let i = 0; i <= n; i++) L.push(new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
        L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      const res = []; let i = 0, j = 0;
      while (i < n && j < m) {
        if (x[i] === y[j]) { res.push(["eq", "  " + x[i]]); i++; j++; }
        else if (L[i + 1][j] >= L[i][j + 1]) res.push(["rm", "- " + x[i++]]);
        else res.push(["ad", "+ " + y[j++]]);
      }
      while (i < n) res.push(["rm", "- " + x[i++]]);
      while (j < m) res.push(["ad", "+ " + y[j++]]);
      res.forEach(([c, t]) => { const d = document.createElement("div"); d.className = c; d.textContent = t; o.appendChild(d); });
      const same = res.every(z => z[0] === "eq");
      msg(r, same ? "Les textes sont identiques." : res.filter(z => z[0] === "ad").length + " ligne(s) ajoutée(s), " + res.filter(z => z[0] === "rm").length + " supprimée(s).", true);
    };
  });

add("hash", "Empreintes SHA", "Les empreintes se mettent à jour pendant que tu écris.",
  `<textarea class="in" rows="5" spellcheck="false" aria-label="Texte"></textarea><p class="msg" role="status"></p>` +
  rowsHtml([["SHA-1", "sha1"], ["SHA-256", "sha256"], ["SHA-512", "sha512"]]),
  r => {
    let cnt = 0;
    const A = [["SHA-1", "sha1"], ["SHA-256", "sha256"], ["SHA-512", "sha512"]];
    const up = () => {
      if (!(window.crypto && crypto.subtle)) { msg(r, "Calcul impossible ici : ouvre la page en HTTPS ou sur localhost.", false); return; }
      msg(r, "", true);
      const t = ++cnt, d = new TextEncoder().encode($(".in", r).value);
      A.forEach(a => crypto.subtle.digest(a[0], d).then(b => { if (t === cnt) setK(r, a[1], [...new Uint8Array(b)].map(hex2).join("")); }));
    };
    $(".in", r).oninput = up; up();
  });

add("mdp", "Mot de passe", "Tirage aléatoire sécurisé, fait sur ton appareil.",
  `<label>Longueur : <span class="lv">20</span></label><input type="range" class="len" min="8" max="64" value="20" aria-label="Longueur">
<div class="opts"><label><input type="checkbox" class="low" checked> Minuscules</label><label><input type="checkbox" class="up" checked> Majuscules</label>
<label><input type="checkbox" class="num" checked> Chiffres</label><label><input type="checkbox" class="sym" checked> Symboles</label></div>
<code class="pw" data-k="pw"></code><p class="msg" role="status"></p>
<div class="actions"><button class="gen">Nouveau mot de passe</button><button class="ghost" data-copy="[data-k=pw]">Copier</button></div>`,
  r => {
    const rnd = m => { const l = Math.floor(4294967296 / m) * m, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= l); return a[0] % m; };
    const SETS = [[".low", "abcdefghijklmnopqrstuvwxyz"], [".up", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"], [".num", "0123456789"], [".sym", "!@#$%^&*()-_=+[]{};:,.?"]];
    const gen = () => {
      const n = +$(".len", r).value; $(".lv", r).textContent = n;
      const S = SETS.filter(s => $(s[0], r).checked).map(s => s[1]);
      if (!S.length) { setK(r, "pw", ""); msg(r, "Coche au moins un type de caractères.", false); return; }
      msg(r, "", true);
      const all = S.join(""), o = S.map(s => s[rnd(s.length)]);
      while (o.length < n) o.push(all[rnd(all.length)]);
      for (let i = o.length - 1; i > 0; i--) { const j = rnd(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
      setK(r, "pw", o.join(""));
    };
    r.addEventListener("input", gen); $(".gen", r).onclick = gen; gen();
  });

add("uuid", "UUID", "Génère des identifiants UUID v4 aléatoires.",
  `<label>Combien ? (1 à 100)</label><input type="number" class="n" min="1" max="100" value="5">
<div class="actions"><button class="go">Générer</button><button class="ghost" data-copy=".out">Copier</button></div>
<textarea class="out" rows="8" readonly spellcheck="false" aria-label="UUID"></textarea>`,
  r => {
    const uid = () => {
      if (crypto.randomUUID) return crypto.randomUUID();
      const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
      const h = [...b].map(hex2).join("");
      return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
    };
    const go = () => {
      const n = Math.min(100, Math.max(1, parseInt($(".n", r).value, 10) || 1)), a = [];
      for (let i = 0; i < n; i++) a.push(uid());
      $(".out", r).value = a.join("\n");
    };
    $(".go", r).onclick = go; go();
  });

add("temps", "Date et heure", "Convertis un timestamp Unix en date, ou une date en timestamp.",
  `<label>Timestamp Unix (secondes ou millisecondes)</label><input type="text" class="ts" inputmode="numeric" autocomplete="off">
<div class="actions"><button class="ghost now">Utiliser l’heure actuelle</button></div><div class="out o1" role="status"></div>
<label>Date et heure locales</label><input type="datetime-local" class="dt" step="1"><div class="out o2" role="status" style="margin-top:12px"></div>`,
  r => {
    const a = $(".ts", r), b = $(".dt", r), o1 = $(".o1", r), o2 = $(".o2", r);
    const f1 = () => {
      const v = a.value.trim();
      if (!v) { o1.textContent = ""; return; }
      const n = Number(v);
      if (!isFinite(n)) { o1.textContent = "Saisis un nombre."; return; }
      const ms = Math.abs(n) > 1e11, d = new Date(ms ? n : n * 1e3);
      if (isNaN(d)) { o1.textContent = "Date hors limites."; return; }
      o1.textContent = "UTC : " + d.toISOString() + "\nLocal : " + d.toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "medium" }) + "\nUnité détectée : " + (ms ? "millisecondes" : "secondes");
    };
    const f2 = () => {
      const d = new Date(b.value);
      o2.textContent = (b.value && !isNaN(d)) ? "Secondes : " + Math.floor(d.getTime() / 1e3) + "\nMillisecondes : " + d.getTime() : "";
    };
    a.oninput = f1; b.oninput = f2;
    $(".now", r).onclick = () => { a.value = String(Math.floor(Date.now() / 1e3)); f1(); };
  });

add("couleur", "Couleurs", "Choisis une couleur ou saisis un code hexadécimal (#abc ou #aabbcc).",
  `<div class="ctop"><input type="color" class="pick" value="#1f4fd8" aria-label="Sélecteur de couleur"><input type="text" class="hx" value="#1f4fd8" autocomplete="off" aria-label="Code hexadécimal"></div>
<p class="msg" role="status"></p><div class="sw"></div>` + rowsHtml([["HEX", "hex"], ["RGB", "rgb"], ["HSL", "hsl"]]),
  r => {
    const hx = $(".hx", r), pk = $(".pick", r);
    const parse = s => {
      s = s.trim().replace(/^#/, "");
      if (/^[0-9a-f]{3}$/i.test(s)) s = [...s].map(c => c + c).join("");
      return /^[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : null;
    };
    const hsl = (R, G, B) => {
      R /= 255; G /= 255; B /= 255;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
      let h = 0, s = 0;
      if (d) {
        s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
        h = (mx === R ? (G - B) / d + (G < B ? 6 : 0) : mx === G ? (B - R) / d + 2 : (R - G) / d + 4) * 60;
      }
      return "hsl(" + Math.round(h) + ", " + Math.round(s * 100) + "%, " + Math.round(l * 100) + "%)";
    };
    const show = h => {
      const [R, G, B] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
      pk.value = "#" + h; $(".sw", r).style.background = "#" + h;
      setK(r, "hex", "#" + h); setK(r, "rgb", `rgb(${R}, ${G}, ${B})`); setK(r, "hsl", hsl(R, G, B));
    };
    hx.oninput = () => { const h = parse(hx.value); if (h) { msg(r, "", true); show(h); } else msg(r, "Code invalide : utilise #abc ou #aabbcc.", false); };
    pk.oninput = () => { hx.value = pk.value; msg(r, "", true); show(pk.value.slice(1)); };
    show("1f4fd8");
  });

add("lorem", "Lorem ipsum", "Génère du faux texte pour tes maquettes.",
  `<label>Paragraphes (1 à 10)</label><input type="number" class="n" min="1" max="10" value="3">
<div class="actions"><button class="go">Générer</button><button class="ghost" data-copy=".out">Copier</button></div>
<textarea class="out" rows="12" readonly spellcheck="false" aria-label="Texte généré"></textarea>`,
  r => {
    const W = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur".split(" ");
    const pick = n => Math.floor(Math.random() * n);
    const sentence = () => { const a = []; for (let i = 8 + pick(9); i > 0; i--) a.push(W[pick(W.length)]); return cap(a.join(" ")).replace(/^./, c => c.toUpperCase()) + "."; };
    const go = () => {
      const n = Math.min(10, Math.max(1, parseInt($(".n", r).value, 10) || 1)), P = [];
      for (let i = 0; i < n; i++) {
        const s = i ? [] : ["Lorem ipsum dolor sit amet, consectetur adipiscing elit."];
        for (let k = 3 + pick(4); k > 0; k--) s.push(sentence());
        P.push(s.join(" "));
      }
      $(".out", r).value = P.join("\n\n");
    };
    $(".go", r).onclick = go; go();
  });

add("bases", "Bases numériques", "Convertis un nombre entier entre binaire, octal, décimal et hexadécimal.",
  `<label>Valeur</label><input type="text" class="v" value="255" autocomplete="off" spellcheck="false">
<label>Base de la valeur</label><select class="b"><option value="2">Binaire (2)</option><option value="8">Octal (8)</option><option value="10" selected>Décimal (10)</option><option value="16">Hexadécimal (16)</option></select>
<p class="msg" role="status"></p>` + rowsHtml([["Binaire", "bin"], ["Octal", "oct"], ["Décimal", "dec"], ["Hexa", "hex"]]),
  r => {
    const RX = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-f]+$/i }, PF = { 2: "0b", 8: "0o", 10: "", 16: "0x" }, K = ["bin", "oct", "dec", "hex"];
    const up = () => {
      const b = $(".b", r).value, s = $(".v", r).value.replace(/[\s_]/g, "");
      if (!s || !RX[b].test(s)) { K.forEach(k => setK(r, k, "")); msg(r, s ? "Valeur invalide pour cette base." : "", !s); return; }
      msg(r, "", true);
      const n = BigInt(PF[b] + s);
      setK(r, "bin", n.toString(2)); setK(r, "oct", n.toString(8)); setK(r, "dec", n.toString(10)); setK(r, "hex", n.toString(16).toUpperCase());
    };
    r.addEventListener("input", up); up();
  });


/* Python dans un Web Worker (Pyodide) : vérification avec pyflakes, exécution avec délai maximal */
function pyWorker() {
  const BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
  importScripts(BASE + "pyodide.js");
  const PYCODE = `import ast, io
def _check(src):
    try:
        ast.parse(src)
    except SyntaxError as e:
        return "Erreur de syntaxe, ligne %s : %s" % (e.lineno, e.msg)
    try:
        from pyflakes.api import check
        from pyflakes.reporter import Reporter
    except ImportError:
        return "Syntaxe valide (l’analyse pyflakes n’a pas pu être chargée)."
    o = io.StringIO()
    check(src, "code", Reporter(o, o))
    return "Syntaxe valide.\\n" + (o.getvalue() or "Aucun avertissement (pyflakes).")
`;
  let py = null;
  const boot = (async () => {
    py = await loadPyodide({ indexURL: BASE });
    try {
      await py.loadPackage("micropip");
      await py.runPythonAsync("import micropip\nawait micropip.install('pyflakes==3.2.0')");
    } catch (e) { /* pyflakes facultatif */ }
    py.runPython(PYCODE);
    postMessage({ ready: true });
  })().catch(e => postMessage({ fail: String((e && e.message) || e) }));
  onmessage = async e => {
    const { id, mode, code } = e.data;
    await boot;
    try {
      if (mode === "check") { py.globals.set("_src", code); postMessage({ id, out: py.runPython("_check(_src)"), err: "" }); return; }
      let out = "", err = "";
      py.setStdout({ batched: s => { out += s + "\n"; } });
      py.setStderr({ batched: s => { out += s + "\n"; } });
      try { await py.runPythonAsync(code, { globals: py.toPy({}) }); }
      catch (x) {
        const m = String(x.message || x), L = m.split("\n"), i = L.findIndex(l => l.includes('File "<exec>"'));
        err = i >= 0 ? "Traceback (most recent call last):\n" + L.slice(i).join("\n") : m;
      }
      postMessage({ id, out, err });
    } catch (x) { postMessage({ id, out: "", err: String(x.message || x) }); }
  };
}
let W = null, ready = null, seq = 0;
const pend = {};
const startPy = () => {
  if (W) return ready;
  W = new Worker(URL.createObjectURL(new Blob(["(" + pyWorker.toString() + ")()"], { type: "text/javascript" })));
  ready = new Promise((res, rej) => {
    W.onmessage = e => {
      const d = e.data;
      if (d.ready) return res();
      if (d.fail) return rej(new Error(d.fail));
      const p = pend[d.id]; if (p) { delete pend[d.id]; p(d); }
    };
    W.onerror = () => rej(new Error("Impossible de charger Python (réseau ou navigateur)."));
  });
  return ready;
};
const callPy = async (mode, code) => {
  try { await startPy(); } catch (e) { if (W) W.terminate(); W = null; throw e; }
  return new Promise(res => {
    const id = ++seq; let t = 0;
    pend[id] = d => { clearTimeout(t); res(d); };
    W.postMessage({ id, mode, code });
    if (mode === "run") t = setTimeout(() => {
      if (pend[id]) { delete pend[id]; W.terminate(); W = null; res({ out: "", err: "Temps dépassé (15 s) : exécution arrêtée." }); }
    }, 15000);
  });
};

add("python", "Python", "Vérifie la syntaxe (avec pyflakes) ou exécute du Python, directement dans ton navigateur. Le premier lancement télécharge environ 10 Mo.",
  `<textarea class="in" rows="12" spellcheck="false" aria-label="Code Python">print("Bonjour")</textarea>
<div class="actions"><button class="chk">Vérifier</button><button class="run">Exécuter</button></div>
<p class="msg" role="status"></p><div class="out"></div>`,
  r => {
    const go = async mode => {
      const o = $(".out", r); o.textContent = "";
      msg(r, "Python se charge ou s’exécute…", true);
      try {
        const d = await callPy(mode, $(".in", r).value);
        if (mode === "check") { const ok = d.out.startsWith("Syntaxe valide"); o.textContent = d.out; msg(r, ok ? "Syntaxe valide." : "Erreur dans le code.", ok); }
        else { o.textContent = (d.out + (d.err ? (d.out ? "\n" : "") + d.err : "")) || "(aucune sortie)"; msg(r, d.err ? "Erreur pendant l’exécution." : "Exécution terminée.", !d.err); }
      } catch (e) { msg(r, e.message, false); }
    };
    $(".chk", r).onclick = () => go("check");
    $(".run", r).onclick = () => go("run");
  });

/* Chargement de scripts externes (CDN jsDelivr, versions fixées) */
const CDN = "https://cdn.jsdelivr.net/npm/";
const scripts = {};
const loadJs = src => scripts[src] || (scripts[src] = new Promise((res, rej) => {
  const s = document.createElement("script"); s.src = src; s.onload = res;
  s.onerror = () => { delete scripts[src]; rej(new Error("Chargement impossible, vérifie ta connexion : " + src.split("/").slice(3, 5).join("/"))); };
  document.head.appendChild(s);
}));

/* JavaScript : vérification et exécution dans un Worker isolé */
const JS_WORKER = `const out=[];
const fmt=a=>a.map(x=>{try{return typeof x==="string"?x:(JSON.stringify(x,null,2)??String(x))}catch(e){return String(x)}}).join(" ");
for(const k of ["log","info","warn","error"])console[k]=(...a)=>out.push((k==="log"||k==="info"?"":k+": ")+fmt(a));
onmessage=async e=>{try{const AF=Object.getPrototypeOf(async function(){}).constructor;const r=await new AF(e.data)();if(r!==undefined)out.push("→ "+fmt([r]));postMessage({out:out.join("\\n")})}catch(x){postMessage({out:out.join("\\n"),err:x.name+" : "+x.message})}};`;
const runJs = code => new Promise(res => {
  const w = new Worker(URL.createObjectURL(new Blob([JS_WORKER], { type: "text/javascript" })));
  const t = setTimeout(() => { w.terminate(); res({ out: "", err: "Temps dépassé (10 s) : exécution arrêtée." }); }, 10000);
  const end = d => { clearTimeout(t); w.terminate(); res(d); };
  w.onmessage = e => end(e.data);
  w.onerror = e => end({ out: "", err: e.message || "Erreur d’exécution." });
  w.postMessage(code);
});
add("javascript", "JavaScript", "Vérifie la syntaxe ou exécute du JavaScript dans un worker isolé de la page (10 s maximum). Les modules import et export ne sont pas pris en charge.",
  `<textarea class="in" rows="12" spellcheck="false" aria-label="Code JavaScript">console.log("Bonjour");</textarea>
<div class="actions"><button class="chk">Vérifier la syntaxe</button><button class="run">Exécuter</button></div>
<p class="msg" role="status"></p><div class="out"></div>`,
  r => {
    const AF = Object.getPrototypeOf(async function () {}).constructor;
    $(".chk", r).onclick = () => {
      $(".out", r).textContent = "";
      try { new AF($(".in", r).value); msg(r, "Syntaxe valide.", true); }
      catch (e) { msg(r, e.name + " : " + e.message, false); }
    };
    $(".run", r).onclick = async () => {
      msg(r, "Exécution…", true);
      const d = await runJs($(".in", r).value), o = $(".out", r);
      o.textContent = d.out || (d.err ? "" : "(aucune sortie)");
      if (d.err) o.textContent += (d.out ? "\n" : "") + d.err;
      msg(r, d.err ? "Erreur pendant l’exécution." : "Exécution terminée.", !d.err);
    };
  });

/* Vérificateur de syntaxe multi-langages (tree-sitter en WebAssembly) */
const LANGS = [["python", "Python"], ["javascript", "JavaScript"], ["typescript", "TypeScript"], ["tsx", "TSX (React)"], ["java", "Java"], ["kotlin", "Kotlin"], ["scala", "Scala"],
  ["c", "C"], ["cpp", "C++"], ["c_sharp", "C#"], ["objc", "Objective-C"], ["go", "Go"], ["rust", "Rust"], ["swift", "Swift"], ["php", "PHP"], ["bash", "Bash"],
  ["ocaml", "OCaml"], ["elixir", "Elixir"], ["zig", "Zig"], ["solidity", "Solidity"], ["css", "CSS"], ["json", "JSON"], ["yaml", "YAML"], ["toml", "TOML"]];
const TSV = CDN + "web-tree-sitter@0.20.8/", GRAM = CDN + "tree-sitter-wasms@0.1.13/out/tree-sitter-";
let tsReady = null; const langs = {};
const getParser = async name => {
  if (!tsReady) tsReady = loadJs(TSV + "tree-sitter.js").then(() => window.TreeSitter.init({ locateFile: () => TSV + "tree-sitter.wasm" })).catch(e => { tsReady = null; throw e; });
  await tsReady;
  if (!langs[name]) langs[name] = window.TreeSitter.Language.load(GRAM + name + ".wasm").catch(e => { delete langs[name]; throw e; });
  const p = new window.TreeSitter(); p.setLanguage(await langs[name]); return p;
};
/*TS-START*/
const collectErrors = root => {
  const out = [];
  (function w(n) {
    if (out.length >= 25) return;
    if (n.type === "ERROR" || n.isMissing()) { out.push(n); return; }
    if (n.hasError()) n.children.forEach(w);
  })(root);
  return out;
};
const explain = (nodes, src) => {
  const L = src.split("\n");
  return nodes.map(n => {
    const p = n.startPosition;
    return (n.isMissing() ? "Élément manquant (" + n.type + ")" : "Syntaxe inattendue") + " : ligne " + (p.row + 1) + ", colonne " + (p.column + 1) + "\n    " + (L[p.row] || "").trim().slice(0, 100);
  }).join("\n");
};
/*TS-END*/
add("syntaxe", "Syntaxe (24 langages)", "Repère les erreurs de syntaxe de ton code. Les erreurs de type, les variables non définies et les imports manquants ne sont pas détectés.",
  `<label>Langage</label><select class="lang">${LANGS.map(l => `<option value="${l[0]}">${l[1]}</option>`).join("")}</select>
<label>Code</label><textarea class="in" rows="12" spellcheck="false"></textarea>
<div class="actions"><button class="go">Vérifier la syntaxe</button></div><p class="msg" role="status"></p><div class="out"></div>`,
  r => {
    $(".go", r).onclick = async () => {
      const o = $(".out", r); o.textContent = ""; msg(r, "Chargement de l’analyseur…", true);
      try {
        const src = $(".in", r).value, t = (await getParser($(".lang", r).value)).parse(src);
        if (!t.rootNode.hasError()) { msg(r, "Aucune erreur de syntaxe détectée.", true); return; }
        const E = collectErrors(t.rootNode);
        o.textContent = E.length ? explain(E, src) : "Position de l’erreur introuvable.";
        msg(r, E.length ? E.length + " problème(s) de syntaxe." : "Erreur de syntaxe détectée.", false);
      } catch (e) { msg(r, e.message, false); }
    };
  });

/* Formateur de code (Prettier) */
const FMT = [["JavaScript", "babel", ["babel", "estree"]], ["TypeScript", "typescript", ["typescript", "estree"]], ["JSON", "json", ["babel", "estree"]],
  ["CSS", "css", ["postcss"]], ["SCSS", "scss", ["postcss"]], ["Less", "less", ["postcss"]], ["HTML", "html", ["html", "babel", "estree", "postcss"]],
  ["Markdown", "markdown", ["markdown"]], ["YAML", "yaml", ["yaml"]], ["GraphQL", "graphql", ["graphql"]]];
add("format", "Formateur (10 langages)", "Remet en forme ton code avec Prettier : indentation, espaces et retours à la ligne.",
  `<label>Langage</label><select class="lang">${FMT.map(f => `<option>${f[0]}</option>`).join("")}</select>
<label>Indentation</label><select class="ind"><option value="2">2 espaces</option><option value="4">4 espaces</option><option value="tab">Tabulation</option></select>
<label>Code</label><textarea class="in" rows="10" spellcheck="false"></textarea>
<div class="actions"><button class="go">Formater</button><button class="ghost" data-copy=".res">Copier le résultat</button></div><p class="msg" role="status"></p>
<textarea class="res" rows="10" readonly spellcheck="false" aria-label="Résultat"></textarea>`,
  r => {
    $(".go", r).onclick = async () => {
      const f = FMT[$(".lang", r).selectedIndex], ind = $(".ind", r).value, P = CDN + "prettier@3.3.3/";
      msg(r, "Chargement de Prettier…", true);
      try {
        await loadJs(P + "standalone.js");
        for (const p of f[2]) await loadJs(P + "plugins/" + p + ".js");
        $(".res", r).value = await window.prettier.format($(".in", r).value, Object.assign({ parser: f[1], plugins: f[2].map(p => window.prettierPlugins[p]) }, ind === "tab" ? { useTabs: true } : { tabWidth: +ind }));
        msg(r, "Code formaté.", true);
      } catch (e) { msg(r, "Erreur : " + String(e.message || e).split("\n")[0], false); }
    };
  });


/* SQL, YAML, entités HTML, Markdown, chmod (petites bibliothèques dans libs/, chargées à la demande) */
const sq = lang => async s => { await loadJs("libs/sql-formatter.min.js"); return sqlFormatter.format(s, { language: lang, keywordCase: "upper" }); };
io("sql", "SQL", "Formate une requête SQL. Choisis le dialecte.", [
  ["SQL standard", sq("sql")], ["MySQL", sq("mysql")], ["MariaDB", sq("mariadb")], ["PostgreSQL", sq("postgresql")],
  ["SQLite", sq("sqlite")], ["SQL Server", sq("transactsql")], ["Oracle", sq("plsql")]
]);
io("yaml", "YAML", "Convertis du YAML en JSON, ou du JSON en YAML.", [
  ["YAML vers JSON", async s => { await loadJs("libs/js-yaml.min.js"); return JSON.stringify(jsyaml.load(s), null, 2); }],
  ["JSON vers YAML", async s => { await loadJs("libs/js-yaml.min.js"); return jsyaml.dump(JSON.parse(s)); }]
]);
io("html", "Entités HTML", "Échappe ou déséchappe du texte pour le HTML.", [
  ["Échapper", s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))],
  ["Déséchapper", s => new DOMParser().parseFromString(s, "text/html").documentElement.textContent]
]);

add("markdown", "Aperçu Markdown", "Écris du Markdown et vois le rendu en direct (le HTML généré est nettoyé par DOMPurify).",
  `<div class="grid2"><div><label>Markdown</label><textarea class="in" rows="14" spellcheck="false"># Titre

Du **gras**, de l’*italique* et du \`code\`.

- un
- deux</textarea></div><div><label>Aperçu</label><div class="out md"></div></div></div><p class="msg" role="status"></p>`,
  r => {
    let ok = false;
    const up = async () => {
      try {
        if (!ok) { await Promise.all([loadJs("libs/marked.umd.js"), loadJs("libs/purify.min.js")]); ok = true; }
        $(".out", r).innerHTML = DOMPurify.sanitize(marked.parse($(".in", r).value));
        msg(r, "", true);
      } catch (e) { msg(r, e.message, false); }
    };
    $(".in", r).addEventListener("input", up); up();
  });

add("chmod", "Permissions chmod", "Coche les droits Unix pour obtenir la valeur octale et la notation symbolique.",
  `<div class="perm"><span></span>${[["Lecture", 4], ["Écriture", 2], ["Exécution", 1]].map(c => `<b>${c[0]}</b>`).join("")}${[["Propriétaire", 64], ["Groupe", 8], ["Autres", 1]].map(rw =>
    `<span>${rw[0]}</span>` + [["Lecture", 4], ["Écriture", 2], ["Exécution", 1]].map(c => `<input type="checkbox" data-v="${rw[1] * c[1]}" aria-label="${rw[0]} : ${c[0]}">`).join("")).join("")}</div>
<label>Ou saisis la valeur octale</label><input type="text" class="oi" maxlength="3" placeholder="755" autocomplete="off"><p class="msg" role="status"></p>` +
  rowsHtml([["Octal", "oct"], ["Symbolique", "sym"], ["Commande", "cmd"]]),
  r => {
    const bx = [...r.querySelectorAll("[data-v]")];
    const draw = () => {
      const n = bx.reduce((a, b) => a + (b.checked ? +b.dataset.v : 0), 0), o = n.toString(8).padStart(3, "0");
      setK(r, "oct", o); setK(r, "cmd", "chmod " + o + " fichier");
      setK(r, "sym", "rwxrwxrwx".split("").map((c, i) => (n & (256 >> i)) ? c : "-").join(""));
    };
    bx.forEach(b => { b.onchange = draw; });
    $(".oi", r).oninput = e => {
      const v = e.target.value;
      if (/^[0-7]{3}$/.test(v)) { const n = parseInt(v, 8); bx.forEach(b => { b.checked = !!(n & +b.dataset.v); }); draw(); msg(r, "", true); }
      else msg(r, v ? "Saisis 3 chiffres de 0 à 7." : "", !v);
    };
    draw();
  });

/* Pages du site */
const PAGES = [
  { f: "convertir.html", n: "Convertisseurs", d: "Change un contenu de format : JSON, YAML, Base64, URL, JWT, entités HTML, casse, bases numériques.", t: ["json", "yaml", "base64", "url", "jwt", "html", "casse", "bases"] },
  { f: "texte.html", n: "Texte", d: "Compte, compare, teste des regex, prévisualise du Markdown et génère du faux texte.", t: ["compteur", "regex", "diff", "lorem", "markdown"] },
  { f: "securite.html", n: "Sécurité", d: "Empreintes SHA, mots de passe solides, identifiants UUID et permissions chmod.", t: ["hash", "mdp", "uuid", "chmod"] },
  { f: "code.html", n: "Code", d: "Vérifie la syntaxe de 24 langages, formate du code et du SQL, exécute Python et JavaScript.", t: ["syntaxe", "python", "javascript", "format", "sql"] },
  { f: "dates-couleurs.html", n: "Dates et couleurs", d: "Timestamps Unix et conversions de couleurs.", t: ["temps", "couleur"] }
];
const byId = id => T.find(t => t.id === id);
const cur = PAGES.find(p => p.f === (location.pathname.split("/").pop() || "index.html"));
const links = [["index.html", "Accueil"]].concat(PAGES.map(p => [p.f, p.n]))
  .map(([f, n]) => `<a href="${f}"${(cur ? cur.f === f : f === "index.html") ? ' aria-current="page"' : ""}>${n}</a>`).join("");
$("#app").innerHTML = `<header><h1><a href="index.html">Établi</a></h1><p>${cur ? cur.d : "Les petits outils dont tout développeur a besoin, rangés par thème. Tout est calculé dans ton navigateur : rien n’est envoyé sur un serveur."}</p></header>
<nav class="pages" aria-label="Pages">${links}</nav><div id="view"></div><footer>Aucun traceur, aucune donnée envoyée.</footer>`;

if (!cur) {
  $("#view").innerHTML = `<input type="search" id="q" placeholder="Chercher un outil" aria-label="Chercher un outil"><div class="cards">` +
    PAGES.map(p => `<section class="card"><h2><a href="${p.f}">${p.n}</a></h2><p class="hint">${p.d}</p><div class="chips">` +
      p.t.map(id => `<a class="chip" href="${p.f}#${id}">${byId(id).name}</a>`).join("") + `</div></section>`).join("") + `</div>`;
  $("#q").addEventListener("input", e => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll(".card").forEach(c => {
      let n = 0;
      c.querySelectorAll(".chip").forEach(a => { const hide = !!q && !a.textContent.toLowerCase().includes(q); a.hidden = hide; if (!hide) n++; });
      c.hidden = !n;
    });
  });
} else {
  const L = cur.t.map(byId);
  $("#view").innerHTML = `<div class="layout"><div class="side"><nav id="nav" aria-label="Outils"></nav></div><main id="main"></main></div>`;
  const nav = $("#nav"), main = $("#main");
  L.forEach(t => {
    const a = document.createElement("a"); a.href = "#" + t.id; a.textContent = t.name; nav.appendChild(a);
    const s = document.createElement("section"); s.id = "t-" + t.id; s.hidden = true;
    s.innerHTML = `<h2>${t.name}</h2><p class="hint">${t.hint}</p>${t.html}`;
    main.appendChild(s); if (t.init) t.init(s);
  });
  const show = () => {
    let id = location.hash.slice(1);
    if (!L.some(t => t.id === id)) id = L[0].id;
    L.forEach(t => { $("#t-" + t.id).hidden = t.id !== id; });
    nav.querySelectorAll("a").forEach(a => { if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  };
  window.addEventListener("hashchange", show); show();
}

/* Bouton Copier */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  const el = b.closest("section").querySelector(b.getAttribute("data-copy"));
  const txt = "value" in el ? el.value : el.textContent;
  if (!b.dataset.label) b.dataset.label = b.textContent;
  navigator.clipboard.writeText(txt).then(() => { b.textContent = "Copié"; }, () => { b.textContent = "Copie impossible"; })
    .then(() => setTimeout(() => { b.textContent = b.dataset.label; }, 1300));
});
})();
