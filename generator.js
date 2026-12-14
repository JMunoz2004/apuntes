/* Generador de código DAVD — sin IA, todo en el navegador */
(function (root) {
  "use strict";

  // ---------- CSV ----------
  function detectSep(firstLine) {
    const counts = { ",": 0, ";": 0, "\t": 0, "|": 0 };
    let inQ = false;
    for (const ch of firstLine) {
      if (ch === '"') inQ = !inQ;
      else if (!inQ && ch in counts) counts[ch]++;
    }
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  }

  function parseCSV(text) {
    text = text.replace(/^﻿/, "");
    const nl = text.indexOf("\n");
    const firstLine = text.slice(0, nl > 0 ? nl : text.length);
    const sep = detectSep(firstLine);
    const rows = [];
    let row = [], field = "", inQ = false, i = 0;
    const n = text.length;
    while (i < n) {
      const ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"') { inQ = true; i++; continue; }
      if (ch === sep) { row.push(field); field = ""; i++; continue; }
      if (ch === "\r") { i++; continue; }
      if (ch === "\n") {
        row.push(field); field = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
        i++; continue;
      }
      field += ch; i++;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    let header = rows.length ? rows.shift().map((h) => h.trim()) : [];
    // mismos nombres que pondrá pandas: "Unnamed: 0" y duplicados "x.1"
    const seen = {};
    header = header.map((h, j) => {
      let name = h === "" ? "Unnamed: " + j : h;
      if (seen[name] !== undefined) { seen[name]++; name = name + "." + seen[name]; } else seen[name] = 0;
      return name;
    });
    return { sep, header, rows };
  }

  // ---------- Perfilado ----------
  const ISO_DATE = /^\d{4}[-/]\d{1,2}([-/]\d{1,2})?([ T]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?)?$/;
  const DMY_DATE = /^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}( \d{1,2}:\d{2}(:\d{2})?)?$/;
  const NUM_RE = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
  const NUM_COMMA_RE = /^[-+]?\d+,\d+$/;
  const isNum = (v) => v !== "" && NUM_RE.test(v.trim());
  const NULLS = new Set(["", "nan", "null", "na", "n/a", "none", "?", "-"]);

  function profile(text, fileName) {
    const { sep, header, rows } = parseCSV(text);
    const nrows = rows.length;
    let decimalComma = false;
    const columns = header.map((name, j) => {
      let nulls = 0, nums = 0, numsComma = 0, isoD = 0, dmyD = 0, filled = 0, capped = false;
      const uniq = new Map();
      let min = Infinity, max = -Infinity;
      for (const r of rows) {
        const v = (r[j] === undefined ? "" : r[j]).trim();
        if (NULLS.has(v.toLowerCase())) { nulls++; continue; }
        filled++;
        if (uniq.size < 20000 || uniq.has(v)) uniq.set(v, (uniq.get(v) || 0) + 1);
        else capped = true;
        if (isNum(v)) { nums++; const x = Number(v); if (x < min) min = x; if (x > max) max = x; }
        else if (sep === ";" && NUM_COMMA_RE.test(v)) { numsComma++; const x = Number(v.replace(",", ".")); if (x < min) min = x; if (x > max) max = x; }
        else if (ISO_DATE.test(v)) isoD++;
        else if (DMY_DATE.test(v)) dmyD++;
      }
      const nunique = capped ? filled : uniq.size;
      const numeric = filled > 0 && (nums + numsComma) / filled > 0.97;
      if (numeric && numsComma > 0) decimalComma = true;
      let kind;
      const lname = name.toLowerCase();
      const idName = /(^|_)id$|^id_|_id_|^id$|^unnamed/.test(lname);
      if (filled === 0) kind = "empty";
      else if ((isoD + dmyD) / filled > 0.95) kind = "date";
      else if (numeric) {
        if (nunique === 1) kind = "const";
        else if (nunique === 2) kind = "bin";
        else if (idName && nunique > 0.9 * filled) kind = "id";
        else kind = "num";
      } else {
        if (nunique === 1) kind = "const";
        else if (nunique === 2) kind = "bin";
        else if (nunique <= 30 || nunique <= 0.01 * filled) kind = "cat";
        else if (idName || nunique > 0.5 * filled) kind = "id";
        else kind = "text";
      }
      const top = [...uniq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map((e) => e[0]);
      return { name, kind, nulls, nunique, min, max, top, isoDate: isoD >= dmyD, numeric };
    });
    const out = { fileName: fileName || "datos.csv", sep, nrows, columns, decimal: decimalComma ? "," : "." };
    Object.defineProperty(out, "_rows", { value: rows, enumerable: false });
    Object.defineProperty(out, "_header", { value: header, enumerable: false });
    return out;
  }

  // ---------- Enunciado ----------
  function norm(s) {
    return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  const MODEL_WORDS = [
    ["lineal", /regresion lineal|linear ?regression|modelo lineal/],
    ["logistica", /regresion logistica|logistic ?regression|logistica/],
    ["rf", /random ?forest|bosques? aleatorios?/],
    ["arbol", /arbol(es)? de (decision|clasificacion|regresion)|decision ?tree/],
    ["elasticnet", /elastic ?net/],
    ["svc", /\bsvm\b|\bsvc\b|linearsvc|maquinas? de (vectores de )?soporte|support vector/],
  ];

  function parseEnunciado(text, prof) {
    const t = norm(text);
    const res = { model: null, models: [], mentioned: [], leak: [], derived: [], valueHits: {}, api: false, task: null, target: null, aggregate: false, clustering: false,
      nViz: 6, nDash: 4, interactivos: 2, preguntas: [], tareas: [], plantilla: false, modeloOpcional: false };
    const num = "(\\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)";
    const toInt = (s) => ({ dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 }[s] || parseInt(s));
    const viz = "(visualizaciones|graficos|graficas|graficos diferentes|visualizaciones diferentes)";
    const reViz = [new RegExp("(?:al menos|como minimo|minimo|min\\.?)[, ]*" + num + "\\s*" + viz), new RegExp(num + "\\s*" + viz + "[^.\\n]{0,25}(como minimo|minimo|al menos)")];
    // en el analisis (no el dashboard)
    const tNoDash = t.replace(/\*/g, "").replace(/dashboard[^.\n]*/g, "");
    for (const r of reViz) { const m = tNoDash.match(r); if (m) { res.nViz = toInt(m[1]); break; } }
    const md = t.match(new RegExp("dashboard[^.\\n]{0,40}?" + num + "\\s*" + viz)) || t.match(new RegExp("dashboard con (?:al menos|minimo)?[, ]*" + num));
    if (md) res.nDash = toInt(md[1]);
    const m3 = t.match(new RegExp(num + "\\s*componentes? interactiv"));
    if (m3) res.interactivos = toInt(m3[1]);
    if (/clusteriz|cluster|k-?means|segmentaci|agrupacion de (clientes|pacientes|usuarios)/.test(t)) res.clustering = true;
    if (/nivel agregado|no por barrio|no por distrito|agregad[oa]s? por (fecha|mes|ano|dia)|group_?by para sacar variables agregadas por fecha/.test(t)) res.aggregate = true;
    if (/\.docx/.test(t) || /plantilla/.test(t)) res.plantilla = true;
    if (/no es obligatori|es opcional|opcional/.test(t)) res.modeloOpcional = true;
    if (/flask|api rest|endpoint|\/predict/.test(t)) res.api = true;

    const named = MODEL_WORDS.filter(([, re]) => re.test(t)).map(([k]) => k);
    const eleccion = /a elegir entre|puedes elegir|elige entre|elegir un/.test(t);
    const hasClf = /clasificacion|clasificar/.test(t), hasReg = /regresion/.test(t);
    if (eleccion && hasClf && hasReg) res.model = "eleccion";
    else if (named.length) {
      res.model = "concreto";
      res.models = named.includes("logistica") && named.includes("lineal") && !/regresion lineal/.test(t) ? named.filter((m) => m !== "lineal") : named;
      if (res.models.some((m) => m === "lineal" || m === "elasticnet")) res.task = "regresion";
      if (res.models.some((m) => m === "logistica" || m === "svc")) res.task = "clasificacion";
    } else if (hasClf) { res.model = "dos"; res.task = "clasificacion"; }
    else if (hasReg || /modelo|predic|predecir/.test(t)) res.model = "dos";
    else res.model = "ninguno";
    if (!res.task && /clasificacion|clasificar/.test(t) && !hasReg) res.task = "clasificacion";

    if (prof) {
      const names = prof.columns.map((c) => c.name);
      const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // quitar la tabla/lista que describe las variables (líneas que empiezan por el nombre de una columna)
      const nset = new Set(names.map(norm));
      const body = (text || "").split(/\n/).filter((l) => {
        const tl = l.trim();
        if (tl.startsWith("|")) return false;
        const first = norm(tl.replace(/^[-*•]\s*/, "").replace(/[`*]/g, "")).split(/[\s\t:|]+/)[0];
        return !(first && nset.has(first));
      }).join("\n");
      res.body = body;
      // columnas que el enunciado dice que son fuga de información
      const leakLines = body.split(/\n/).filter((l) => /leakage|fuga de informacion|no deben usarse|no se deben usar|no uses|no utilices|solo se conocen (despues|después)/i.test(norm(l)));
      res.leak = names.filter((nm) => leakLines.some((l) => new RegExp("(^|[^a-z0-9_])" + esc(norm(nm)) + "([^a-z0-9_]|$)").test(norm(l))));
      // variables derivadas que propone el enunciado
      res.derived = [...new Set((norm(body).match(/\b(total_nights|total_guests|room_upgraded|[a-z]+_(month|weekday|mes|dia_semana))\b/g) || []))].filter((d) => !nset.has(d));
      // valores de categorías que nombra el enunciado (p. ej. "Online TA")
      res.valueHits = {};
      for (const c of prof.columns) {
        if (c.kind !== "cat") continue;
        const hits = c.top.filter((v) => v.length > 2 && !/^\d+$/.test(v) && new RegExp("(^|[^a-z0-9])" + esc(norm(v)) + "([^a-z0-9]|$)").test(norm(body)));
        if (hits.length) res.valueHits[c.name] = hits.length;
      }
      const t = norm(body);
      const found = [];
      for (const nm of names) {
        const nn = norm(nm);
        if (nn.length < 1) continue;
        const rx = new RegExp("(predecir|predice|prediga|explique|explica|explicar|dinamica del|variable objetivo|target|objetivo)[^.\\n]{0,80}?(^|[^a-z0-9_])" + esc(nn) + "([^a-z0-9_]|$)");
        const m = t.match(rx);
        if (m) found.push([m.index + m[0].length, nm]);
      }
      // si el enunciado da a elegir, nos quedamos con la primera que aparezca
      found.sort((a, b) => a[0] - b[0]);
      if (found.length) res.target = found[0][1];
      // todas las columnas que nombra el enunciado, en orden de aparición
      const ment = [];
      // las notas sobre nulos, fuga o variables a construir no cuentan como "variables de interés"
      const tMent = norm(body.split(/\n/).filter((l) => !/nulo|null|leakage|fuga|no deben usarse|imposible|atipic|outlier|puedes construir|pd\.to_datetime/.test(norm(l))).join("\n"));
      for (const c of prof.columns) {
        const nn = norm(c.name);
        if (nn.length < 2 || c.kind === "id" || c.kind === "text") continue;
        const m = tMent.match(new RegExp("(^|[^a-z0-9_])" + esc(nn) + "([^a-z0-9_]|$)"));
        if (m) ment.push([m.index, c.name]);
      }
      ment.sort((a, b) => a[0] - b[0]);
      res.mentioned = ment.map((x) => x[1]).filter((v, i, a) => a.indexOf(v) === i);
      // hipótesis que plantea el enunciado ("la dirección sospecha que...")
      const frases = body.replace(/\*\*|`/g, "").split(/(?<=[.!?])\s+|\n/);
      const hip = frases.find((f) => /sospecha|cree que|creen que|hipotesis|piensa que|piensan que|intuye|teoria|dicen que|opinan/.test(norm(f)));
      res.hipotesis = null;
      if (hip) {
        const nh = norm(hip);
        const valores = [];
        for (const c of prof.columns) {
          if (c.kind !== "cat") continue;
          for (const v of c.top) if (String(v).length > 2 && !/^\d+$/.test(v) && new RegExp("(^|[^a-z0-9])" + esc(norm(String(v))) + "([^a-z0-9]|$)").test(nh)
            && !valores.some((x) => x.col === c.name && norm(x.val.trim()) === norm(String(v).trim()))) valores.push({ col: c.name, val: String(v).trim() });
        }
        const SIN = [[/antelaci/, /lead|antelaci/], [/precio|tarifa|caro|barat|cuota/, /price|precio|^adr$|tarifa|fare|fee|cuota|mensual/], [/edad|mayores|jovenes/, /^age$|edad/],
          [/ingreso|salario|renta/, /income|salar|renta|ingres/], [/duracion|estancia|noches/, /duration|duracion|nights|noches/], [/distancia|lejos/, /distanc/],
          [/descuento/, /discount|descuento/], [/temperatura|calor|frio/, /temp/], [/peticion/, /request|peticion/]];
        const numericas = [];
        for (const c of prof.columns) {
          if (!c.numeric || c.kind !== "num") continue;
          const nn = norm(c.name);
          if (new RegExp("(^|[^a-z0-9_])" + esc(nn) + "([^a-z0-9_]|$)").test(nh) || SIN.some(([w, rx]) => w.test(nh) && rx.test(nn))) numericas.push(c.name);
        }
        const SIN_C = [[/promocion|oferta|descuento/, /promo|offer|oferta|descuento|discount/], [/canal/, /channel|canal/], [/competencia|otro gimnasio|low cost/, /reason|motivo/]];
        const categoricas = prof.columns.filter((c) => c.kind === "cat" && c.nunique <= 15 && SIN_C.some(([w, rx]) => w.test(nh) && rx.test(norm(c.name)))).map((c) => c.name);
        if (valores.length || numericas.length || categoricas.length)
          res.hipotesis = { texto: hip.trim(), valores: valores.slice(0, 3), numericas: numericas.slice(0, 2), categoricas: categoricas.slice(0, 2) };
      }
      // sinónimos en castellano para nombres de columnas en inglés
      const SYN_G = [[/ciudad/, /city|ciudad|town/], [/ubicacion|localizacion/, /location|ubicacion|localizacion/], [/pais/, /country|pais/], [/region|zona/, /region|zona|area/],
        [/tienda/, /store|tienda|shop/], [/cargador/, /charger|cargador/], [/cliente/, /customer|cliente|client/], [/producto/, /product|producto|item/], [/canal/, /channel|canal/],
        [/barrio|distrito/, /neigh|barrio|distrit/], [/hotel/, /^hotel$/], [/centro|gimnasio|sede|club/, /gym|centro|sede|club|store/], [/genero|sexo/, /gender|sex|genero/], [/categoria/, /categor/], [/departamento/, /depart/], [/marca/, /brand|marca/],
        [/vehiculo/, /vehicle|vehiculo/], [/usuario/, /user|usuario/], [/pago/, /payment|pago/], [/plan|tarifa/, /plan|tarifa/], [/especie/, /species|especie/]];
      const catCols = prof.columns.filter((c) => c.kind === "cat" && c.nunique >= 2 && c.nunique <= 60);
      const gm = [];
      const reG = /(?:entre|por|cada|segun)\s+(?:el |la |los |las |sus |su )?(?:tipo de |tipos de )?([a-z_]+)/g;
      let mm;
      while ((mm = reG.exec(t))) {
        const w = mm[1];
        const hit = catCols.find((c) => norm(c.name) === w || norm(c.name) + "s" === w || norm(c.name) + "es" === w)
          || catCols.find((c) => SYN_G.some(([wr, cr]) => wr.test(w) && cr.test(norm(c.name)) && (!/tipo/.test(mm[0]) || /type|tipo/.test(norm(c.name)))))
          || catCols.find((c) => SYN_G.some(([wr, cr]) => wr.test(w) && cr.test(norm(c.name))));
        if (hit && !gm.includes(hit.name)) gm.push(hit.name);
      }
      res.groupsMent = gm;
      // fórmulas de variables nuevas: `nueva = col_a / (col_b / 60)`
      res.formulas = [];
      const reF = /`\s*([a-z][a-z0-9_]*)\s*=\s*([^`]+)`/gi;
      while ((mm = reF.exec(text || ""))) {
        const expr = mm[2].trim();
        const toks = expr.match(/[a-z_][a-z0-9_]*/gi) || [];
        if (!nset.has(norm(mm[1])) && toks.length && toks.every((tk) => names.includes(tk)) && /^[a-z0-9_\s+\-*/().]+$/i.test(expr) && !/==|!=/.test(expr))
          res.formulas.push({ name: mm[1], expr });
      }
      res.ageName = ((norm(body).match(/\b([a-z]+_age_days)\b/) || [])[1]) || null;
      // penalización por minuto: "0,20 €/min a partir del minuto 15 de idle"
      res.penalty = null;
      const mp = t.match(/(\d+(?:[.,]\d+)?)\s*(?:€|eur|euros)\s*\/\s*min[a-z]*[^.?\n]{0,40}?minuto\s*(\d+)/);
      if (mp) {
        const linea = (t.split(/\n/).find((l) => l.includes(mp[0])) || t);
        const pc = prof.columns.find((c) => c.numeric && c.kind === "num" && norm(c.name).split("_").some((w) => w.length > 2 && !/minutes|minutos|min|time/.test(w) && linea.includes(w)));
        const pg = catCols.find((c) => SYN_G.some(([wr, cr]) => wr.test(linea) && cr.test(norm(c.name)) && (!/tipo de/.test(linea) || /type|tipo/.test(norm(c.name)))));
        if (pc) res.penalty = { rate: parseFloat(mp[1].replace(",", ".")), threshold: parseInt(mp[2]), col: pc.name, group: pg ? pg.name : null };
      }
      res.requests = /\brequests\b/.test(text || "");
      const mx = norm(text || "").match(/fecha de extraccion[^0-9]{0,15}(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      res.extraction = mx ? `${mx[3]}-${mx[2].padStart(2, "0")}-${mx[1].padStart(2, "0")}` : null;
      // objetivo implícito: "perdemos socios", "a punto de irse", "bajas" -> columna de estado con valor Baja
      if (!res.target && /baja|abandon|churn|perdemos|se van|irse|se marchan|cancelan|dejan de|fuga de clientes/.test(t)) {
        const POS = /^(baja|bajas|churn|churned|cancelad[oa]|cancelled|canceled|abandono|si|yes|true|1|exited|left|inactivo)$/;
        const cand = prof.columns.filter((c) => (c.kind === "cat" || c.kind === "bin") && c.nunique <= 6 && c.top.some((v) => POS.test(norm(String(v).trim())))
          && /status|estado|churn|baja|abandon|cancel|exited|left|attrition|activo|situacion/.test(norm(c.name)));
        if (cand.length) {
          res.target = cand[0].name;
          res.task = "clasificacion";
          res.positiveGuess = String(cand[0].top.find((v) => POS.test(norm(String(v).trim())))).trim();
          res.targetInferido = true;
        }
      }
      // segunda variable para comparar ("entre hoteles", "por ciudad")
      res.group2 = prof.columns.filter((c) => c.kind === "cat" && c.nunique >= 2 && c.nunique <= 15 &&
        new RegExp("(entre|por|cada)\\s+(los |las |sus |el |la )?" + esc(norm(c.name)) + "(es|s)?([^a-z0-9_]|$)").test(t)).map((c) => c.name);
      if (!res.target && /precio de la vivienda/.test(t)) {
        const p = names.find((n) => /price|precio/.test(norm(n)) && /m2|metro/.test(norm(n)));
        if (p) res.target = p;
      }
    }
    const lines = (text || "").split(/\n/).map((l) => l.trim()).filter(Boolean);
    const limpiaP = (l) => l.replace(/^[-*•]\s*/, "").replace(/\*\*/g, "").replace(/(^|\s)\*([^*]+)\*/g, "$1$2").replace(/`/g, "").trim();
    res.preguntas = lines.filter((l) => /^([-*•]\s*)?(\*\*)?\s*(P\d+\.?\s*)?(\*\*)?\s*¿/.test(l) || l.startsWith("¿") || /\?(\*\*)?$/.test(l)).map(limpiaP).slice(0, 12);
    if (!res.preguntas.length) {
      res.preguntas = lines.filter((l) => /^[-*•]\s*(\*\*)?\s*(qué|cómo|cuál|cuáles|cuánto|cuántos|dónde|cuándo|por qué|quién)(?=[\s*])/i.test(l))
        .map((l) => { const q = l.replace(/^[-*•]\s*/, "").replace(/\*\*/g, "").replace(/`/g, "").replace(/[.:;]+$/, "").trim(); return "¿" + q.charAt(0).toUpperCase() + q.slice(1) + "?"; }).slice(0, 8);
    }
    res.tareas = lines.filter((l) => /\(\d+(\.\d+)?\s*punto/i.test(l) || /^\d+\.\s/.test(l)).slice(0, 8);
    return res;
  }

  // ---------- Sugerencias automáticas ----------
  const isCatLike = (c) => c.kind === "cat" || c.kind === "bin";

  function modelsFor(task, enun) {
    const named = (enun && enun.models) || [];
    if (enun && enun.model === "concreto" && named.length) {
      // adaptar el nombre al tipo de problema
      return named.map((m) => (task === "clasificacion" && m === "lineal") ? "logistica" : (task === "regresion" && m === "logistica") ? "lineal" : m)
        .filter((m) => !(task === "clasificacion" && m === "elasticnet") && !(task === "regresion" && m === "svc"))
        .filter((m, i, a) => a.indexOf(m) === i);
    }
    if (enun && enun.model === "ninguno" && !enun.modeloOpcional) return [];
    return task === "clasificacion" ? ["logistica", "rf"] : ["lineal", "rf"];
  }

  function suggest(prof, enun) {
    const cols = prof.columns;
    const dates = cols.filter((c) => c.kind === "date").map((c) => c.name);
    const conHora = dates.filter((d) => { const c = cols.find((x) => x.name === d); return c && c.top.some((v) => /\d{1,2}:\d{2}/.test(String(v))); });
    const dateCol = conHora.find((d) => !/opening|apertura|alta|birth|nacim|registro|signup|creat/i.test(d))
      || dates.find((d) => /arrival|llegada|fecha_?evento|start|inicio|datetime|timestamp|date$/i.test(d) && !/booking|reserva|alta|opening|apertura|birth|nacim|signup/i.test(d))
      || dates.find((d) => !/opening|apertura|alta|birth|nacim|registro|signup|creat|cancel|baja|end|fin|salida/i.test(d)) || dates[0] || null;
    let target = enun && enun.target;
    if (!target) {
      const named = cols.find((c) => /^(y|target|objetivo|label|class|clase)$/i.test(c.name));
      if (named) target = named.name;
    }
    if (!target && enun && enun.mentioned) {
      const firstNum = enun.mentioned.find((n) => { const c = cols.find((x) => x.name === n); return c && c.numeric && c.kind === "num"; });
      if (firstNum) target = firstNum;
    }
    const tc = cols.find((c) => c.name === target);
    let task = null;
    if (tc) {
      if (!tc.numeric) task = "clasificacion";
      else if (tc.kind === "bin") task = "clasificacion";
      else task = (enun && enun.task) || "regresion";
    }
    const groupCands = cols.filter((c) => c.name !== target && (c.kind === "cat" || (c.kind === "num" && Number.isInteger(c.min) && c.nunique >= 3 && c.nunique <= 60 && /store|tienda|region|zona|grupo|group|barrio|distrit|neigh|city|ciudad/i.test(c.name))));
    const pref = /region|zona|grupo|group|barrio|distrit|neigh|store|tienda|city|ciudad|job|tipo|type|categor|segment|pais|country/i;
    const ment = (enun && enun.mentioned) || [];
    const vh = (enun && enun.valueHits) || {};
    const score = (c) => (vh[c.name] ? -4 : 0) + (ment.includes(c.name) && c.nunique >= 3 ? 0 : 2) + (pref.test(c.name) ? 0 : 1);
    groupCands.sort((a, b) => (score(a) - score(b)) || Math.abs(a.nunique - 8) - Math.abs(b.nunique - 8));
    const leakName = (n) => !!(enun && enun.targetInferido) && /cancel|baja|churn|exit|salida|motivo|reason|end_?date|fecha_?fin/i.test(n);
    const groupCol = (groupCands.find((c) => !leakName(c.name) && !((enun && enun.leak) || []).includes(c.name)) || {}).name || null;
    const models = tc ? modelsFor(task, enun) : [];
    let positive = null;
    if (tc && task === "clasificacion") positive = (enun && enun.positiveGuess && target === enun.target) ? enun.positiveGuess : defaultPositive(tc);
    const exclude = target ? leakage(prof, target, task, positive, enun && enun.leak) : [];
    // si el objetivo es un estado (p. ej. Baja), lo que describe la salida se conoce después: fuera del modelo
    if (target && enun && enun.targetInferido)
      cols.filter((c) => c.name !== target && /cancel|baja|churn|exit|salida|motivo|reason|end_?date|fecha_?fin|total_?revenue|lifetime|ltv|ingresos_?totales|tenure|permanencia|antiguedad_?meses|meses_?como/i.test(c.name) && !exclude.includes(c.name)).forEach((c) => exclude.push(c.name));
    const focus = ment.filter((n) => n !== target && n !== dateCol && n !== groupCol).filter((n) => { const c = cols.find((x) => x.name === n); return c && c.numeric && (c.kind === "num" || c.kind === "bin"); }).slice(0, 4);
    const focusCats = ment.filter((n) => n !== target && n !== groupCol).filter((n) => { const c = cols.find((x) => x.name === n); return c && !c.numeric && isCatLike(c); });
    const gmen = ((enun && enun.groupsMent) || []).filter((n) => n !== target);
    const hipCols = ((enun && enun.hipotesis && enun.hipotesis.valores) || []).map((v) => v.col);
    const groupColF = gmen.length >= 2 || (gmen.length === 1 && hipCols.includes(gmen[0])) ? gmen[0] : groupCol;
    const group2 = gmen.find((n) => n !== groupColF) || ((enun && enun.group2) || []).find((n) => n !== groupColF && n !== target) || (groupColF !== groupCol ? groupCol : null);
    return { target: target || null, task: target ? task : "none", models, dateCol, groupCol: groupColF, group2, positive, exclude, focus, focusCats,
      aggregate: !!(enun && enun.aggregate && dateCol), clustering: !!(enun && enun.clustering), k: 4, dateFrom: "",
      derived: (enun && enun.derived) || [], quality: true, api: !!(enun && enun.api),
      nViz: enun ? enun.nViz : 6, nDash: enun ? enun.nDash : 4 };
  }

  function defaultPositive(tc) {
    const vals = tc.top.slice();
    return vals.find((v) => /^(yes|si|sí|true|1|1\.0|s|y)$/i.test(v)) || vals[vals.length - 1];
  }

  // columnas cuyos nulos dependen del objetivo (p. ej. la valoración solo existe si no se canceló)
  function nullLeak(prof, target, positive) {
    const rows = prof._rows, header = prof._header;
    const jt = header.indexOf(target);
    if (!rows || jt < 0) return [];
    const out = [];
    prof.columns.forEach((c, j) => {
      if (j === jt || c.nulls < 0.05 * prof.nrows) return;
      let n1 = 0, z1 = 0, n0 = 0, z0 = 0;
      for (const r of rows) {
        const isPos = String((r[jt] || "").trim()) === String(positive);
        const isNull = NULLS.has(String(r[j] || "").trim().toLowerCase());
        if (isPos) { n1++; if (isNull) z1++; } else { n0++; if (isNull) z0++; }
      }
      const p1 = z1 / Math.max(n1, 1), p0 = z0 / Math.max(n0, 1);
      if ((p1 > 0.95 && p0 < 0.7) || (p0 > 0.95 && p1 < 0.7)) out.push(c.name);
    });
    return out;
  }

  function leakage(prof, target, task, positive, enunLeak) {
    const out = [];
    const base = norm(target).replace(/^is_|^es_|^tiene_/, "").split(/[_ ]/);
    if (task === "clasificacion") {
      for (const c of prof.columns) {
        if (c.name === target || !c.numeric || c.kind === "id" || c.kind === "bin") continue;
        const n = norm(c.name);
        if (/^(previous|prev|past|hist|num_prev|n_prev|anterior)/.test(n)) continue;
        if (base.some((b) => b.length > 3 && n.includes(b))) out.push(c.name);
      }
    }
    const cr = correlations(prof, target, positive);
    for (const [k, v] of Object.entries(cr)) if (Math.abs(v) > 0.9) out.push(k);
    if (task === "clasificacion") out.push(...nullLeak(prof, target, positive));
    if (enunLeak) out.push(...enunLeak.filter((c) => c !== target));
    return [...new Set(out)];
  }

  // correlación de cada columna numérica con el objetivo (muestra de hasta 20.000 filas)
  function correlations(prof, target, positive) {
    const rows = prof._rows, header = prof._header;
    if (!rows || !target) return {};
    const jt = header.indexOf(target);
    if (jt < 0) return {};
    const tInfo = prof.columns[jt];
    const toNum = (v) => Number(String(v).replace(",", "."));
    const binary = !tInfo.numeric || tInfo.kind === "bin" || positive != null;
    const step = Math.max(1, Math.floor(rows.length / 20000));
    const yv = [], idx = [];
    for (let i = 0; i < rows.length; i += step) {
      const v = (rows[i][jt] || "").trim();
      if (NULLS.has(v.toLowerCase())) continue;
      const y = binary && positive != null ? (v === String(positive) ? 1 : 0) : toNum(v);
      if (isNaN(y)) continue;
      yv.push(y); idx.push(i);
    }
    const res = {};
    prof.columns.forEach((c, j) => {
      if (j === jt || !c.numeric || c.kind === "id") return;
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      idx.forEach((i, k) => {
        const v = (rows[i][j] || "").trim();
        const x = toNum(v);
        if (v === "" || isNaN(x)) return;
        const y = yv[k];
        n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
      });
      if (n < 10) return;
      const cov = sxy / n - (sx / n) * (sy / n);
      const vx = sxx / n - (sx / n) ** 2, vy = syy / n - (sy / n) ** 2;
      if (vx > 0 && vy > 0) res[c.name] = cov / Math.sqrt(vx * vy);
    });
    return res;
  }

  // ---------- Generación de código ----------
  const py = (s) => JSON.stringify(s);
  function wrapList(name, arr) {
    if (!arr.length) return name + " = []";
    const items = arr.map(py);
    const lines = [];
    let line = "";
    for (const it of items) {
      if (line && (line + it).length > 85) { lines.push(line); line = ""; }
      line += it + ", ";
    }
    lines.push(line);
    if (lines.length === 1) return name + " = [" + lines[0].replace(/, $/, "") + "]";
    return name + " = [\n" + lines.map((l) => "    " + l.trim()).join("\n").replace(/,$/, "") + "\n]";
  }

  const MODEL_INFO = {
    lineal: { var: "lineal", nombre: "Regresión lineal", reg: "LinearRegression()", imp: "from sklearn.linear_model import LinearRegression", scaled: true, coef: true },
    elasticnet: { var: "elastic", nombre: "ElasticNet", reg: "ElasticNet(alpha=0.1, l1_ratio=0.5, random_state=123)", imp: "from sklearn.linear_model import ElasticNet", scaled: true, coef: true },
    logistica: { var: "logistica", nombre: "Regresión logística", clf: "LogisticRegression(max_iter=2000)", imp: "from sklearn.linear_model import LogisticRegression", scaled: true, coef: true },
    svc: { var: "svc", nombre: "SVM lineal", clf: "LinearSVC(max_iter=5000, random_state=123)", imp: "from sklearn.svm import LinearSVC", scaled: true, coef: true },
    rf: { var: "rf", nombre: "Random Forest", reg: "RandomForestRegressor(n_estimators=N_TREES, random_state=123, n_jobs=-1)", clf: "RandomForestClassifier(n_estimators=N_TREES, random_state=123, n_jobs=-1)",
      impReg: "from sklearn.ensemble import RandomForestRegressor", impClf: "from sklearn.ensemble import RandomForestClassifier", scaled: false, tree: true },
    arbol: { var: "arbol", nombre: "Árbol de decisión", reg: "DecisionTreeRegressor(max_depth=6, random_state=123)", clf: "DecisionTreeClassifier(max_depth=6, random_state=123)",
      impReg: "from sklearn.tree import DecisionTreeRegressor", impClf: "from sklearn.tree import DecisionTreeClassifier", scaled: false, tree: true },
  };

  function generate(prof, o) {
    const cols = prof.columns;
    const col = (n) => cols.find((c) => c.name === n);
    let target = o.target && col(o.target) ? o.target : null;
    const tcolInfo = target ? col(target) : null;
    let task = target ? (o.task === "none" ? "none" : o.task) : "none";
    if (target && task === "regresion" && !tcolInfo.numeric) task = "clasificacion";
    if (task === "none") target = null;
    const isClf = task === "clasificacion";
    const positive = isClf ? (o.positive != null && o.positive !== "" ? String(o.positive) : defaultPositive(tcolInfo)) : null;
    const isZeroOne = tcolInfo && tcolInfo.numeric && tcolInfo.nunique === 2 && tcolInfo.top.every((v) => Number(v) === 0 || Number(v) === 1) && Number(positive) === 1;
    const needsBin = isClf && !isZeroOne;
    const tnum = !target ? null : (needsBin ? target + "_num" : target);
    const date = o.dateCol && col(o.dateCol) ? o.dateCol : null;
    const group = o.groupCol && col(o.groupCol) && o.groupCol !== target ? o.groupCol : null;
    const groupInfo = group ? col(group) : null;
    const groupIsNum = groupInfo && groupInfo.numeric;
    let models = target ? (o.models || []).filter((m) => MODEL_INFO[m]) : [];
    models = models.filter((m) => isClf ? !!MODEL_INFO[m].clf : !!MODEL_INFO[m].reg);
    const linModels = models.filter((m) => MODEL_INFO[m].coef);
    const treeModels = models.filter((m) => MODEL_INFO[m].tree);
    const exclude = new Set(o.exclude || []);
    const fileExt = ((prof.fileName.match(/\.([A-Za-z0-9]+)$/) || [])[1] || "csv");
    const fileStem = prof.fileName.replace(/\.(csv|txt|tsv|xlsx|xls)$/i, "").replace(/[^A-Za-z0-9_-].*$/, "").slice(0, 30) || "datos";
    const jupyter = o.env !== "colab";
    const nTrees = prof.nrows > 150000 ? 100 : 200;

    // variables derivadas que propone el enunciado
    const derivedCode = [];
    const derivedNames = [];
    const has = (n) => !!col(n);
    for (const d of o.derived || []) {
      if (has(d)) continue;
      if (d === "total_nights") {
        const st = cols.filter((c) => /stays?_|nights|noches/i.test(c.name) && c.numeric).map((c) => c.name);
        if (st.length) { derivedCode.push(`df["total_nights"] = ${st.map((x) => `df[${py(x)}]`).join(" + ")}`); derivedNames.push(d); }
      } else if (d === "total_guests") {
        const gu = cols.filter((c) => /^(adults|children|babies|adultos|ninos|bebes)$/i.test(c.name)).map((c) => c.name);
        if (gu.length) { derivedCode.push(`df["total_guests"] = ${gu.map((x) => `df[${py(x)}].fillna(0)`).join(" + ")}`); derivedNames.push(d); }
      } else if (d === "room_upgraded") {
        const r1 = cols.find((c) => /reserved/i.test(c.name)), r2 = cols.find((c) => /assigned/i.test(c.name));
        if (r1 && r2) { derivedCode.push(`df["room_upgraded"] = (df[${py(r1.name)}] != df[${py(r2.name)}]).astype(int)`); derivedNames.push(d); }
      } else {
        const m = d.match(/^([a-z]+)_(month|weekday|mes|dia_semana)$/);
        const dc = m && cols.find((c) => c.kind === "date" && norm(c.name).startsWith(m[1]));
        if (dc) {
          const fn = /month|mes/.test(m[2]) ? "month" : "weekday";
          derivedCode.push(`df[${py(d)}] = pd.to_datetime(df[${py(dc.name)}]${dc.isoDate ? "" : ", dayfirst=True"}, errors="coerce").dt.${fn}`);
          derivedNames.push(d);
        }
      }
    }
    const dateInfo = date ? col(date) : null;
    const hasTime = !!dateInfo && dateInfo.top.some((v) => /\d{1,2}:\d{2}/.test(String(v)));
    if (date) {
      cols.filter((c) => c.kind === "date" && c.name !== date && !exclude.has(c.name) && !/cancel|baja|end|fin|churn|salida|exit/i.test(c.name)).slice(0, 2).forEach((c, i) => {
        const nm = i === 0 && o.ageName ? o.ageName : `antiguedad_${c.name}_dias`;
        if (has(nm)) return;
        derivedCode.push(`df[${py(nm)}] = (df[${py(date)}] - pd.to_datetime(df[${py(c.name)}], errors="coerce")).dt.days  # días desde ${c.name}`);
        derivedNames.push(nm);
      });
    }
    if (hasTime) {
      derivedCode.push(`df["hora"] = df[${py(date)}].dt.hour`, `df["dia_semana"] = df[${py(date)}].dt.dayofweek  # 0 = lunes`);
      derivedNames.push("hora", "dia_semana");
    }
    for (const f of o.formulas || []) {
      if (has(f.name) || derivedNames.includes(f.name)) continue;
      const nombres = cols.map((c) => c.name).sort((a, b) => b.length - a.length);
      const ex = f.expr.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (tk) => nombres.includes(tk) ? `df[${py(tk)}]` : tk);
      derivedCode.push(`df[${py(f.name)}] = (${ex}).replace([np.inf, -np.inf], np.nan)`);
      derivedNames.push(f.name);
    }
    const nums = cols.filter((c) => c.numeric && (c.kind === "num" || c.kind === "bin") && c.name !== target && c.name !== group && c.name !== date).map((c) => c.name).concat(derivedNames);
    const focusCats = (o.focusCats || []).filter((n) => col(n));
    const cats = cols.filter((c) => isCatLike(c) && !c.numeric && c.name !== target && c.name !== date).map((c) => c.name)
      .sort((a, b) => (focusCats.includes(a) ? 0 : 1) - (focusCats.includes(b) ? 0 : 1));
    const catsNoGroup = cats.filter((c) => c !== group);
    const smallCats = catsNoGroup.filter((c) => col(c).nunique <= 12);
    const cat2 = smallCats[0] || catsNoGroup[0] || null;
    const cat3 = smallCats[1] || null;
    const catNull = cats.filter((c) => col(c).nulls > 0).concat(group && !groupIsNum && col(group).nulls > 0 && !cats.includes(group) ? [group] : []);
    const hasNums = nums.length > 0;
    const focus = (o.focus || []).filter((n) => nums.includes(n));
    const hasCorr = hasNums && !!target;

    const blocks = [];
    let g = 0;
    const H = (title) => `### ${title} ###`;
    const figTitle = (n, t) => `### Gráfico ${n}: ${t} ###`;
    const usedCats = new Set();

    // ===== P1 =====
    const p1 = [];
    const imports = ["import glob", "import os", "import unicodedata", "import warnings", "", "import numpy as np", "import pandas as pd",
      "import plotly.graph_objects as go", "from plotly.subplots import make_subplots"];
    const sk = new Set();
    if (o.clustering && nums.length >= 2) { sk.add("from sklearn.cluster import KMeans"); sk.add("from sklearn.decomposition import PCA"); sk.add("from sklearn.metrics import silhouette_score"); sk.add("from sklearn.preprocessing import StandardScaler"); }
    if (models.length) {
      sk.add("from sklearn.model_selection import train_test_split");
      sk.add("from sklearn.preprocessing import StandardScaler");
      if (isClf) sk.add("from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score");
      else sk.add("from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score");
      for (const m of models) {
        const mi = MODEL_INFO[m];
        sk.add(mi.imp || (isClf ? mi.impClf : mi.impReg));
      }
      if (treeModels.length) sk.add("from sklearn.tree import plot_tree");
    }
    if (treeModels.length) imports.splice(imports.indexOf("import numpy as np"), 0, "import matplotlib.pyplot as plt");
    p1.push(...imports);
    if (sk.size) { p1.push(""); p1.push(...[...sk].sort()); }
    p1.push("", 'warnings.filterwarnings("ignore")');
    p1.push('os.environ["LOKY_MAX_CPU_COUNT"] = str(os.cpu_count())  # evita el aviso de joblib en Windows 11', "");
    p1.push("figuras = []  # los gráficos se guardan para el informe", "decisiones = []  # decisiones de calidad del dato para el informe", "", "");
    const defMostrar = p1.length;
    p1.push("def mostrar(fig, lista=figuras):", '    """Enseña el gráfico y lo guarda. Entrada: figura de plotly y lista donde guardarla. Salida: ninguna."""', "    lista.append(fig)", "    fig.show()", "", "");
    p1.push("def sin_tildes(texto):", '    """Quita tildes para comparar textos. Entrada: texto. Salida: texto sin tildes."""',
      '    return unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode() if isinstance(texto, str) else texto', "", "");
    p1.push("def anotar(texto):", '    """Escribe una decisión de calidad del dato y la guarda. Entrada: texto. Salida: ninguna."""', "    print(texto)", "    decisiones.append(texto)", "");
    p1.push(H("Carga de datos"));
    if (!jupyter) {
      p1.push(`ficheros = glob.glob(${py(fileStem + "*." + fileExt)}) + glob.glob(${py("/content/" + fileStem + "*." + fileExt)})`);
      p1.push("if not ficheros:", "    from google.colab import files", "    ficheros = list(files.upload().keys())", "");
    } else {
      p1.push(`ficheros = glob.glob(${py(fileStem + "*." + fileExt)}) + glob.glob(${py("**/" + fileStem + "*." + fileExt)}, recursive=True)`);
      p1.push("if not ficheros:");
      p1.push(`    raise FileNotFoundError(f"No encuentro ${prof.fileName}. Ponlo en la carpeta del notebook: {os.getcwd()}")`, "");
    }
    const readArgs = (prof.sep !== "," ? `, sep=${py(prof.sep)}` : "") + (prof.decimal === "," ? ', decimal=","' : "");
    if (/\.xlsx?$/i.test(prof.fileName)) p1.push("df = pd.read_excel(ficheros[0])  # primera hoja del Excel");
    else p1.push("try:", `    df = pd.read_csv(ficheros[0]${readArgs})`, "except UnicodeDecodeError:", `    df = pd.read_csv(ficheros[0]${readArgs}, encoding="latin-1")`);
    p1.push('df.columns = [str(c).strip() for c in df.columns]');
    const idCol = cols.find((c) => c.kind === "id" && /id|codigo|code/i.test(c.name));
    if (idCol) p1.push("", `duplicados = df.duplicated(subset=[${py(idCol.name)}]).sum()`, "if duplicados:", `    anotar(f"${idCol.name}: {duplicados} registros duplicados -> se dejan una sola vez")`, `    df = df.drop_duplicates(subset=[${py(idCol.name)}])`);
    else p1.push("", "duplicados = df.duplicated().sum()", "if duplicados:", '    anotar(f"{duplicados} filas repetidas -> se eliminan")', "    df = df.drop_duplicates()");
    p1.push("", "# textos con mayúsculas o espacios distintos (p. ej. \"Madrid\", \"madrid \", \"MADRID\") se unifican", 'for col in df.select_dtypes("object").columns:');
    p1.push("    if not df[col].dropna().map(lambda v: isinstance(v, str)).all():", "        continue");
    p1.push("    limpio = df[col].str.strip()", "    clave = limpio.str.lower().map(sin_tildes)", "    if clave.nunique() < df[col].nunique() and clave.nunique() < 1000:");
    p1.push("        canonico = limpio.groupby(clave).agg(lambda s: s.value_counts().index[0])");
    p1.push('        anotar(f"{col}: {df[col].nunique()} variantes de texto -> {clave.nunique()} valores (se unifican mayúsculas y espacios)")');
    p1.push("        df[col] = clave.map(canonico)", "");
    if (date) {
      const di = col(date);
      p1.push(`df[${py(date)}] = pd.to_datetime(df[${py(date)}]${di && !di.isoDate ? ", dayfirst=True" : ""}, errors="coerce")`);
      if (o.dateFrom) p1.push(`df = df[df[${py(date)}] >= ${py(o.dateFrom)}]`);
      const limite = o.extraction ? `pd.Timestamp(${py(o.extraction)})` : "pd.Timestamp.today()";
      p1.push(`fecha_limite = ${limite}  # ${o.extraction ? "fecha de extracción del enunciado" : "hoy"}`);
      p1.push(`futuras = (df[${py(date)}] > fecha_limite).sum()`, "if futuras:", `    anotar(f"${date}: {futuras} fechas posteriores a {fecha_limite:%d/%m/%Y} (imposibles) -> se eliminan")`, `    df = df[~(df[${py(date)}] > fecha_limite)]`);
      p1.push(`df["anio"] = df[${py(date)}].dt.year`, `df["mes"] = df[${py(date)}].dt.month`);
    }
    if (derivedCode.length) p1.push("", "# variables derivadas que propone el enunciado", ...derivedCode);
    p1.push("");
    p1.push(wrapList("num_cols", nums));
    if (cats.length) p1.push(wrapList("cat_cols", cats));
    if (nums.length) p1.push("df[num_cols] = df[num_cols].apply(pd.to_numeric, errors=\"coerce\")");
    if (o.quality !== false && nums.length) {
      g++;
      p1.push("", figTitle(g, "calidad del dato: valores nulos"));
      p1.push("nulos = (100 * df.isna().mean()).sort_values()");
      p1.push("nulos = nulos[nulos > 0] if (nulos > 0).any() else nulos.tail(10)");
      p1.push("if len(nulos):");
      p1.push('    fig = go.Figure(go.Bar(x=nulos.values, y=nulos.index, orientation="h", marker_color="slategray", text=nulos.round(1).astype(str) + "%", textposition="outside"))');
      p1.push('    fig.update_layout(title="Porcentaje de valores nulos por columna", xaxis_title="% nulos", yaxis_title="Columna", height=max(350, 30 * len(nulos)))');
      p1.push("    fig.show()");
      p1.push("", H("Calidad del dato: decisiones"));
      p1.push("filas_ini = len(df)");
      p1.push("for col in nulos.index:", '    anotar(f"{col}: {nulos[col]:.1f}% nulos")');
      p1.push("", "# valores imposibles: negativos en columnas que deberían ser >= 0");
      p1.push("positivas = [c for c in num_cols if (df[c] >= 0).mean() > 0.99 and (df[c] < 0).any()]");
      p1.push("for col in positivas:");
      p1.push('    if (df[col] < 0).sum():', '        anotar(f"{col}: {(df[col] < 0).sum()} valores negativos -> se eliminan esas filas")');
      p1.push("    df = df[~(df[col] < 0)]");
      const adultCol = cols.find((c) => /^(adults|adultos)$/i.test(c.name));
      if (adultCol) {
        p1.push("", `sin_adultos = (df[${py(adultCol.name)}] == 0).sum()`, `anotar(f"${adultCol.name} = 0: {sin_adultos} registros sin adultos -> se eliminan")`);
        p1.push(`df = df[df[${py(adultCol.name)}] != 0]`);
      }
      p1.push("", "# outliers extremos (más de 3 veces el percentil 99): se recortan al percentil 99");
      p1.push("for col in num_cols:");
      p1.push("    p99 = df[col].quantile(0.99)");
      p1.push("    if df[col].nunique() > 20 and p99 > 0 and df[col].max() > 3 * p99:");
      p1.push('        anotar(f"{col}: {(df[col] > p99).sum()} valores por encima del percentil 99 ({p99:.1f}) -> se recortan")');
      p1.push("        df[col] = df[col].clip(upper=p99)");
      p1.push('anotar(f"Filas: {filas_ini} -> {len(df)}")');
    }
    if (catNull.length) p1.push(`df[${py(catNull)}] = df[${py(catNull)}].fillna("Desconocido")`.replace(/df\[\[/g, "df[["));
    if (groupIsNum) p1.push(`df[${py(group)}] = df[${py(group)}].astype("Int64").astype(str)`);
    else if (group) p1.push(`df[${py(group)}] = df[${py(group)}].astype(str)`);
    if (target) {
      if (needsBin) {
        p1.push(`df = df.dropna(subset=[${py(target)}])`);
        p1.push(`df[${py(tnum)}] = (df[${py(target)}].astype(str).str.strip().str.lower().map(sin_tildes) == ${py(norm(positive.trim()))}).astype(int)  # 1 = ${positive}`);
      } else if (isClf) {
        p1.push(`df = df.dropna(subset=[${py(target)}])`, `df[${py(target)}] = df[${py(target)}].astype(int)`);
      } else {
        p1.push(`df[${py(target)}] = pd.to_numeric(df[${py(target)}], errors="coerce")`, `df = df.dropna(subset=[${py(target)}])`);
      }
      p1.push(`target = ${py(tnum)}`);
    }
    if (group) {
      p1.push(`top_grupos = df[${py(group)}].value_counts().index[:25]  # como mucho 25 grupos en los gráficos`);
    }
    if (hasNums) {
      if (target) {
        p1.push("", "corr_target = df[num_cols].corrwith(df[target]).abs().dropna().sort_values(ascending=False)");
        p1.push("top_vars = corr_target.index[:4].tolist() or num_cols[:4]");
      } else {
        p1.push("", "top_vars = (df[num_cols].std() / df[num_cols].mean().abs()).dropna().sort_values(ascending=False).index[:4].tolist() or num_cols[:4]");
      }
    }
    const yAgg = isClf ? "100 * " : "";
    const yLab = isClf ? py("% " + target + " = " + positive) : (target ? py(target + " (media)") : '"Media"');
    const mainNum = target ? "target" : (hasNums ? "top_vars[0]" : null);
    const tShort = !target ? "la variable principal" : (isClf ? `% ${target} = ${positive}` : target);
    const posNoun = !isClf ? null : (/cancel/i.test(target) ? "cancelación" : /churn|abandon|exited|attrition|baja/i.test(target) ? "abandono"
      : /default|impago|moros/i.test(target) ? "impago" : /fraud/i.test(target) ? "fraude" : /fail|fallid|fallo|falla/i.test(target) ? "fallo"
      : needsBin && /^[a-záéíóúñ]+$/i.test(positive) && !/^(yes|si|sí|true|no|s|y|positive|positivo)$/i.test(positive) ? positive.toLowerCase() : null);
    const plural = (w) => !w ? w : /ón$/.test(w) ? w.replace(/ón$/, "ones") : /[aeiou]$/.test(w) ? w + "s" : w + "es";
    const numAll = cols.filter((c) => c.numeric && c.kind === "num");
    const moneyCol = ((numAll.find((c) => /revenue|ingres|sales|ventas|importe|amount|charges|gasto|spend|facturac/i.test(c.name))
      || numAll.find((c) => /price|precio|^adr$|tarifa|fare|cost/i.test(c.name))) || {}).name || null;
    const moneySum = !!moneyCol && /revenue|ingres|sales|ventas|importe|facturac/i.test(moneyCol);
    const group2 = o.group2 && col(o.group2) && o.group2 !== group && o.group2 !== target ? o.group2 : null;
    const latCol = (cols.find((c) => c.numeric && /^(lat|latitude|latitud)$/i.test(c.name)) || {}).name || null;
    const lonCol = (cols.find((c) => c.numeric && /^(lon|lng|long|longitude|longitud)$/i.test(c.name)) || {}).name || null;
    const entity = (cols.find((c) => (c.kind === "cat" || c.kind === "id") && c.name !== target && /(_id|_code|_codigo)$|^(id|cod|codigo)_/i.test(c.name)
      && c.nunique >= 5 && c.nunique <= Math.max(50, prof.nrows / 5)) || {}).name || null;
    const pen = o.penalty && col(o.penalty.col) ? o.penalty : null;
    const penGroup = pen ? ((pen.group && col(pen.group)) ? pen.group : (group2 || group)) : null;
    const titleAgg = (by) => isClf ? `% ${target} = ${positive} por ${by}` : (target ? `${target} medio por ${by}` : `{${mainNum}} medio por ${by}`);
    const fStr = (s) => (s.includes("{") ? "f" : "") + py(s);

    // G1 distribución
    if (target || hasNums) {
      g++;
      p1.push("", figTitle(g, target ? "distribución de la variable objetivo" : "distribución de la variable principal"));
      if (isClf) {
        p1.push(`conteo = df[${py(target)}].astype(str).value_counts()`);
        p1.push('colores = ["steelblue", "firebrick", "gold", "mediumseagreen", "darkorange", "indigo", "slategray", "hotpink"]');
        p1.push("fig = go.Figure(go.Pie(labels=conteo.index, values=conteo.values, hole=0.45, marker_colors=colores[:len(conteo)], textinfo=\"label+percent\"))");
        p1.push(`fig.update_layout(title=${py("Distribución de " + target)})`);
      } else {
        p1.push(`limite = df[${mainNum}].quantile(0.99)`);
        p1.push("fig = go.Figure()");
        p1.push(`fig.add_trace(go.Histogram(x=df.loc[df[${mainNum}] <= limite, ${mainNum}], marker_color="steelblue", nbinsx=50))`);
        p1.push(`fig.add_vline(x=df[${mainNum}].mean(), line_dash="dash", line_color="firebrick", annotation_text=f"Media: {df[${mainNum}].mean():,.2f}")`);
        p1.push(`fig.add_vline(x=df[${mainNum}].median(), line_dash="dot", line_color="black", annotation_text=f"Mediana: {df[${mainNum}].median():,.2f}", annotation_position="top left")`);
        p1.push(`fig.update_layout(title=f"Distribución de {${mainNum}}", xaxis_title=${mainNum}, yaxis_title="Frecuencia", bargap=0.05)`);
      }
      p1.push("fig.show()");
    }

    // G2 objetivo por grupo
    const gcMain = group || cat2;
    if (gcMain && mainNum) {
      g++; usedCats.add(gcMain);
      p1.push("", figTitle(g, `${tShort} por ${gcMain}`));
      const src = group ? `df[df[${py(group)}].isin(top_grupos)]` : "df";
      p1.push(`por_grupo = (${yAgg}${src}.groupby(${py(gcMain)})[${mainNum}].mean()).sort_values()`);
      p1.push("fig = go.Figure(go.Bar(x=por_grupo.values, y=por_grupo.index.astype(str), orientation=\"h\",");
      p1.push("                       marker_color=[\"firebrick\" if v > por_grupo.median() else \"lightsalmon\" for v in por_grupo.values],");
      p1.push("                       text=por_grupo.round(2), textposition=\"outside\"))");
      p1.push(`fig.update_layout(title=${fStr(titleAgg(gcMain))}, xaxis_title=${target ? yLab : mainNum}, yaxis_title=${py(gcMain)}, height=max(450, 25 * len(por_grupo)))`);
      p1.push("fig.show()");
    }

    // G3 dos categorías
    const a3 = group ? cat2 : cat3;
    const b3 = group ? cat3 : null;
    if (a3 && mainNum) {
      g++; usedCats.add(a3); if (b3) usedCats.add(b3);
      p1.push("", figTitle(g, `${tShort} por ${a3}${b3 ? " y " + b3 : ""}`));
      if (b3) {
        p1.push(`tabla = ${yAgg}df.pivot_table(index=${py(a3)}, columns=${py(b3)}, values=${mainNum}, aggfunc="mean")`);
        p1.push('fig = go.Figure(go.Heatmap(z=tabla.values, x=tabla.columns.astype(str), y=tabla.index.astype(str), colorscale="Reds", text=tabla.round(1).values, texttemplate="%{text}"))');
        p1.push(`fig.update_layout(title=${fStr(titleAgg(a3 + " y " + b3))}, xaxis_title=${py(b3)}, yaxis_title=${py(a3)})`);
      } else {
        p1.push(`por_cat = ${yAgg}df.groupby(${py(a3)})[${mainNum}].mean().sort_values()`);
        p1.push('fig = go.Figure(go.Bar(x=por_cat.index.astype(str), y=por_cat.values, marker_color="steelblue", text=por_cat.round(2), textposition="outside"))');
        p1.push(`fig.update_layout(title=${fStr(titleAgg(a3))}, xaxis_title=${py(a3)}, yaxis_title=${target ? yLab : '"Media"'})`);
      }
      p1.push("fig.show()");
    }

    // G4 relación con la variable numérica más relacionada
    if (hasNums && (target || nums.length >= 2)) {
      g++;
      if (isClf) {
        p1.push("", figTitle(g, "variables numéricas más relacionadas según la clase"));
        p1.push("vars_box = top_vars[:2]");
        p1.push("fig = make_subplots(rows=1, cols=len(vars_box), subplot_titles=vars_box)");
        p1.push('colores_clase = {0: "steelblue", 1: "firebrick"}');
        p1.push("for i, var in enumerate(vars_box):", "    for key in colores_clase.keys():");
        p1.push(`        fig.add_trace(go.Box(y=df[df[target] == key][var], name=f"${target}={key}", marker_color=colores_clase[key],`);
        p1.push("                             boxpoints=False, showlegend=(i == 0)), row=1, col=i + 1)");
        p1.push(`fig.update_layout(title=${py("Variables más relacionadas con " + target + " según la clase")}, height=500)`);
      } else {
        p1.push("", figTitle(g, "relación con la variable más correlacionada"));
        p1.push(target ? "x_var = top_vars[0]" : "x_var = top_vars[1] if len(top_vars) > 1 else num_cols[1]");
        p1.push(`y_var = ${target ? "target" : "top_vars[0]"}`);
        p1.push(`datos_xy = df[[x_var, y_var]].dropna()`);
        p1.push("muestra = datos_xy.sample(min(len(datos_xy), 3000), random_state=123)");
        p1.push("pendiente, origen = np.polyfit(datos_xy[x_var], datos_xy[y_var], 1)");
        p1.push("x_lin = np.array([datos_xy[x_var].min(), datos_xy[x_var].max()])");
        p1.push("fig = go.Figure()");
        p1.push('fig.add_trace(go.Scatter(x=muestra[x_var], y=muestra[y_var], mode="markers", marker=dict(color="steelblue", opacity=0.5), name="Registros"))');
        p1.push('fig.add_trace(go.Scatter(x=x_lin, y=pendiente * x_lin + origen, mode="lines", line=dict(color="firebrick", dash="dash"), name="Tendencia"))');
        p1.push('fig.update_layout(title=f"{y_var} vs {x_var} (correlación = {datos_xy[x_var].corr(datos_xy[y_var]):.2f})", xaxis_title=x_var, yaxis_title=y_var)');
      }
      p1.push("fig.show()");
    }

    // G5 correlaciones
    if (nums.length + (target ? 1 : 0) >= 2) {
      g++;
      p1.push("", figTitle(g, "matriz de correlaciones"));
      if (target) p1.push("corr_vars = [target] + corr_target.index[:11].tolist()");
      else p1.push("corr_vars = num_cols[:12]");
      p1.push("corr = df[corr_vars].corr().round(2)");
      p1.push("fig = go.Figure(go.Heatmap(z=corr.values, x=corr.columns, y=corr.index, colorscale=\"RdBu\", zmid=0,");
      p1.push("                           text=corr.values, texttemplate=\"%{text}\", textfont={\"size\": 10}))");
      p1.push('fig.update_layout(title="Matriz de correlaciones", width=850, height=750)');
      p1.push("fig.show()");
    }

    // G6 evolución / distribución por clase / tramos
    if (date && mainNum) {
      g++;
      p1.push("", figTitle(g, "evolución temporal"));
      p1.push(`evolucion = df.groupby(df[${py(date)}].dt.to_period("M").dt.to_timestamp()).agg(media=(${mainNum}, "mean"), registros=(${mainNum}, "size")).reset_index()`);
      p1.push('fig = make_subplots(specs=[[{"secondary_y": True}]])');
      p1.push(`fig.add_trace(go.Scatter(x=evolucion[${py(date)}], y=${yAgg}evolucion["media"], mode="lines", name=${target ? yLab : '"Media"'}, line=dict(color="firebrick", width=3)), secondary_y=False)`);
      p1.push(`fig.add_trace(go.Bar(x=evolucion[${py(date)}], y=evolucion["registros"], name="Registros", marker_color="steelblue", opacity=0.4), secondary_y=True)`);
      p1.push(`fig.update_layout(title="Evolución mensual", xaxis_title=${py(date)}, height=500)`);
      p1.push(`fig.update_yaxes(title_text=${target ? yLab : '"Media"'}, secondary_y=False)`);
      p1.push('fig.update_yaxes(title_text="Nº de registros", secondary_y=True)');
      p1.push("fig.show()");
    } else if (isClf && hasNums) {
      g++;
      p1.push("", figTitle(g, "distribución de la segunda variable más relacionada"));
      p1.push("var = top_vars[1] if len(top_vars) > 1 else top_vars[0]");
      p1.push("fig = go.Figure()");
      p1.push('for key, color in zip([0, 1], ["steelblue", "firebrick"]):');
      p1.push(`    fig.add_trace(go.Histogram(x=df[df[target] == key][var], name=f"${target}={key}", marker_color=color, opacity=0.6, histnorm="percent"))`);
      p1.push('fig.update_layout(title=f"Distribución de {var} según la clase", xaxis_title=var, yaxis_title="% de registros", barmode="overlay")');
      p1.push("fig.show()");
    } else if (hasNums && target) {
      g++;
      p1.push("", figTitle(g, "objetivo por tramos de la variable más relacionada"));
      p1.push('tramos = pd.qcut(df[top_vars[0]].rank(method="first"), q=5, labels=["Q1 (bajo)", "Q2", "Q3", "Q4", "Q5 (alto)"])');
      p1.push("por_tramo = df.groupby(tramos, observed=True)[target].mean()");
      p1.push('fig = go.Figure(go.Scatter(x=por_tramo.index.astype(str), y=por_tramo.values, mode="lines+markers+text", marker=dict(color="steelblue", size=10),',
        '                           text=por_tramo.round(2), textposition="top center"))');
      p1.push(`fig.update_layout(title=f"${target} medio por quintiles de {top_vars[0]}", xaxis_title=top_vars[0], yaxis_title=${py(target)})`);
      p1.push("fig.show()");
    }

    // G7 composición
    const pieCat = smallCats.find((c) => !usedCats.has(c)) || cat2 || group;
    if (pieCat) {
      g++; usedCats.add(pieCat);
      p1.push("", figTitle(g, `composición por ${pieCat}`));
      p1.push(`reparto = df[${py(pieCat)}].astype(str).value_counts().head(12)`);
      p1.push("fig = go.Figure(go.Pie(labels=reparto.index, values=reparto.values, hole=0.4))");
      p1.push(`fig.update_layout(title=${py("Reparto de registros por " + pieCat)})`);
      p1.push("fig.show()");
    }

    // G8 mapa de calor grupo x año (o x categoría) y crecimiento
    let hasCrecimiento = false;
    if (group && mainNum && (date || (cat2 && cat2 !== group))) {
      g++;
      const colsBy = date ? "anio" : cat2;
      p1.push("", figTitle(g, `${group} por ${date ? "año" : cat2}`));
      p1.push(`tabla = ${yAgg}df[df[${py(group)}].isin(top_grupos)].pivot_table(index=${py(group)}, columns=${py(colsBy)}, values=${mainNum}, aggfunc="mean")`);
      p1.push("tabla = tabla.loc[tabla.mean(axis=1).sort_values().index]");
      p1.push("fig = go.Figure(go.Heatmap(z=tabla.values, x=tabla.columns.astype(str), y=tabla.index.astype(str), colorscale=\"Reds\",");
      p1.push("                           text=tabla.values.round(2), texttemplate=\"%{text}\"))");
      p1.push(`fig.update_layout(title=${fStr(titleAgg(group + " y " + (date ? "año" : cat2)))}, xaxis_title=${py(date ? "Año" : cat2)}, yaxis_title=${py(group)}, height=max(500, 25 * len(tabla)))`);
      p1.push("fig.show()");
      if (date && !isClf) {
        g++; hasCrecimiento = true;
        p1.push("", figTitle(g, `crecimiento por ${group} entre el primer y el último año`));
        p1.push("completos = tabla.dropna()");
        p1.push("primero, ultimo = completos.columns.min(), completos.columns.max()");
        p1.push("crecimiento = (100 * (completos[ultimo] / completos[primero] - 1)).sort_values()");
        p1.push("fig = go.Figure(go.Bar(x=crecimiento.values, y=crecimiento.index.astype(str), orientation=\"h\",");
        p1.push("                       marker_color=[\"firebrick\" if v > crecimiento.median() else \"lightsalmon\" for v in crecimiento.values],");
        p1.push("                       text=crecimiento.round(1).astype(str) + \"%\", textposition=\"outside\"))");
        p1.push(`fig.update_layout(title=f"Crecimiento entre {primero} y {ultimo} por ${group}", xaxis_title="Crecimiento (%)", yaxis_title=${py(group)}, height=max(450, 25 * len(crecimiento)))`);
        p1.push("fig.show()");
      }
    }

    // Otras variables de interés (las que nombra el enunciado, además del objetivo)
    if (focus.length) {
      const nPer = group || cat2 ? 2 : 2;
      const gIni = g + 1;
      g += nPer * focus.length;
      const gc = group || cat2;
      p1.push("", `### Gráficos ${gIni}-${g}: otras variables de interés ###`);
      p1.push(wrapList("vars_interes", focus));
      p1.push("for var in vars_interes:");
      if (gc) {
        const src = group ? `df[df[${py(group)}].isin(top_grupos)]` : "df";
        p1.push(`    datos_var = ${src}`, `    orden = datos_var.groupby(${py(gc)})[var].median().sort_values().index`);
        p1.push("    fig = go.Figure()", "    for nombre in orden:");
        p1.push(`        fig.add_trace(go.Box(x=datos_var.loc[datos_var[${py(gc)}] == nombre, var], name=str(nombre), orientation="h", boxpoints=False, marker_color="steelblue", showlegend=False))`);
        p1.push(`    fig.update_layout(title=f"Distribución de {var} por ${gc}", xaxis_title=var, yaxis_title=${py(gc)}, height=max(450, 30 * len(orden)))`);
      } else {
        p1.push('    fig = go.Figure(go.Histogram(x=df[var], marker_color="steelblue", nbinsx=40))');
        p1.push('    fig.update_layout(title=f"Distribución de {var}", xaxis_title=var, yaxis_title="Frecuencia")');
      }
      p1.push("    fig.show()", "");
      if (isClf) {
        p1.push("    fig = go.Figure()", '    for clase, color in zip([0, 1], ["steelblue", "firebrick"]):');
        p1.push(`        fig.add_trace(go.Violin(y=df.loc[df[target] == clase, var], name=f"${target}={clase}", line_color=color, box_visible=True, meanline_visible=True, points=False))`);
        p1.push(`    fig.update_layout(title=f"{var} según ${target}", yaxis_title=var)`);
      } else if (target) {
        p1.push("    muestra = df[[var, target]].dropna().sample(min(3000, len(df)), random_state=123)");
        p1.push('    fig = go.Figure(go.Scatter(x=muestra[var], y=muestra[target], mode="markers", marker=dict(color="steelblue", size=5, opacity=0.4)))');
        p1.push(`    fig.update_layout(title=f"Relación entre {var} y ${target} (muestra)", xaxis_title=var, yaxis_title=${py(target)})`);
      } else {
        p1.push('    corr_var = df[num_cols].corrwith(df[var]).drop(var, errors="ignore").dropna()');
        p1.push("    corr_var = corr_var.reindex(corr_var.abs().sort_values(ascending=False).index).head(8).sort_values()");
        p1.push('    fig = go.Figure(go.Bar(x=corr_var.values, y=corr_var.index, orientation="h",');
        p1.push('                           marker_color=["firebrick" if c > 0 else "steelblue" for c in corr_var.values], text=corr_var.round(2), textposition="outside"))');
        p1.push('    fig.update_layout(title=f"Variables más relacionadas con {var}", xaxis_title="Correlación", yaxis_title="Variable")');
      }
      p1.push("    fig.show()");
    }

    // Clusterización
    const doCluster = o.clustering && nums.length + (target && !isClf ? 1 : 0) >= 2;
    if (doCluster) {
      p1.push("", H("Clusterización"));
      p1.push(target && !isClf ? "cluster_cols = [target] + top_vars" : "cluster_cols = top_vars if len(top_vars) >= 2 else num_cols[:4]");
      p1.push("datos_cl = df[cluster_cols].dropna()");
      p1.push("X_cl = StandardScaler().fit_transform(datos_cl)");
      p1.push("rng = np.random.default_rng(123)");
      p1.push("idx = rng.choice(len(X_cl), size=min(len(X_cl), 5000), replace=False)");
      p1.push("X_sample = X_cl[idx]", "");
      p1.push("K = range(2, 9)", "distortions = []", "silhouettes = []", "for k in K:");
      p1.push("    model = KMeans(n_clusters=k, random_state=123, n_init=10)");
      p1.push("    labels = model.fit_predict(X_sample)");
      p1.push("    distortions.append(model.inertia_)");
      p1.push("    silhouettes.append(silhouette_score(X_sample, labels))");
      g++;
      p1.push("", figTitle(g, "elección del número de clusters"));
      p1.push('fig = make_subplots(rows=1, cols=2, subplot_titles=("Método del codo", "Silhouette score"))');
      p1.push('fig.add_trace(go.Scatter(x=list(K), y=distortions, mode="lines+markers", marker_color="steelblue", showlegend=False), row=1, col=1)');
      p1.push('fig.add_trace(go.Scatter(x=list(K), y=silhouettes, mode="lines+markers", marker_color="firebrick", showlegend=False), row=1, col=2)');
      p1.push('fig.update_xaxes(title_text="k")', 'fig.update_layout(title="Elección del número de clusters", height=450)', "fig.show()");
      p1.push("", `k = ${o.k || 4}`);
      p1.push("kmeans = KMeans(n_clusters=k, random_state=123, n_init=10)");
      p1.push('df.loc[datos_cl.index, "cluster"] = kmeans.fit_predict(X_cl)');
      p1.push('perfil = df.groupby("cluster")[cluster_cols].mean()');
      p1.push('perfil["n"] = df["cluster"].value_counts()');
      if (isClf) p1.push(`perfil["% ${positive}"] = 100 * df.groupby("cluster")[target].mean()`);
      g++;
      p1.push("", figTitle(g, "clusters en 2 dimensiones (PCA)"));
      p1.push("pca = PCA(n_components=2, random_state=123)");
      p1.push("X_pca = pca.fit_transform(X_sample)");
      p1.push("etiquetas = kmeans.predict(X_sample)");
      p1.push('colores = ["steelblue", "firebrick", "mediumseagreen", "gold", "darkorange", "indigo", "slategray", "hotpink"]');
      p1.push("fig = go.Figure()", "for c in range(k):");
      p1.push('    fig.add_trace(go.Scatter(x=X_pca[etiquetas == c, 0], y=X_pca[etiquetas == c, 1], mode="markers", name=f"Cluster {c}",');
      p1.push("                             marker=dict(color=colores[c % len(colores)], size=5, opacity=0.6)))");
      p1.push('fig.update_layout(title=f"Clusters (PCA, {100 * pca.explained_variance_ratio_.sum():.0f}% de varianza explicada)", xaxis_title="PC1", yaxis_title="PC2")');
      p1.push("fig.show()");
      g++;
      p1.push("", figTitle(g, "perfil de cada cluster"));
      p1.push("perfil_norm = (perfil[cluster_cols] - df[cluster_cols].mean()) / df[cluster_cols].std()");
      p1.push('fig = go.Figure(go.Heatmap(z=perfil_norm.values, x=cluster_cols, y=[f"Cluster {int(c)} (n={int(n)})" for c, n in zip(perfil.index, perfil["n"])],');
      p1.push('                           colorscale="RdBu", zmid=0, text=perfil[cluster_cols].round(2).values, texttemplate="%{text}"))');
      p1.push('fig.update_layout(title="Perfil medio de cada cluster (color = desviación respecto a la media)")');
      p1.push("fig.show()");
    }

    // Mapa de calor hora x día de la semana
    if (hasTime) {
      g++;
      p1.push("", figTitle(g, "demanda por hora y día de la semana"));
      p1.push('dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]');
      p1.push('tabla_hd = df.groupby(["dia_semana", "hora"]).size().unstack(fill_value=0)');
      p1.push('fig = go.Figure(go.Heatmap(z=tabla_hd.values, x=tabla_hd.columns, y=[dias[int(d)] for d in tabla_hd.index], colorscale="YlOrRd"))');
      p1.push('fig.update_layout(title="Demanda por hora y día de la semana (nº de registros)", xaxis_title="Hora", yaxis_title="Día", yaxis_autorange="reversed")', "fig.show()");
    }
    // Mapa
    if (latCol && lonCol) {
      g++;
      const aggs = [`lat=(${py(latCol)}, "mean")`, `lon=(${py(lonCol)}, "mean")`, `registros=(${py(latCol)}, "size")`];
      if (moneyCol) aggs.push(`dinero=(${py(moneyCol)}, "sum")`);
      if (target) aggs.push(`objetivo=(target, "mean")`);
      const tam = moneyCol ? "dinero" : "registros";
      const colr = target ? "objetivo" : "registros";
      const tt = `Mapa de ${entity || "puntos"} (tamaño = ${moneyCol ? moneyCol + " total" : "nº de registros"}, color = ${target ? (isClf ? "% " + target + " = " + positive : target + " medio") : "nº de registros"})`;
      p1.push("", figTitle(g, "mapa" + (entity ? " de " + entity : "")));
      if (entity) p1.push(`por_punto = df.groupby(${py(entity)}).agg(${aggs.join(", ")})`);
      else {
        p1.push(`por_punto = df.groupby([df[${py(latCol)}].round(2), df[${py(lonCol)}].round(2)]).agg(${aggs.join(", ")})`);
        p1.push('por_punto.index = [f"{a:.2f}, {b:.2f}" for a, b in por_punto.index]');
      }
      if (target && isClf) p1.push('por_punto["objetivo"] = 100 * por_punto["objetivo"]');
      p1.push('traza_mapa = go.Scattermap if hasattr(go, "Scattermap") else go.Scattermapbox  # plotly nuevo / antiguo', 'clave_mapa = "map" if hasattr(go, "Scattermap") else "mapbox"');
      p1.push(`fig = go.Figure(traza_mapa(lat=por_punto["lat"], lon=por_punto["lon"], mode="markers", text=por_punto.index.astype(str),`);
      p1.push(`                                  marker=dict(size=por_punto[${py(tam)}], sizemode="area", sizeref=2 * por_punto[${py(tam)}].max() / 30 ** 2, sizemin=4,`);
      p1.push(`                                              color=por_punto[${py(colr)}], colorscale="Reds", showscale=True)))`);
      p1.push(`fig.update_layout(title=${py(tt)}, height=550, margin=dict(l=10, r=10, t=50, b=10),`);
      p1.push('                  **{clave_mapa: dict(style="open-street-map", zoom=4.5, center=dict(lat=por_punto["lat"].mean(), lon=por_punto["lon"].mean()))})', "fig.show()");
    }
    // Ranking de entidades (top 10 e infrautilizadas)
    if (entity) {
      g++;
      const m = moneyCol ? `dinero=(${py(moneyCol)}, "sum"), ` : "";
      p1.push("", figTitle(g, `top 10 de ${entity}`));
      p1.push(`ranking_ent = df.groupby(${py(entity)}).agg(${m}registros=(${py(entity)}, "size"))`);
      const by = moneyCol ? "dinero" : "registros";
      p1.push(`top10 = ranking_ent.sort_values(${py(by)}).tail(10)`);
      p1.push(`fig = go.Figure(go.Bar(x=top10[${py(by)}], y=top10.index.astype(str), orientation="h", marker_color="seagreen", text=top10[${py(by)}].round(0), textposition="auto"))`);
      p1.push(`fig.update_layout(title=${py("Top 10 " + entity + " por " + (moneyCol ? moneyCol + " total" : "nº de registros"))}, xaxis_title=${py(moneyCol ? moneyCol : "Registros")}, yaxis_title=${py(entity)})`, "fig.show()");
      g++;
      p1.push("", figTitle(g, `${entity} infrautilizadas`));
      p1.push('bajos = ranking_ent.sort_values("registros").head(10)');
      p1.push('fig = go.Figure(go.Scatter(x=bajos["registros"], y=bajos.index.astype(str), mode="markers+text", text=bajos["registros"], textposition="middle right",');
      p1.push('                           marker=dict(size=14, color="darkorange")))');
      p1.push(`fig.add_vline(x=ranking_ent["registros"].median(), line_dash="dash", annotation_text="mediana")`);
      p1.push(`fig.update_layout(title=${py("Las 10 " + entity + " con menos registros (infrautilizadas)")}, xaxis_title="Registros", yaxis_title=${py(entity)})`, "fig.show()");
    }
    // Penalización por minuto que plantea el enunciado
    if (pen) {
      g++;
      const pc = py(pen.col);
      p1.push("", figTitle(g, `impacto de la penalización por ${pen.col}`));
      p1.push(`tarifa, umbral = ${pen.rate}, ${pen.threshold}  # € por minuto a partir del minuto ${pen.threshold}`);
      p1.push(`df["penalizacion_eur"] = (df[${pc}] - umbral).clip(lower=0) * tarifa`);
      if (penGroup) {
        p1.push(`impacto = df.groupby(${py(penGroup)}).agg(minutos=(${pc}, "sum"), media_min=(${pc}, "mean"), penalizados=("penalizacion_eur", lambda s: int((s > 0).sum())),`);
        p1.push('                                   ingreso_extra=("penalizacion_eur", "sum")).sort_values("ingreso_extra", ascending=False)');
      } else {
        p1.push(`impacto = pd.DataFrame({"minutos": [df[${pc}].sum()], "media_min": [df[${pc}].mean()], "penalizados": [int((df["penalizacion_eur"] > 0).sum())],`);
        p1.push('                        "ingreso_extra": [df["penalizacion_eur"].sum()]}, index=["Total"])');
      }
      p1.push('total_pen = impacto[["minutos", "penalizados", "ingreso_extra"]].sum()');
      p1.push(`print(f"${pen.col} total: {total_pen['minutos'] / 60:,.0f} horas | registros penalizados: {int(total_pen['penalizados'])} | ingreso extra: {total_pen['ingreso_extra']:,.2f} €")`);
      p1.push(`fig = go.Figure(go.Table(header=dict(values=[${py(penGroup || "")}, "Horas de ${pen.col}", "Media (min)", "Registros penalizados", "Ingreso extra (€)"], fill_color="lightblue", align="left"),`);
      p1.push('                          cells=dict(values=[list(impacto.index) + ["TOTAL"], list((impacto["minutos"] / 60).round(0)) + [round(total_pen["minutos"] / 60)],');
      p1.push('                                             list(impacto["media_min"].round(1)) + [""], list(impacto["penalizados"]) + [int(total_pen["penalizados"])],');
      p1.push('                                             list(impacto["ingreso_extra"].round(2)) + [round(total_pen["ingreso_extra"], 2)]], align="left")))');
      p1.push(`fig.update_layout(title=f"Penalización de {tarifa} €/min a partir del minuto {umbral} de ${pen.col}", height=350)`, "fig.show()");
    }

    // Altas frente a casos del objetivo por mes (p. ej. altas y bajas de socios) y su coste
    const eventDate = isClf && date ? (cols.find((c) => c.kind === "date" && c.name !== date && /cancel|baja|end|fin|churn|salida|exit/i.test(c.name)) || {}).name || null : null;
    const feeCol = isClf ? ((numAll.find((c) => /fee|cuota|mensual|monthly|precio|price|tarifa/i.test(c.name))) || {}).name || null : null;
    if (eventDate) {
      g++;
      const nounPl = posNoun ? plural(posNoun) : "casos";
      p1.push("", figTitle(g, `altas y ${nounPl} por mes`));
      p1.push(`df[${py(eventDate)}] = pd.to_datetime(df[${py(eventDate)}], errors="coerce")`);
      p1.push(`incoherentes = (df[${py(eventDate)}] < df[${py(date)}]).sum()`, "if incoherentes:", `    anotar(f"${eventDate}: {incoherentes} fechas anteriores a ${date} -> se dejan vacías")`, `    df.loc[df[${py(eventDate)}] < df[${py(date)}], ${py(eventDate)}] = pd.NaT`);
      p1.push(`altas_mes = df.groupby(df[${py(date)}].dt.to_period("M").dt.to_timestamp()).size()`);
      p1.push(`eventos_mes = df[df[target] == 1].groupby(df[${py(eventDate)}].dt.to_period("M").dt.to_timestamp()).size()`);
      p1.push("fig = go.Figure()", 'fig.add_trace(go.Scatter(x=altas_mes.index, y=altas_mes.values, mode="lines+markers", name="Altas", line=dict(color="seagreen")))');
      p1.push(`fig.add_trace(go.Scatter(x=eventos_mes.index, y=eventos_mes.values, mode="lines+markers", name=${py(nounPl.charAt(0).toUpperCase() + nounPl.slice(1))}, line=dict(color="firebrick")))`);
      p1.push(`fig.update_layout(title=${py("Altas y " + nounPl + " por mes")}, xaxis_title="Mes", yaxis_title="Nº de registros")`, "fig.show()");
      if (feeCol) {
        g++;
        p1.push("", figTitle(g, `${feeCol} perdido por ${nounPl}`));
        p1.push(`perdido_mes = df[df[target] == 1].groupby(df[${py(eventDate)}].dt.to_period("M").dt.to_timestamp())[${py(feeCol)}].sum().cumsum()`);
        p1.push('fig = go.Figure(go.Scatter(x=perdido_mes.index, y=perdido_mes.values, mode="lines", fill="tozeroy", line=dict(color="firebrick")))');
        p1.push(`fig.update_layout(title=${py("Evolución acumulada de " + feeCol + " perdido por " + nounPl + " (€ al mes)")}, xaxis_title="Mes", yaxis_title="€ al mes")`, "fig.show()");
      }
    }

    // Comparación por una segunda variable y evolución del dinero
    if (group2 && target && moneyCol && moneyCol !== target) {
      g++;
      const tt = `${isClf ? "% " + target + " = " + positive : target + " medio"} y ${moneyCol} medio por ${group2} (tamaño = nº de registros)`;
      p1.push("", figTitle(g, tt.toLowerCase()));
      p1.push(`por_g2 = df.groupby(${py(group2)}).agg(objetivo=(target, "mean"), dinero=(${py(moneyCol)}, "mean"), n=(target, "size"))`);
      if (isClf) p1.push('por_g2["objetivo"] = 100 * por_g2["objetivo"]');
      p1.push('fig = go.Figure(go.Scatter(x=por_g2["objetivo"], y=por_g2["dinero"], mode="markers+text", text=por_g2.index.astype(str), textposition="top center",');
      p1.push('                           marker=dict(size=por_g2["n"], sizemode="area", sizeref=2 * por_g2["n"].max() / 60 ** 2, color=por_g2["objetivo"], colorscale="Reds", line=dict(color="black", width=1))))');
      p1.push(`fig.update_layout(title=${py(tt)}, xaxis_title=${yLab}, yaxis_title=${py(moneyCol + " medio")})`, "fig.show()");
    } else if (group2 && target) {
      g++;
      p1.push("", figTitle(g, titleAgg(group2)));
      p1.push(`por_g2 = (${yAgg}df.groupby(${py(group2)})[target].mean()).sort_values()`);
      p1.push('fig = go.Figure(go.Bar(x=por_g2.values, y=por_g2.index.astype(str), orientation="h", marker_color="indianred", text=por_g2.round(1), textposition="auto"))');
      p1.push(`fig.update_layout(title=${fStr(titleAgg(group2))}, xaxis_title=${yLab}, yaxis_title=${py(group2)})`, "fig.show()");
    }
    if (date && moneyCol && moneyCol !== target && !eventDate) {
      g++;
      const tt = `Evolución mensual de ${moneyCol}${moneySum ? " (total)" : " (media)"}${group2 ? " por " + group2 : ""}`;
      p1.push("", figTitle(g, tt.toLowerCase()));
      p1.push(`mes_periodo = df[${py(date)}].dt.to_period("M").dt.to_timestamp()`);
      if (group2) {
        p1.push(`mensual = df.groupby([mes_periodo, ${py(group2)}])[${py(moneyCol)}].${moneySum ? "sum" : "mean"}().unstack()`);
        p1.push("fig = go.Figure()", "for nombre in mensual.columns:", '    fig.add_trace(go.Scatter(x=mensual.index, y=mensual[nombre], mode="lines", name=str(nombre)))');
      } else {
        p1.push(`mensual = df.groupby(mes_periodo)[${py(moneyCol)}].${moneySum ? "sum" : "mean"}()`);
        p1.push('fig = go.Figure(go.Scatter(x=mensual.index, y=mensual.values, mode="lines+markers", marker_color="steelblue"))');
      }
      p1.push(`fig.update_layout(title=${py(tt)}, xaxis_title="Mes", yaxis_title=${py(moneyCol)})`, "fig.show()");
    }

    // Gráficos extra hasta llegar al mínimo que pide el enunciado
    const nViz = Math.max(o.nViz || 6, 6);
    if (g < nViz) {
      const extraCats = cats.filter((c) => !usedCats.has(c));
      const extraNums = nums.filter((c) => !exclude.has(c) && !focus.includes(c));
      const extraDate = date && mainNum ? ["mes", "anio", "caja_mes", "variacion"] : [];
      const extraCount = cats.slice(0, 6);
      let ci = 0, ni = 0, di = 0, ki = 0, guard = 0;
      while (g < nViz && guard < 30) {
        guard++;
        if (di < extraDate.length && (ci >= extraCats.length || di === 0 && g >= nViz - 2)) {
          const per = extraDate[di++];
          g++;
          if (per === "caja_mes") {
            p1.push("", figTitle(g, "distribución por mes del año"));
            p1.push("fig = go.Figure()", "for m in sorted(df[\"mes\"].dropna().unique()):");
            p1.push(`    fig.add_trace(go.Box(y=${yAgg ? "100 * " : ""}df[df["mes"] == m][${mainNum}], name=str(int(m)), marker_color="steelblue", boxpoints=False, showlegend=False))`);
            p1.push(`fig.update_layout(title=${fStr("Distribución de " + (target ? target : "{" + mainNum + "}") + " por mes del año")}, xaxis_title="Mes", yaxis_title=${target ? yLab : '"Valor"'})`);
            p1.push("fig.show()");
            continue;
          }
          if (per === "variacion") {
            p1.push("", figTitle(g, "variación respecto al año anterior"));
            p1.push(`anual = df.groupby("anio")[${mainNum}].mean()`);
            p1.push("variacion = 100 * anual.pct_change().dropna()");
            p1.push('fig = go.Figure(go.Bar(x=variacion.index.astype(int).astype(str), y=variacion.values,');
            p1.push('                       marker_color=["firebrick" if v > 0 else "steelblue" for v in variacion.values], text=variacion.round(1).astype(str) + "%", textposition="outside"))');
            p1.push(`fig.update_layout(title="Variación anual (%)", xaxis_title="Año", yaxis_title="% respecto al año anterior")`);
            p1.push("fig.show()");
            continue;
          }
          p1.push("", figTitle(g, per === "mes" ? "estacionalidad por mes" : "evolución por año"));
          p1.push(`por_periodo = ${yAgg}df.groupby(${py(per)})[${mainNum}].mean()`);
          if (per === "mes") p1.push('fig = go.Figure(go.Scatter(x=por_periodo.index.astype(int).astype(str), y=por_periodo.values, mode="lines+markers", line=dict(color="mediumseagreen", width=3), fill="tozeroy"))');
          else p1.push('fig = go.Figure(go.Bar(x=por_periodo.index.astype(int).astype(str), y=por_periodo.values, marker_color="steelblue", text=por_periodo.round(2), textposition="outside"))');
          p1.push(`fig.update_layout(title=${fStr(titleAgg(per === "mes" ? "mes del año" : "año"))}, xaxis_title=${py(per === "mes" ? "Mes" : "Año")}, yaxis_title=${target ? yLab : '"Media"'})`);
          p1.push("fig.show()");
          continue;
        }
        if (ci < extraCats.length && mainNum) {
          const c = extraCats[ci++];
          g++;
          p1.push("", figTitle(g, `${tShort} por ${c}`));
          p1.push(`aux = ${yAgg}df.groupby(${py(c)})[${mainNum}].mean().sort_values(ascending=False).head(20)`);
          p1.push('fig = go.Figure(go.Bar(x=aux.index.astype(str), y=aux.values, marker_color="steelblue", text=aux.round(2), textposition="outside"))');
          p1.push(`fig.update_layout(title=${fStr(titleAgg(c))}, xaxis_title=${py(c)}, yaxis_title=${target ? yLab : '"Media"'})`);
          p1.push("fig.show()");
        } else if (ni < extraNums.length) {
          const c = extraNums[ni++];
          g++;
          p1.push("", figTitle(g, `distribución de ${c}`));
          p1.push("fig = go.Figure()");
          if (isClf) {
            p1.push('for key, color in zip([0, 1], ["steelblue", "firebrick"]):');
            p1.push(`    fig.add_trace(go.Box(y=df[df[target] == key][${py(c)}], name=f"${target}={key}", marker_color=color, boxpoints=False))`);
            p1.push(`fig.update_layout(title=${py(c + " según " + target)}, yaxis_title=${py(c)})`);
          } else {
            p1.push(`fig.add_trace(go.Histogram(x=df[${py(c)}], marker_color="mediumseagreen", nbinsx=40))`);
            p1.push(`fig.update_layout(title=${py("Distribución de " + c)}, xaxis_title=${py(c)}, yaxis_title="Frecuencia")`);
          }
          p1.push("fig.show()");
        } else if (di < extraDate.length) {
          di++; guard--; continue;
        } else if (ki < extraCount.length) {
          const c = extraCount[ki++];
          g++;
          p1.push("", figTitle(g, `número de registros por ${c}`));
          p1.push(`conteo = df[${py(c)}].astype(str).value_counts().head(20)`);
          p1.push('fig = go.Figure(go.Bar(x=conteo.index, y=conteo.values, marker_color="slategray", text=conteo.values, textposition="outside"))');
          p1.push(`fig.update_layout(title=${py("Número de registros por " + c)}, xaxis_title=${py(c)}, yaxis_title="Registros")`);
          p1.push("fig.show()");
        } else break;
      }
    }
    p1.forEach((l, i) => { if (i > defMostrar + 6) p1[i] = l.replace(/fig\.show\(\)/g, "mostrar(fig)"); });
    blocks.push({ id: "p1", title: "Pregunta 1 — Análisis exploratorio" + (doCluster ? " con clusterización" : ""), code: p1.join("\n"), nFigs: g });

    // ===== P2 modelo =====
    if (models.length && target) {
      const p2 = [];
      const fnum = nums.filter((c) => !exclude.has(c));
      const fcat = o.aggregate ? [] : cats.filter((c) => !exclude.has(c) && col(c).nunique <= 15);
      if (exclude.size) p2.push(`# fuera del modelo para evitar fuga de información: ${[...exclude].join(", ")}`);
      p2.push(wrapList("features_num", fnum));
      if (fcat.length) p2.push(wrapList("features_cat", fcat));
      p2.push("");
      if (o.aggregate && date) {
        p2.push(H("Datos agregados por fecha"));
        p2.push(`datos_modelo = df.groupby(${py(date)})[features_num + [target]].mean().dropna().reset_index()`);
        p2.push("X = datos_modelo[features_num]");
      } else {
        p2.push("muchos_nulos = [c for c in features_num if df[c].isna().mean() > 0.3]");
        p2.push("if muchos_nulos:", '    print("Fuera del modelo por tener más de un 30% de nulos:", muchos_nulos)');
        p2.push("features_num = [c for c in features_num if c not in muchos_nulos]");
        if (isClf && o.leakCheck) {
          p2.push("", "# fuga: variables que por sí solas separan casi perfectamente las clases (se conocen después del resultado)", "fuga = []", "for c in features_num:");
          p2.push("    auc_c = roc_auc_score(df[target], df[c].fillna(df[c].median()))", "    if max(auc_c, 1 - auc_c) > 0.85:", "        fuga.append(c)");
          p2.push("if fuga:", '    print("Fuera del modelo por posible fuga de información (AUC > 0,85 por sí solas):", fuga)', "features_num = [c for c in features_num if c not in fuga]");
        }
        p2.push(`datos_modelo = df[features_num${fcat.length ? " + features_cat" : ""} + [target]].dropna(subset=[target]).copy()`);
        p2.push("datos_modelo[features_num] = datos_modelo[features_num].fillna(datos_modelo[features_num].median())");
        if (fcat.length) p2.push("X = pd.get_dummies(datos_modelo[features_num + features_cat], drop_first=True, dtype=int)");
        else p2.push("X = datos_modelo[features_num]");
      }
      p2.push("y = datos_modelo[target]");
      if (isClf) {
        p2.push("", "# si una clase es minoritaria, la accuracy engaña: se usa class_weight='balanced' y se miran recall, F1 y AUC");
        p2.push('peso = "balanced" if min(y.mean(), 1 - y.mean()) < 0.2 else None');
        p2.push("if peso:", `    print(f"Clase positiva minoritaria ({100 * y.mean():.1f}%): un modelo que dijera siempre 0 acertaría el {100 * (1 - y.mean()):.1f}%. Se usa class_weight='balanced'.")`);
      }
      p2.push("", `X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=123${isClf ? ", stratify=y if y.value_counts().min() > 1 else None" : ""})`);
      if (models.some((m) => MODEL_INFO[m].scaled)) {
        p2.push("", "# escalado (ajustado solo con train) para poder comparar los coeficientes");
        p2.push("scaler = StandardScaler()", "X_train_sc = scaler.fit_transform(X_train)", "X_test_sc = scaler.transform(X_test)");
      }
      for (const m of models) {
        const mi = MODEL_INFO[m];
        let ctor = (isClf ? mi.clf : mi.reg).replace("N_TREES", String(nTrees));
        if (isClf) ctor = ctor.replace(/\)$/, ", class_weight=peso)");
        p2.push("", H(`Modelo — ${mi.nombre}`));
        p2.push(`${mi.var} = ${ctor}`);
        p2.push(`${mi.var}.fit(${mi.scaled ? "X_train_sc" : "X_train"}, y_train)`);
      }
      p2.push("", H("Métricas"));
      if (isClf) {
        p2.push("def metricas(nombre, modelo, X_tr, X_te):");
        p2.push('    """Métricas de clasificación en test (clase positiva = 1)."""');
        p2.push("    pred = modelo.predict(X_te)");
        p2.push('    score = modelo.predict_proba(X_te)[:, 1] if hasattr(modelo, "predict_proba") else modelo.decision_function(X_te)');
        p2.push('    return {"modelo": nombre, "accuracy_train": round(accuracy_score(y_train, modelo.predict(X_tr)), 3),');
        p2.push('            "accuracy_test": round(accuracy_score(y_test, pred), 3), "precision": round(precision_score(y_test, pred, zero_division=0), 3),');
        p2.push('            "recall": round(recall_score(y_test, pred), 3), "f1": round(f1_score(y_test, pred), 3),');
        p2.push('            "roc_auc": round(roc_auc_score(y_test, score), 4)}');
      } else {
        p2.push("def metricas(nombre, modelo, X_tr, X_te):");
        p2.push('    """Métricas de regresión en train y test."""');
        p2.push("    pred = modelo.predict(X_te)");
        p2.push('    return {"modelo": nombre, "R2_train": round(r2_score(y_train, modelo.predict(X_tr)), 3), "R2_test": round(r2_score(y_test, pred), 3),');
        p2.push('            "RMSE_test": round(float(np.sqrt(mean_squared_error(y_test, pred))), 3), "MAE_test": round(mean_absolute_error(y_test, pred), 3)}');
      }
      p2.push("", "", "modelos = {");
      for (const m of models) {
        const mi = MODEL_INFO[m];
        p2.push(`    ${py(mi.nombre)}: (${mi.var}, ${mi.scaled ? "X_train_sc, X_test_sc" : "X_train, X_test"}),`);
      }
      p2.push("}");
      p2.push("comparacion = pd.DataFrame([metricas(nombre, m, a, b) for nombre, (m, a, b) in modelos.items()])");
      p2.push("print(comparacion.to_string(index=False))");
      p2.push(`mejor = comparacion.sort_values(${isClf ? '"roc_auc"' : '"R2_test"'}).iloc[-1]["modelo"]`);
      if (models.length > 1) p2.push('print("Mejor modelo:", mejor)');
      p2.push("modelo_mejor, X_train_mejor, X_test_mejor = modelos[mejor]");
      p2.push("pred_mejor = modelo_mejor.predict(X_test_mejor)");
      if (isClf) {
        p2.push("", H("Matriz de confusión del mejor modelo"));
        p2.push("cm = confusion_matrix(y_test, pred_mejor)");
        p2.push(`labels_cm = [${py(needsBin ? "No " + positive : target + " = 0")}, ${py(needsBin ? positive : target + " = 1")}]`);
        p2.push('fig = go.Figure(go.Heatmap(z=cm, x=labels_cm, y=labels_cm, colorscale="Blues", text=cm, texttemplate="%{text}", showscale=False))');
        p2.push('fig.update_layout(title=f"Matriz de confusión — {mejor} (test)", xaxis_title="Predicción", yaxis_title="Real", yaxis_autorange="reversed", width=500, height=450)');
        p2.push("fig.show()");
      } else {
        p2.push("", H("Valores reales vs predichos"));
        p2.push('colores_modelo = ["steelblue", "mediumseagreen", "darkorange", "indigo"]');
        p2.push("fig = go.Figure()", "for i, (nombre, (m, a, b)) in enumerate(modelos.items()):");
        p2.push('    fig.add_trace(go.Scatter(x=y_test, y=m.predict(b), mode="markers", name=nombre, marker=dict(color=colores_modelo[i % 4], opacity=0.6)))');
        p2.push("lims = [y_test.min(), y_test.max()]");
        p2.push('fig.add_trace(go.Scatter(x=lims, y=lims, mode="lines", name="Predicción perfecta", line=dict(color="black", dash="dash")))');
        p2.push('fig.update_layout(title="Valores reales vs predichos (test)", xaxis_title="Real", yaxis_title="Predicho")');
        p2.push("fig.show()");
      }
      if (models.length > 1) {
        p2.push("", H("Comparación de modelos"));
        p2.push(isClf ? 'metricas_graf = ["accuracy_test", "precision", "recall", "f1", "roc_auc"]' : 'metricas_graf = ["R2_train", "R2_test"]');
        p2.push('colores_modelo = ["steelblue", "mediumseagreen", "darkorange", "indigo"]');
        p2.push("fig = go.Figure()", "for i, fila in comparacion.reset_index(drop=True).iterrows():");
        p2.push('    fig.add_trace(go.Bar(x=metricas_graf, y=fila[metricas_graf].astype(float).values, name=fila["modelo"], marker_color=colores_modelo[i % 4],');
        p2.push('                         text=fila[metricas_graf].astype(float).round(3).values, textposition="outside"))');
        p2.push('fig.update_layout(title="Comparación de modelos en test", xaxis_title="Métrica", yaxis_title="Valor", barmode="group")');
        p2.push("fig.show()");
      }
      if (linModels.length) {
        const mi = MODEL_INFO[linModels[0]];
        p2.push("", H(`Coeficientes — ${mi.nombre}`));
        p2.push(`coef_df = pd.DataFrame({"variable": X.columns, "coeficiente": np.ravel(${mi.var}.coef_)})`);
        p2.push('coef_df = coef_df.reindex(coef_df["coeficiente"].abs().sort_values(ascending=False).index).head(15).sort_values("coeficiente")');
        p2.push('fig = go.Figure(go.Bar(x=coef_df["coeficiente"], y=coef_df["variable"], orientation="h",');
        p2.push('                       marker_color=["firebrick" if c > 0 else "steelblue" for c in coef_df["coeficiente"]],');
        p2.push('                       text=coef_df["coeficiente"].round(3), textposition="outside"))');
        p2.push(`fig.update_layout(title=${py("Coeficientes — " + mi.nombre + " (variables estandarizadas)")}, xaxis_title="Coeficiente (+ aumenta / − disminuye)", yaxis_title="Variable", height=550)`);
        p2.push("fig.show()");
      }
      if (treeModels.length) {
        const mi = MODEL_INFO[treeModels[0]];
        p2.push("", H(`Importancia de variables — ${mi.nombre}`));
        p2.push(`imp_df = pd.DataFrame({"variable": X.columns, "importancia": ${mi.var}.feature_importances_}).sort_values("importancia").tail(15)`);
        p2.push('fig = go.Figure(go.Bar(x=imp_df["importancia"], y=imp_df["variable"], orientation="h", marker_color="mediumseagreen",');
        p2.push('                       text=imp_df["importancia"].round(3), textposition="outside"))');
        p2.push(`fig.update_layout(title=${py("Importancia de variables — " + mi.nombre)}, xaxis_title="Importancia", yaxis_title="Variable", height=550)`);
        p2.push("fig.show()");
        p2.push("", H(m2treeTitle(treeModels[0])));
        p2.push("plt.figure(figsize=(28, 11))");
        p2.push(`plot_tree(${treeModels[0] === "rf" ? "rf.estimators_[0]" : "arbol"}, max_depth=3, feature_names=X.columns.tolist(), filled=True, rounded=True, impurity=False,${isClf ? ' class_names=["0", "1"], proportion=True,' : ""} fontsize=9)`);
        p2.push(`plt.title(${py(treeModels[0] === "rf" ? "Random Forest — primeros niveles del árbol 1 de " + nTrees : "Árbol de decisión — primeros niveles")}, fontsize=16)`);
        p2.push("plt.show()");
      }
      if (o.api) {
        const scaledAny = models.some((m) => MODEL_INFO[m].scaled);
        p2.push("", H("Bonus — API REST con Flask"));
        p2.push("import json", "", "import joblib", "from flask import Flask, jsonify, request", "");
        p2.push(scaledAny ? "usa_escalado = X_test_mejor is X_test_sc" : "usa_escalado = False");
        p2.push(`joblib.dump({"modelo": modelo_mejor, "columnas": X.columns.tolist()${scaledAny ? ', "scaler": scaler' : ""}, "usa_escalado": usa_escalado}, "modelo.joblib")`);
        p2.push("", "api = Flask(__name__)", "", "", '@api.route("/predict", methods=["POST"])', "def predict():");
        p2.push(isClf ? '    """Recibe un registro en JSON y devuelve la probabilidad de la clase 1."""' : '    """Recibe un registro en JSON y devuelve la predicción."""');
        p2.push("    datos = pd.DataFrame([request.get_json()])");
        p2.push(fcatNeeded(o, cats, exclude, col) ? "    X_nuevo = pd.get_dummies(datos, dtype=int).reindex(columns=X.columns)" : "    X_nuevo = datos.reindex(columns=X.columns)");
        p2.push("    X_nuevo[features_num] = X_nuevo[features_num].fillna(X[features_num].median())");
        p2.push("    X_nuevo = X_nuevo.fillna(0)");
        if (scaledAny) p2.push("    if usa_escalado:", "        X_nuevo = scaler.transform(X_nuevo)");
        if (isClf) {
          p2.push('    if hasattr(modelo_mejor, "predict_proba"):', "        prob = modelo_mejor.predict_proba(X_nuevo)[0, 1]", "    else:", "        prob = 1 / (1 + np.exp(-modelo_mejor.decision_function(X_nuevo)[0]))");
          p2.push('    return jsonify({"probabilidad": round(float(prob), 4), "prediccion": int(prob >= 0.5)})');
        } else {
          p2.push('    return jsonify({"prediccion": round(float(modelo_mejor.predict(X_nuevo)[0]), 4)})');
        }
        p2.push("", "", "# prueba del endpoint sin levantar el servidor");
        p2.push("ejemplo = json.loads(datos_modelo.drop(columns=[target]).iloc[0].to_json())");
        p2.push('print("Entrada:", ejemplo)');
        p2.push('print("Respuesta:", api.test_client().post("/predict", json=ejemplo).get_json())');
        if (o.requests) {
          p2.push("", "# prueba con requests: se arranca la API en segundo plano (puerto 5001)", "import threading", "import time", "", "import requests", "");
          p2.push('threading.Thread(target=lambda: api.run(port=5001, use_reloader=False), daemon=True).start()', "time.sleep(2)");
          p2.push('respuesta = requests.post("http://127.0.0.1:5001/predict", json=ejemplo)', 'print("Respuesta con requests:", respuesta.status_code, respuesta.json())');
        }
        p2.push("", "# para levantarlo de verdad (deja la celda ocupada): api.run(port=5000)");
      }
      const nombres = models.map((m) => MODEL_INFO[m].nombre.toLowerCase());
      p2.forEach((l, i) => { p2[i] = l.replace(/fig\.show\(\)/g, "mostrar(fig, figuras_modelo)"); });
      p2.unshift("figuras_modelo = []  # gráficos del modelo para el informe", "");
      blocks.push({ id: "p2", title: "Pregunta — Modelo (" + nombres.join(" + ") + (models.length > 1 ? ", comparación" : "") + ")", code: p2.join("\n") });
    }

    // ===== P3 dashboard =====
    {
      const p3 = [];
      const nDash = Math.max(o.nDash || 4, 4);
      p3.push("from dash import Dash, Input, Output, dcc, html", "");
      const varList = (target ? [tnum] : []).concat(focus, nums.filter((n) => !focus.includes(n)).slice(0, 15));
      if (!varList.length) varList.push("__registros__");
      p3.push(wrapList("variables", varList));
      if (varList[0] === "__registros__") p3.push('df["__registros__"] = 1');
      if (group) {
        p3.push(`grupos = sorted(df[${py(group)}].dropna().astype(str).unique().tolist())`);
        p3.push(`grupos_top = df[${py(group)}].astype(str).value_counts().index[:5].tolist()`);
        p3.push("options_grupos = []", "for grupo in grupos:", '    options_grupos.append({"label": grupo, "value": grupo})');
      }
      p3.push("options_variable = []", "for var in variables:", '    options_variable.append({"label": var, "value": var})');
      const filtCat = !date ? (cat2 && cat2 !== group ? cat2 : null) : null;
      if (filtCat) p3.push(`valores_cat = sorted(df[${py(filtCat)}].dropna().astype(str).unique().tolist())`);
      const hasModelGraph = models.length && target && (linModels.length || treeModels.length);
      if (hasModelGraph) {
        const opts = [];
        if (linModels.length) opts.push('{"label": "Coeficientes", "value": "coef"}');
        if (treeModels.length) opts.push(`{"label": ${py("Importancia (" + MODEL_INFO[treeModels[0]].nombre + ")")}, "value": "imp"}`);
        p3.push("", "# los modelos ya están entrenados en la pregunta anterior");
        p3.push("options_modelo = [" + opts.join(", ") + "]");
      }
      p3.push("", "estilo_bloque = {", '    "width": "48%",', '    "display": "inline-block",', '    "vertical-align": "top",', '    "border-style": "ridge",', '    "border-color": "lightgrey",', '    "margin": "0.5%",', "}");
      p3.push("", H("Layout"));
      p3.push("app = Dash(__name__)", "", "app.layout = html.Div(", "    children=[");
      p3.push("        html.H1(", `            children=[${py("Dashboard — " + (target ? target : prof.fileName.replace(/\.(csv|txt|tsv|xlsx|xls)$/i, "")))}],`, '            id="titulo",');
      p3.push('            style={"text-align": "center", "backgroundColor": "lightblue", "border-style": "outset",', '                   "border-color": "lightblue", "padding": "10px"},', "        ),");
      p3.push("        html.Div(", "            children=[");
      if (group) {
        p3.push("                html.Div(", "                    children=[", `                        html.H3(${py(group)}),`);
        p3.push('                        dcc.Dropdown(options=options_grupos, value=grupos_top, multi=True, id="dropdown_grupos", style={"width": "450px"}),');
        p3.push("                    ],", '                    style={"display": "inline-block", "margin-right": "40px", "vertical-align": "top"},', "                ),");
      }
      p3.push("                html.Div(", "                    children=[", '                        html.H3("Variable"),');
      p3.push(`                        dcc.Dropdown(options=options_variable, value=${py(varList[0])}, clearable=False, id="dropdown_variable", style={"width": "300px"}),`);
      p3.push("                    ],", '                    style={"display": "inline-block", "margin-right": "40px", "vertical-align": "top"},', "                ),");
      if (date) {
        p3.push("                html.Div(", "                    children=[", '                        html.H3("Fechas"),');
        p3.push(`                        dcc.DatePickerRange(min_date_allowed=df[${py(date)}].min().date(), max_date_allowed=df[${py(date)}].max().date(),`);
        p3.push(`                                            start_date=df[${py(date)}].min().date(), end_date=df[${py(date)}].max().date(),`);
        p3.push('                                            display_format="DD/MM/YYYY", id="fechas"),');
        p3.push("                    ],", '                    style={"display": "inline-block", "vertical-align": "top"},', "                ),");
      } else if (filtCat) {
        p3.push("                html.Div(", "                    children=[", `                        html.H3(${py(filtCat)}),`);
        p3.push('                        dcc.Checklist(options=valores_cat, value=valores_cat, id="checklist_cat",');
        p3.push('                                      labelStyle={"display": "inline-block", "margin-right": "10px"}),');
        p3.push("                    ],", '                    style={"display": "inline-block", "vertical-align": "top"},', "                ),");
      }
      p3.push('                html.Div(id="kpis", style={"font-size": "18px", "margin-top": "15px"}),');
      p3.push("            ],", '            style={"margin-left": "1%", "margin-bottom": "10px"},', "        ),");
      p3.push("        html.Div(children=[", '            html.Div(children=[dcc.Graph(id="graph_1")], style=estilo_bloque),', '            html.Div(children=[dcc.Graph(id="graph_2")], style=estilo_bloque),', "        ]),");
      p3.push("        html.Div(children=[", '            html.Div(children=[dcc.Graph(id="graph_3")], style=estilo_bloque),');
      if (hasModelGraph) {
        p3.push("            html.Div(children=[");
        p3.push('                dcc.RadioItems(options=options_modelo, value=options_modelo[0]["value"], id="radio_modelo",');
        p3.push('                               labelStyle={"display": "inline-block", "margin-right": "20px"}, style={"margin": "10px"}),');
        p3.push('                dcc.Graph(id="graph_4"),', "            ], style=estilo_bloque),");
      } else {
        p3.push('            html.Div(children=[dcc.Graph(id="graph_4")], style=estilo_bloque),');
      }
      p3.push("        ]),");
      const extraDash = nDash > 4;
      const dashMap = !!(latCol && lonCol);
      if (extraDash) {
        p3.push("        html.Div(children=[", '            html.Div(children=[dcc.Graph(id="graph_5")], style=estilo_bloque),', '            html.Div(children=[dcc.Graph(id="graph_6")], style=estilo_bloque),', "        ]),");
      }
      if (dashMap) p3.push('        html.Div(children=[dcc.Graph(id="mapa")], style={"width": "97%", "border-style": "ridge", "border-color": "lightgrey", "margin": "0.5%"}),');
      p3.push("    ],", '    style={"font-family": "Arial"},', ")");
      const fArgs = [group ? "grupos_sel" : null, date ? "fecha_ini, fecha_fin" : (filtCat ? "cats_sel" : null)].filter(Boolean);
      p3.push("", "", `def filtrar(${fArgs.join(", ")}):`, '    """Devuelve los datos filtrados con los controles del dashboard."""', "    aux = df");
      if (date) p3.push(`    aux = aux[(aux[${py(date)}] >= pd.to_datetime(fecha_ini)) & (aux[${py(date)}] < pd.to_datetime(fecha_fin) + pd.Timedelta(days=1))]`);
      else if (filtCat) p3.push("    if cats_sel:", `        aux = aux[aux[${py(filtCat)}].astype(str).isin(cats_sel)]`);
      if (group) p3.push("    if grupos_sel:", `        aux = aux[aux[${py(group)}].astype(str).isin(grupos_sel)]`);
      p3.push("    return aux");
      const inputs = [group ? '    Input("dropdown_grupos", "value"),' : null, '    Input("dropdown_variable", "value"),',
        date ? '    Input("fechas", "start_date"),\n    Input("fechas", "end_date"),' : (filtCat ? '    Input("checklist_cat", "value"),' : null)].filter(Boolean);
      const args = [group ? "grupos_sel" : null, "variable", date ? "fecha_ini, fecha_fin" : (filtCat ? "cats_sel" : null)].filter(Boolean);
      const outs = ['    Output("kpis", "children"),', '    Output("graph_1", "figure"),', '    Output("graph_2", "figure"),', '    Output("graph_3", "figure"),'];
      if (!hasModelGraph) outs.push('    Output("graph_4", "figure"),');
      if (extraDash) outs.push('    Output("graph_5", "figure"),', '    Output("graph_6", "figure"),');
      p3.push("", "", "def tarjeta_kpi(titulo, valor):", '    """Tarjeta de un indicador. Entrada: título y valor en texto. Salida: componente html."""',
        '    return html.Div([html.Div(titulo, style={"font-size": "14px", "color": "grey"}), html.Div(valor, style={"font-size": "26px", "font-weight": "bold"})],',
        '                    style={"display": "inline-block", "border": "1px solid lightgrey", "border-radius": "8px", "padding": "10px 20px", "margin-right": "15px",',
        '                           "box-shadow": "2px 2px 4px lightgrey", "min-width": "160px"})');
      if (dashMap) outs.push('    Output("mapa", "figure"),');
      p3.push("", "", H("Callbacks"), "@app.callback(", ...outs, ...inputs, ")");
      p3.push(`def actualizar(${args.join(", ")}):`);
      p3.push(`    aux = filtrar(${fArgs.join(", ")})`);
      p3.push("    kpis = [", '        tarjeta_kpi("Registros", f"{len(aux):,}".replace(",", ".")),');
      if (target) p3.push(`        tarjeta_kpi(${py(isClf ? "% " + (posNoun || target + " = " + positive) : target + " medio")}, f"{${isClf ? "100 * " : ""}aux[target].mean():.2f}"),`);
      if (moneyCol && moneyCol !== target) p3.push(`        tarjeta_kpi(${py(moneyCol + " total")}, f"{aux['${moneyCol}'].sum():,.0f}".replace(",", ".")),`);
      p3.push('        tarjeta_kpi(f"Media de {variable}", f"{aux[variable].mean():.2f}"),', "    ]");
      // graph 1
      p3.push("", "    fig1 = go.Figure()");
      if (date) {
        if (group) {
          p3.push(`    for grupo in sorted(aux[${py(group)}].astype(str).unique()):`);
          p3.push(`        serie = aux[aux[${py(group)}].astype(str) == grupo].groupby(aux[${py(date)}].dt.to_period("M").dt.to_timestamp())[variable].mean()`);
          p3.push('        fig1.add_trace(go.Scatter(x=serie.index, y=serie.values, mode="lines", name=grupo))');
        } else {
          p3.push(`    serie = aux.groupby(aux[${py(date)}].dt.to_period("M").dt.to_timestamp())[variable].mean()`);
          p3.push('    fig1.add_trace(go.Scatter(x=serie.index, y=serie.values, mode="lines", line=dict(color="firebrick")))');
        }
        p3.push(`    fig1.update_layout(title=f"Evolución mensual de {variable}", xaxis_title=${py(date)}, yaxis_title=variable, height=450)`);
      } else {
        if (group) {
          p3.push(`    for grupo in sorted(aux[${py(group)}].astype(str).unique()):`);
          p3.push(`        fig1.add_trace(go.Histogram(x=aux[aux[${py(group)}].astype(str) == grupo][variable], name=grupo, opacity=0.6, histnorm="percent"))`);
        } else p3.push('    fig1.add_trace(go.Histogram(x=aux[variable], marker_color="steelblue"))');
        p3.push('    fig1.update_layout(title=f"Distribución de {variable}", xaxis_title=variable, yaxis_title="% de registros", barmode="overlay", height=450)');
      }
      // graph 2
      const rankCat = group || filtCat || pieCat || cat2;
      if (group) {
        p3.push("", `    ranking = filtrar(${["[]", date ? "fecha_ini, fecha_fin" : (filtCat ? "cats_sel" : null)].filter(Boolean).join(", ")}).groupby(${py(group)})[variable].mean().sort_values().tail(25)`);
        p3.push('    colores = ["firebrick" if str(gr) in (grupos_sel or []) else "lightgrey" for gr in ranking.index]');
        p3.push('    fig2 = go.Figure(go.Bar(x=ranking.values, y=ranking.index.astype(str), orientation="h", marker_color=colores))');
        p3.push(`    fig2.update_layout(title=f"Media de {variable} por ${group}", xaxis_title=variable, height=450)`);
      } else if (rankCat) {
        p3.push("", `    ranking = aux.groupby(${py(rankCat)})[variable].mean().sort_values().tail(25)`);
        p3.push('    fig2 = go.Figure(go.Bar(x=ranking.values, y=ranking.index.astype(str), orientation="h", marker_color="steelblue"))');
        p3.push(`    fig2.update_layout(title=f"Media de {variable} por ${rankCat}", xaxis_title=variable, height=450)`);
      } else {
        p3.push("", '    fig2 = go.Figure(go.Box(y=aux[variable], marker_color="steelblue", boxmean=True))');
        p3.push('    fig2.update_layout(title=f"Caja de {variable}", yaxis_title=variable, height=450)');
      }
      // graph 3
      if (target) {
        if (isClf) {
          p3.push("", "    fig3 = go.Figure()");
          p3.push('    for key, color in zip([0, 1], ["steelblue", "firebrick"]):');
          p3.push(`        fig3.add_trace(go.Box(y=aux[aux[${py(tnum)}] == key][variable], name=f"${target}={key}", marker_color=color, boxpoints=False))`);
          p3.push(`    fig3.update_layout(title=f"{variable} según ${target}", yaxis_title=variable, height=450)`);
        } else {
          p3.push("", "    muestra = aux.sample(min(len(aux), 2000), random_state=123)");
          p3.push(`    fig3 = go.Figure(go.Scatter(x=muestra[variable], y=muestra[${py(tnum)}], mode="markers", marker=dict(color="steelblue", opacity=0.5)))`);
          p3.push(`    fig3.update_layout(title=f"{variable} vs ${target}", xaxis_title=variable, yaxis_title=${py(target)}, height=450)`);
        }
      } else if (pieCat) {
        p3.push("", `    reparto = aux[${py(pieCat)}].astype(str).value_counts().head(12)`);
        p3.push("    fig3 = go.Figure(go.Pie(labels=reparto.index, values=reparto.values, hole=0.4))");
        p3.push(`    fig3.update_layout(title=${py("Reparto por " + pieCat)}, height=450)`);
      } else {
        p3.push("", '    fig3 = go.Figure(go.Histogram(x=aux[variable], marker_color="mediumseagreen", nbinsx=40))');
        p3.push('    fig3.update_layout(title=f"Histograma de {variable}", height=450)');
      }
      const retList = ["kpis", "fig1", "fig2", "fig3"];
      if (!hasModelGraph) {
        if (hasNums) {
          p3.push("", '    corr_var = aux[num_cols].corrwith(aux[variable]).drop(variable, errors="ignore").dropna().sort_values()');
          p3.push('    fig4 = go.Figure(go.Bar(x=corr_var.values, y=corr_var.index, orientation="h", marker_color=["firebrick" if c > 0 else "steelblue" for c in corr_var.values]))');
          p3.push('    fig4.update_layout(title=f"Correlación de {variable} con el resto", xaxis_title="Correlación", height=450)');
        } else {
          p3.push("", '    fig4 = go.Figure(go.Box(y=aux[variable], marker_color="steelblue"))', '    fig4.update_layout(title=f"{variable}", height=450)');
        }
        retList.push("fig4");
      }
      if (extraDash) {
        const c5 = pieCat || cat2 || group;
        if (c5) {
          p3.push("", `    reparto = aux[${py(c5)}].astype(str).value_counts().head(12)`);
          p3.push("    fig5 = go.Figure(go.Pie(labels=reparto.index, values=reparto.values, hole=0.4))");
          p3.push(`    fig5.update_layout(title=${py("Reparto por " + c5)}, height=450)`);
        } else {
          p3.push("", '    fig5 = go.Figure(go.Histogram(x=aux[variable], marker_color="mediumseagreen"))', '    fig5.update_layout(title=f"Histograma de {variable}", height=450)');
        }
        p3.push("", '    fig6 = go.Figure(go.Box(y=aux[variable], marker_color="indigo", boxmean=True, name=variable))');
        p3.push('    fig6.update_layout(title=f"Caja de {variable} (media y cuartiles)", height=450)');
        retList.push("fig5", "fig6");
      }
      if (dashMap) {
        const ag = [`lat=(${py(latCol)}, "mean")`, `lon=(${py(lonCol)}, "mean")`, `registros=(${py(latCol)}, "size")`, `valor=(variable, "mean")`];
        p3.push("", entity ? `    puntos = aux.groupby(${py(entity)}).agg(${ag.join(", ")})` : `    puntos = aux.groupby([aux[${py(latCol)}].round(2), aux[${py(lonCol)}].round(2)]).agg(${ag.join(", ")})`);
        if (!entity) p3.push('    puntos.index = [f"{a:.2f}, {b:.2f}" for a, b in puntos.index]');
        p3.push('    mapa = go.Figure(traza_mapa(lat=puntos["lat"], lon=puntos["lon"], mode="markers", text=puntos.index.astype(str),');
        p3.push('                                      marker=dict(size=puntos["registros"], sizemode="area", sizeref=2 * max(puntos["registros"].max(), 1) / 25 ** 2, sizemin=4,');
        p3.push('                                                  color=puntos["valor"], colorscale="Reds", showscale=True)))');
        p3.push('    mapa.update_layout(title=f"Mapa (tamaño = registros, color = media de {variable})", height=500, margin=dict(l=10, r=10, t=50, b=10),');
        p3.push('                       **{clave_mapa: dict(style="open-street-map", zoom=4.5, center=dict(lat=df[' + py(latCol) + '].mean(), lon=df[' + py(lonCol) + '].mean()))})');
        retList.push("mapa");
      }
      p3.push("", "    return " + retList.join(", "));
      if (hasModelGraph) {
        p3.push("", "", '@app.callback(Output("graph_4", "figure"), Input("radio_modelo", "value"))', "def actualizar_modelo(tipo):");
        if (linModels.length) {
          p3.push('    if tipo == "coef":');
          p3.push('        fig = go.Figure(go.Bar(x=coef_df["coeficiente"], y=coef_df["variable"], orientation="h",');
          p3.push('                               marker_color=["firebrick" if c > 0 else "steelblue" for c in coef_df["coeficiente"]]))');
          p3.push(`        fig.update_layout(title=${py("Coeficientes — " + MODEL_INFO[linModels[0]].nombre)}, xaxis_title="Coeficiente", height=450)`);
          p3.push("        return fig");
        }
        if (treeModels.length) {
          p3.push('    fig = go.Figure(go.Bar(x=imp_df["importancia"], y=imp_df["variable"], orientation="h", marker_color="mediumseagreen"))');
          p3.push(`    fig.update_layout(title=${py("Importancia de variables — " + MODEL_INFO[treeModels[0]].nombre)}, xaxis_title="Importancia", height=450)`);
          p3.push("    return fig");
        }
      }
      if (!jupyter) p3.push("", "", 'app.run(jupyter_mode="inline", debug=True)');
      else p3.push("", "", '# si no se ve aquí, cambia a jupyter_mode="external" y abre http://127.0.0.1:8050', 'app.run(jupyter_mode="inline", jupyter_height=1100, debug=True)');
      blocks.push({ id: "p3", title: "Pregunta — Dashboard", code: p3.join("\n") });
    }

    // ===== Cifras para el informe =====
    {
      const p4 = [];
      p4.push(H("Cifras clave para el informe"));
      p4.push('print("Registros:", len(df))');
      if (target) {
        p4.push(`print(f"${isClf ? "% " + positive : target + " medio"}: {${isClf ? "100 * " : ""}df[target].mean():.2f}")`);
        if (hasCorr) p4.push('print("\\nVariables más correlacionadas con el objetivo:")', "print(corr_target.head(8).round(3).to_string())");
      }
      if (group && mainNum) {
        p4.push(`resumen = ${yAgg}df.groupby(${py(group)})[${mainNum}].mean()`);
        p4.push(`print("\\nPor ${group} (mayor a menor):")`, "print(resumen.sort_values(ascending=False).round(2).to_string())");
      }
      if (focus.length) {
        p4.push('print("\\nOtras variables de interés (media):")');
        if (group) p4.push(`print(df.groupby(${py(group)})[vars_interes].mean().round(2).to_string())`);
        else p4.push("print(df[vars_interes].describe().round(2).to_string())");
      }
      if (hasCrecimiento) p4.push('print("\\nCrecimiento por grupo (%):")', "print(crecimiento.sort_values(ascending=False).round(1).to_string())");
      if (doCluster) p4.push('print("\\nPerfil de los clusters:")', "print(perfil.round(2).to_string())");
      if (models.length && target) {
        p4.push('print("\\nModelos:")', "print(comparacion.to_string(index=False))");
        if (linModels.length) p4.push('print("\\nCoeficientes:")', 'print(coef_df.sort_values("coeficiente", ascending=False).round(3).to_string(index=False))');
        if (treeModels.length) p4.push('print("\\nImportancias:")', 'print(imp_df.sort_values("importancia", ascending=False).round(3).to_string(index=False))');
      }
      blocks.push({ id: "p4", title: "Extra — Cifras clave para escribir el informe (opcional)", code: p4.join("\n") });
    }
    // ===== Informe =====
    {
      const p5 = [];
      const hasModel = models.length && target;
      const nounP = posNoun ? plural(posNoun) : (target ? "casos de " + target : "");
      const pregObj = target && isClf ? [`¿Cuántas ${nounP} hay, cuál es la tasa y está empeorando con el tiempo?`,
        `¿A quién afecta más (${[group, group2].concat(cats.filter((c) => !exclude.has(c) && c !== group && c !== group2 && col(c).nunique <= 10).slice(0, 2)).filter(Boolean).join(", ")})?`]
        .concat(feeCol ? [`¿Cuánto dinero suponen las ${nounP}?`] : [])
        .concat(o.hipotesis ? ["¿Se sostienen con datos las hipótesis planteadas?"] : [])
        .concat(models.length ? [`¿Se puede anticipar qué registros acabarán en ${posNoun || target} y cómo usarlo cada semana?`] : [])
        .concat(["¿Qué acciones hay que priorizar y con qué impacto?"]) : null;
      const preg = (o.preguntas && o.preguntas.length) ? o.preguntas : pregObj ? pregObj : (target ? [
        isClf ? `¿Qué perfil tienen los registros con ${target} = ${positive}?` : `¿De qué depende ${target}?`,
        group ? `¿Qué ${group} destacan?` : "¿Qué grupos destacan?",
        date ? "¿Cómo evoluciona en el tiempo?" : "¿Qué variables se relacionan más con el objetivo?",
        "¿Qué acciones se pueden tomar a partir de los datos?"]
        : ["¿Cómo se distribuyen las variables principales?", "¿Qué grupos destacan?", "¿Qué acciones se pueden tomar a partir de los datos?"]);
      const titulo = o.titulo || (target ? `Informe ejecutivo — análisis de ${target}` : "Informe ejecutivo — " + prof.fileName);
      const lin = models.filter((m) => MODEL_INFO[m].coef).map((m) => MODEL_INFO[m].nombre);
      const posTxt = isClf ? (posNoun || (needsBin ? positive : target + " = " + positive)) : "";
      const posCasos = posNoun ? "de " + posNoun : posTxt;
      const artNoun = posNoun ? (/(ción|sión|a)$/.test(posNoun) ? "la " : "el ") + posNoun : null;
      const posDet = artNoun || posTxt;
      const tasaTxt = posNoun ? "la tasa de " + posNoun : "la tasa";
      const orden = ["primero se revisa la calidad del dato", target ? `después la distribución de ${target}` : "después la distribución de las variables principales",
        target ? `su relación con el resto de variables${group ? " y con " + group : ""}` : "las diferencias entre grupos"];
      if (date) orden.push("su evolución en el tiempo");
      if (doCluster) orden.push("y por último la segmentación con K-Means");
      p5.push(H("Informe (ejecútalo al final): se abre en el navegador, editas los textos y Ctrl+P → Guardar como PDF"));
      p5.push("import webbrowser", "from html import escape", "from pathlib import Path", "", "import plotly.io as pio", "from plotly.offline import get_plotlyjs");
      if (treeModels.length && hasModel) p5.push("import base64", "import io");
      p5.push("", `titulo_informe = ${py(titulo)}`, 'autor = "Javier Muñoz Magro"', `objetivo = ${py(posNoun ? ((/(ción|sión|a)$/.test(posNoun) ? "la " : "el ") + posNoun) : tShort)}`);
      p5.push(wrapList("preguntas", preg));
      p5.push(`orden_graficos = ${py("Orden seguido: " + orden.join(", ").replace(", y por", " y por") + ". Así se va de lo general (cómo son los datos) a lo concreto (qué explica el objetivo y qué grupos hay).")}`);
      p5.push(PY_HELPERS);
      // resumen
      p5.push("", H("Textos automáticos (luego los puedes cambiar en el navegador)"));
      if (date) p5.push(`inicio, fin = etiqueta(df[${py(date)}].min()), etiqueta(df[${py(date)}].max())`);
      p5.push('resumen = [f"Se analizan {fmt(len(df), 0)} registros' + (date ? ' entre {inicio} y {fin}' : "") + '."]');
      const recos = [];
      if (target) {
        if (isClf) p5.push(`resumen.append(f"El {fmt(100 * df[target].mean(), 1)}% de los registros ${posNoun ? "acaba en " + posNoun : "tiene " + target + " = " + positive}.")`);
        else p5.push('resumen.append(f"El valor medio de {target} es {fmt(df[target].mean())} (mediana {fmt(df[target].median())}).")');
        if (group) {
          p5.push(`por_grupo = (${yAgg}df[df[${py(group)}].isin(top_grupos)].groupby(${py(group)})[target].mean()).sort_values()`);
          p5.push(`resumen.append(f"Por ${group}, el valor más alto de ${isClf ? tasaTxt : target} es {por_grupo.index[-1]} ({fmt(por_grupo.iloc[-1], 1)}${isClf ? "%" : ""}) y el más bajo {por_grupo.index[0]} ({fmt(por_grupo.iloc[0], 1)}${isClf ? "%" : ""}).")`);
          p5.push(`recomendaciones = [f"Priorizar las acciones en {por_grupo.index[-1]}, que es donde ${isClf ? "más se concentra " + posDet : target + " es más alto"} ({fmt(por_grupo.iloc[-1], 1)}${isClf ? "%" : ""} frente a {fmt(por_grupo.iloc[0], 1)}${isClf ? "%" : ""} en {por_grupo.index[0]})."]`);
        } else p5.push("recomendaciones = []");
        if (hasCorr) {
          p5.push(`corr_util = corr_target.drop([c for c in ${py([...exclude])} + list(globals().get("fuga", [])) if c in corr_target.index])`);
          p5.push("if len(corr_util):", "    v = corr_util.index[0]", "    r = df[v].corr(df[target])");
          p5.push(`    sentido = "más" if r > 0 else "menos"`);
          p5.push(`    resumen.append(f"La variable numérica más relacionada con ${target} es {v} (r = {fmt(r)}): a más {v}, {sentido} ${isClf ? "probabilidad de " + posTxt : target}.")`);
        }
      } else p5.push("recomendaciones = []");
      if (hasModel) {
        p5.push(wrapList("modelos_lineales", lin));
        p5.push('fila = comparacion.set_index("modelo").loc[mejor]');
        p5.push('if mejor in modelos_lineales and "coef_df" in globals():');
        p5.push('    pesos = coef_df.set_index("variable")["coeficiente"]');
        p5.push('elif "imp_df" in globals():', '    pesos = imp_df.set_index("variable")["importancia"]', "else:", '    pesos = coef_df.set_index("variable")["coeficiente"]');
        p5.push("pesos = pesos.reindex(pesos.abs().sort_values(ascending=False).index)");
        p5.push("top_modelo = pesos.index[:3].tolist()");
        if (isClf) {
          p5.push('resumen.append(f"El mejor modelo es {mejor}: AUC {fmt(fila[\'roc_auc\'], 3)} y accuracy {fmt(fila[\'accuracy_test\'], 3)} en test. Las variables que más influyen son {\', \'.join(top_modelo)}.")');
          p5.push("texto_modelo = [");
          p5.push(`    f"Se predice ${posNoun ? artNoun + " (" + target + ")" : target + " = " + positive} con ${models.map((m) => MODEL_INFO[m].nombre).join(" y ")}${models.length > 1 ? " y se elige el de mayor AUC" : ""}: {mejor}.",`);
          p5.push(`    f"En test acierta el {fmt(100 * fila['accuracy_test'], 1)}% de los casos (AUC {fmt(fila['roc_auc'], 3)}). Detecta el {fmt(100 * fila['recall'], 0)}% de los casos ${posCasos} reales (recall) y, cuando avisa, acierta el {fmt(100 * fila['precision'], 0)}% (precisión).",`);
          p5.push("]", 'dif = fila["accuracy_train"] - fila["accuracy_test"]');
        } else {
          p5.push('resumen.append(f"El mejor modelo es {mejor}: R² {fmt(fila[\'R2_test\'], 3)} en test (error medio {fmt(fila[\'MAE_test\'])}). Las variables que más influyen son {\', \'.join(top_modelo)}.")');
          p5.push("texto_modelo = [");
          p5.push(`    f"Se predice ${target} con ${models.map((m) => MODEL_INFO[m].nombre).join(" y ")}${models.length > 1 ? " y se elige el de mayor R² en test" : ""}: {mejor}.",`);
          p5.push(`    f"En test explica el {fmt(100 * fila['R2_test'], 1)}% de la variación de ${target} (R²) y se equivoca de media en {fmt(fila['MAE_test'])} (MAE; RMSE {fmt(fila['RMSE_test'])}).",`);
          p5.push("]", 'dif = fila["R2_train"] - fila["R2_test"]');
        }
        p5.push('texto_modelo.append(f"Diferencia train-test: {fmt(dif, 3)}, " + ("hay algo de sobreajuste." if dif > 0.05 else "no hay sobreajuste importante."))');
        if (isClf) {
          p5.push('if globals().get("peso"):', '    texto_modelo.insert(1, f"La clase positiva es minoritaria ({fmt(100 * y.mean(), 1)}%): un modelo que dijera siempre que no acertaría el {fmt(100 * (1 - y.mean()), 1)}%, así que la accuracy no basta. Se usa class_weight=«balanced» y se comparan recall, F1 y AUC.")');
          p5.push('if globals().get("fuga"):', '    texto_modelo.append("También se quitan " + ", ".join(fuga) + ": por sí solas separan casi perfectamente el resultado, señal de que se conocen después (fuga).")');
          p5.push('if fila["roc_auc"] > 0.98:', '    texto_modelo.append("Ojo: un AUC tan alto es sospechoso; revisa que ninguna variable se conozca solo después del resultado.")');
        }
        if (exclude.size) p5.push(`texto_modelo.append(${py("Se dejan fuera del modelo por fuga de información (se conocen después del resultado o lo contienen): " + [...exclude].join(", ") + ".")})`);
        p5.push('if globals().get("muchos_nulos"):', '    texto_modelo.append("Se descartan por tener más de un 30% de nulos: " + ", ".join(muchos_nulos) + ".")');
        p5.push('if mejor in modelos_lineales and "coef_df" in globals():');
        p5.push("    sube = pesos[pesos > 0].index[:3].tolist()", "    baja = pesos[pesos < 0].index[:3].tolist()");
        p5.push(`    texto_modelo.append("Aumentan ${isClf ? "la probabilidad de " + posTxt : target}: " + (", ".join(sube) or "ninguna") + ". La reducen: " + (", ".join(baja) or "ninguna") + ".")`);
        p5.push("    def como(v):", '        """Cómo nombrar una variable en una frase. Entrada: nombre. Salida: texto."""', '        return f"los casos con {v}" if v in X and X[v].isin([0, 1]).all() else f"los valores altos de {v}"', "");
        p5.push(`    if sube:`, `        recomendaciones.append(f"Analizar a fondo {como(sube[0])}: es la variable que más ${isClf ? "aumenta la probabilidad de " + posTxt : "aumenta " + target} en el modelo.")`);
        p5.push(`    if baja:`, `        recomendaciones.append(f"Potenciar {como(baja[0])}, que es lo que más ${isClf ? "reduce la probabilidad de " + posTxt : "reduce " + target}.")`);
        p5.push("else:");
        p5.push(`    texto_modelo.append("Las variables más importantes son " + ", ".join(pesos.index[:5]) + ". La importancia dice cuánto usa el modelo cada variable, no si sube o baja ${isClf ? "la probabilidad" : target}.")`);
        p5.push(`    recomendaciones.append(f"Usar {top_modelo[0]} y {top_modelo[1] if len(top_modelo) > 1 else top_modelo[0]} como señales de alerta: son las que más pesan en el modelo.")`);
        if (isClf) {
          p5.push("", "# uso en el día a día: qué parte de los casos reales cae en el 10% con más riesgo");
          p5.push('prob_test = modelo_mejor.predict_proba(X_test_mejor)[:, 1] if hasattr(modelo_mejor, "predict_proba") else modelo_mejor.decision_function(X_test_mejor)');
          p5.push("corte = np.quantile(prob_test, 0.9)", "captura = 100 * y_test[prob_test >= corte].sum() / max(y_test.sum(), 1)");
          p5.push('X_todo = scaler.transform(X) if "X_test_sc" in globals() and X_test_mejor is X_test_sc else X');
          p5.push('prob_todo = modelo_mejor.predict_proba(X_todo)[:, 1] if hasattr(modelo_mejor, "predict_proba") else modelo_mejor.decision_function(X_todo)');
          p5.push("en_riesgo = int(((prob_todo >= corte) & (y.values == 0)).sum())");
          p5.push(`texto_modelo.append(f"Uso en el día a día: cada semana se puntúan los registros que aún no tienen ${posNoun || posTxt} y se actúa primero sobre el 10% con más riesgo; en test ese 10% concentra el {fmt(captura, 0)}% de los casos reales (frente al 10% si se eligiera al azar). Hoy serían {fmt(en_riesgo, 0)} registros a contactar.")`);
          p5.push(`recomendaciones.insert(1 if len(recomendaciones) else 0, f"Poner en marcha una alerta semanal con el modelo: contactar a los {fmt(en_riesgo, 0)} registros con más riesgo de ${posNoun || posTxt}, que concentran el {fmt(captura, 0)}% de los casos.")`);
        }
        p5.push('texto_modelo.append("Limitaciones: el modelo muestra asociaciones, no causas, y solo usa las variables disponibles en el fichero.")');
        p5.push(isClf
          ? `recomendaciones.append(f"Usar el modelo ({mejor}) para puntuar cada nuevo registro y actuar primero sobre los de mayor probabilidad de ${posTxt}.")`
          : `recomendaciones.append(f"Usar el modelo ({mejor}) para estimar ${target} en casos nuevos y detectar los que se alejan de lo esperado.")`);
      }
      if (doCluster) {
        if (isClf) {
          p5.push(`col_tasa = ${py("% " + positive)}`);
          p5.push('c_max = perfil[col_tasa].idxmax()');
          p5.push('resumen.append(f"La segmentación separa {k} grupos; el cluster {int(c_max)} tiene la tasa más alta ({fmt(perfil.loc[c_max, col_tasa], 1)}%).")');
          p5.push('recomendaciones.append(f"Diseñar acciones distintas por segmento, empezando por el cluster {int(c_max)} ({fmt(perfil.loc[c_max, col_tasa], 1)}%).")');
        } else {
          p5.push('resumen.append(f"La segmentación con K-Means separa {k} grupos con perfiles distintos (ver perfil de clusters).")');
          p5.push('recomendaciones.append("Diseñar acciones distintas para cada segmento encontrado con K-Means.")');
        }
      }
      if (doCluster) {
        p5.push("", "segmentos = []", "media_cl, desv_cl = df[cluster_cols].mean(), df[cluster_cols].std()");
        if (moneyCol) p5.push(`dinero_cl = df.groupby("cluster")[${py(moneyCol)}].mean()`);
        p5.push("for c in perfil.index:", "    z = (perfil.loc[c, cluster_cols] - media_cl) / desv_cl");
        p5.push('    rasgos = [f"{v} alto" for v in z[z > 0.5].sort_values(ascending=False).index[:2]] + [f"{v} bajo" for v in z[z < -0.5].sort_values().index[:2]]');
        p5.push(`    frase = f"Cluster {int(c)} ({fmt(100 * perfil.loc[c, 'n'] / perfil['n'].sum(), 1)}% de los registros): " + (", ".join(rasgos) or "valores cercanos a la media")`);
        if (isClf) {
          p5.push("    tasa = perfil.loc[c, col_tasa]", "    media_t = 100 * df[target].mean()");
          p5.push('    nivel = "riesgo alto" if tasa > 1.2 * media_t else "riesgo bajo" if tasa < 0.8 * media_t else "riesgo medio"');
          p5.push(`    frase += f"; ${posNoun || "tasa"} del {fmt(tasa, 1)}% ({nivel})"`);
        }
        if (moneyCol) p5.push(`    frase += f"; ${moneyCol} medio {fmt(dinero_cl[c])}"`);
        p5.push('    segmentos.append(frase + ".")');
        if (moneyCol) p5.push(`segmentos.append(f"El segmento más rentable (mayor ${moneyCol} medio) es el cluster {int(dinero_cl.idxmax())}${isClf ? " y el de más riesgo el cluster {int(c_max)}" : ""}.")`);
      }
      p5.push("", "hallazgos = []");
      if (date) {
        p5.push(`por_mes_n = df.groupby(df[${py(date)}].dt.to_period("M")).size()`);
        p5.push("if len(por_mes_n) >= 6:", "    ini_n, fin_n = por_mes_n.iloc[:3].mean(), por_mes_n.iloc[-3:].mean()");
        p5.push('    hallazgos.append(f"Evolución: los registros pasan de {fmt(ini_n, 0)} al mes al principio a {fmt(fin_n, 0)} al mes al final del periodo ({\'+\' if fin_n >= ini_n else \'\'}{fmt(100 * (fin_n - ini_n) / ini_n, 0)}%).")');
      }
      if (hasTime) {
        p5.push("pico = tabla_hd.stack().idxmax()", "valle = tabla_hd.stack().idxmin()");
        p5.push('plural = lambda d: d.lower() if d.endswith("s") else d.lower() + "s"', 'hallazgos.append(f"La demanda se concentra los {plural(dias[int(pico[0])])} a las {int(pico[1])} h y es mínima los {plural(dias[int(valle[0])])} a las {int(valle[1])} h.")');
        p5.push('por_hora = df.groupby("hora").size()', 'horas_punta = por_hora.sort_values(ascending=False).index[:3].sort_values()');
        p5.push('recomendaciones.insert(0, f"Reforzar la capacidad (o aplicar precios dinámicos) en las horas punta ({\', \'.join(str(int(h)) + \' h\' for h in horas_punta)}), que es donde se forman las colas.")');
      }
      if (entity) {
        const by = moneyCol ? "dinero" : "registros";
        p5.push(`cuota_top = 100 * top10[${py(by)}].sum() / ranking_ent[${py(by)}].sum()`);
        p5.push(`hallazgos.append(f"Las 10 ${entity} con más ${moneyCol ? moneyCol : "registros"} son {', '.join(top10.index[::-1][:10].astype(str))}; suman el {fmt(cuota_top, 1)}% del total (la primera, {top10.index[-1]}, con {fmt(top10['${by}'].iloc[-1], 0)}).")`);
        p5.push(`hallazgos.append(f"Infrautilizadas: {', '.join(bajos.index[:5].astype(str))} tienen entre {int(bajos['registros'].min())} y {int(bajos['registros'].iloc[4] if len(bajos) > 4 else bajos['registros'].max())} registros, frente a una mediana de {fmt(ranking_ent['registros'].median(), 0)}.")`);
        p5.push(`recomendaciones.insert(0, f"Ampliar capacidad en las ${entity} que más generan ({', '.join(top10.index[::-1][:3].astype(str))}) y revisar o reubicar las infrautilizadas ({', '.join(bajos.index[:3].astype(str))}).")`);
      }
      if (pen) {
        p5.push(`hallazgos.append(f"Se acumulan {fmt(total_pen['minutos'] / 60, 0)} horas de ${pen.col}. Una penalización de {fmt(tarifa)} €/min a partir del minuto {umbral} afectaría a {fmt(total_pen['penalizados'], 0)} registros y generaría {fmt(total_pen['ingreso_extra'], 0)} € adicionales"`);
        p5.push(`                 + (f"; donde más pesa es en {impacto.index[0]} ({fmt(impacto['ingreso_extra'].iloc[0], 0)} €)." if len(impacto) > 1 else "."))`);
        p5.push(`recomendaciones.insert(0, f"Aplicar la penalización de {fmt(tarifa)} €/min a partir del minuto {umbral} de ${pen.col}: +{fmt(total_pen['ingreso_extra'], 0)} € y menos puntos bloqueados${penGroup ? ", empezando por {impacto.index[0]}" : ""}.")`);
      }
      if (eventDate) {
        p5.push(`por_anio = df[df[target] == 1].groupby(df[${py(eventDate)}].dt.year).size()`);
        p5.push(`altas_anio = df.groupby(df[${py(date)}].dt.year).size()`);
        p5.push(`hallazgos.append("${posNoun ? plural(posNoun).charAt(0).toUpperCase() + plural(posNoun).slice(1) : "Casos"} por año: " + ", ".join(f"{int(a)}: {fmt(n, 0)}" for a, n in por_anio.items()) + " (altas: " + ", ".join(f"{int(a)}: {fmt(n, 0)}" for a, n in altas_anio.items()) + ").")`);
      }
      if (feeCol) {
        p5.push(`cuota_perdida = df.loc[df[target] == 1, ${py(feeCol)}].sum()`);
        if (eventDate) p5.push(`ult_12 = df[(df[target] == 1) & (df[${py(eventDate)}] > df[${py(eventDate)}].max() - pd.DateOffset(months=12))][${py(feeCol)}].sum()`);
        p5.push(`hallazgos.append(f"Coste: ${posNoun ? (/(ción|sión|a)$/.test(posNoun) ? "las " : "los ") + plural(posNoun) : "los casos"} suman {fmt(cuota_perdida, 0)} € al mes de ${feeCol} que ya no se ingresa (unos {fmt(12 * cuota_perdida, 0)} € al año)"${eventDate ? ' + f"; solo las de los últimos 12 meses, {fmt(ult_12, 0)} € al mes ({fmt(12 * ult_12, 0)} € al año)."' : ' + "."'})`);
        p5.push(`recomendaciones.insert(0, f"Reducir ${posNoun ? (/(ción|sión|a)$/.test(posNoun) ? "las " : "los ") + plural(posNoun) : "los casos"} es la palanca de dinero: cada punto menos de tasa equivale a unos {fmt(cuota_perdida / (100 * df[target].mean()) * 12, 0)} € al año.")`);
      }
      if (hasModel && isClf) {
        p5.push("", "# factores: categorías con la tasa más alta respecto a la media");
        p5.push("factores = []", "media_obj = 100 * df[target].mean()", `for c in ${py(cats.filter((c) => !exclude.has(c) && col(c).nunique <= 15 && c !== target))}:`);
        p5.push("    tasa_c = 100 * df.groupby(c)[target].agg(['mean', 'size'])", "    tasa_c = tasa_c[tasa_c['size'] >= 0.01 * len(df) * 100]");
        p5.push("    if len(tasa_c):", "        v = tasa_c['mean'].idxmax()", "        factores.append((tasa_c.loc[v, 'mean'] / media_obj, c, v, tasa_c.loc[v, 'mean']))");
        p5.push("factores.sort(reverse=True)");
        p5.push(`if factores:`, `    hallazgos.append("Factores con más ${posNoun || "casos " + posTxt}: " + "; ".join(f"{c} = {v} ({fmt(t, 1)}% frente al {fmt(media_obj, 1)}% medio)" for _, c, v, t in factores[:4]) + ".")`);
        p5.push(`    recomendaciones.append(f"Revisar los casos con {factores[0][1]} = {factores[0][2]}: tienen ${posNoun ? "la tasa de " + posNoun : "la tasa"} más alta ({fmt(factores[0][3], 1)}%).")`);
      }
      const hip = o.hipotesis && target ? o.hipotesis : null;
      const hipVals = hip ? hip.valores.filter((v) => col(v.col) && !exclude.has(v.col)) : [];
      const hipCats = hip ? (hip.categoricas || []).filter((c) => col(c) && !exclude.has(c)) : [];
      const hipMotivos = hip ? [...new Set((hip.categoricas || []).concat(hip.valores.map((v) => v.col)))].filter((c) => col(c) && exclude.has(c) && isClf) : [];
      const hipNums = hip ? hip.numericas.filter((n) => col(n) && n !== target) : [];
      if (hip && (hipVals.length || hipNums.length || hipCats.length || hipMotivos.length)) {
        const K = isClf ? "100 * " : "";
        const u = isClf ? "%" : "";
        p5.push("", `hipotesis = ${py(hip.texto)}`, "hip_txt = []", "hip_corto = []", "cond_cat = cond_num = None", "", "");
        p5.push("def veredicto(a, b):", '    """Compara el grupo de la hipótesis con el resto. Entrada: los dos valores. Salida: texto."""',
          '    if a > 1.2 * b:', '        return "claramente más alto que el resto"', '    if a > 1.08 * b:', '        return "algo más alto que el resto"',
          '    if a < 0.8 * b:', '        return "claramente más bajo que el resto"', '    if a < 0.93 * b:', '        return "algo más bajo que el resto"', '    return "similar al resto (la diferencia es pequeña)"', "", "");
        for (const { col: c, val } of hipVals) {
          p5.push(`dentro = df[${py(c)}].astype(str) == ${py(val)}`, `a, b = ${K}df.loc[dentro, target].mean(), ${K}df.loc[~dentro, target].mean()`, "v = veredicto(a, b)");
          if (isClf) p5.push(`hip_txt.append(f"${val}: {fmt(a, 1)}% de ${posNoun || "casos " + posTxt} frente al {fmt(b, 1)}% del resto, y reúne el {fmt(100 * dentro[df[target] == 1].mean(), 0)}% de todos los casos → {v}.")`);
          else p5.push(`hip_txt.append(f"${val}: ${target} medio de {fmt(a)} frente a {fmt(b)} en el resto → {v}.")`);
          p5.push(`hip_corto.append(f"${val} {v.split(' (')[0]}")`, 'if v.startswith("claramente más alto") and cond_cat is None:', `    cond_cat, nombre_cat = dentro, ${py(val)}`);
        }
        for (const n of hipNums) {
          p5.push(`q1, q3 = df[${py(n)}].quantile([0.25, 0.75])`, `a, b = ${K}df.loc[df[${py(n)}] >= q3, target].mean(), ${K}df.loc[df[${py(n)}] <= q1, target].mean()`, "v = veredicto(a, b)");
          p5.push(`hip_txt.append(f"${n}: el 25% con valores más altos (≥ {fmt(q3, 0)}) ${isClf ? "tiene un {fmt(a, 1)}%" : "tiene " + target + " medio de {fmt(a)}"} frente al {fmt(b, 1)}${u} del 25% más bajo → {v}.")`);
          p5.push(`hip_corto.append(f"${n} {v.split(' (')[0]}")`, 'if v.startswith("claramente más alto") and cond_num is None:', `    cond_num, nombre_num, umbral_num = df[${py(n)}] >= q3, ${py(n)}, q3`);
        }
        for (const c of hipCats) {
          p5.push(`tasas = ${K}df.groupby(${py(c)})[target].mean().sort_values()`);
          p5.push(`base = [v for v in tasas.index if sin_tildes(str(v)).lower() in ("ninguna", "ninguno", "no", "sin", "none", "otro")]`);
          p5.push("if base:", `    dentro = df[${py(c)}] != base[0]`, `    a, b = ${K}df.loc[dentro, target].mean(), ${K}df.loc[~dentro, target].mean()`, "    v = veredicto(a, b)");
          p5.push(`    hip_txt.append(f"${c}: con algún valor distinto de «{base[0]}» {fmt(a, 1)}${u} frente a {fmt(b, 1)}${u} sin él → {v}. Por valores: " + ", ".join(f"{i} {fmt(x, 1)}${u}" for i, x in tasas.items()) + ".")`);
          p5.push('    if v.startswith("claramente más alto"):', `        recomendaciones.insert(1, f"Revisar ${c}: sin «{base[0]}» la tasa sube al {fmt(a, 1)}${u} frente al {fmt(b, 1)}${u}; reforzar el seguimiento de esos registros desde el principio.")`);
          p5.push("else:", "    v = veredicto(tasas.iloc[-1], tasas.iloc[0])");
          p5.push(`    hip_txt.append(f"${c}: va de {fmt(tasas.iloc[0], 1)}${u} ({tasas.index[0]}) a {fmt(tasas.iloc[-1], 1)}${u} ({tasas.index[-1]}).")`);
          p5.push(`hip_corto.append(f"${c} {v.split(' (')[0]}")`);
        }
        for (const c of hipMotivos) {
          p5.push(`motivos = df.loc[df[target] == 1, ${py(c)}].astype(str)`, 'motivos = motivos[~motivos.isin(["Desconocido", "nan", "None"])].value_counts(normalize=True)');
          p5.push(`n_motivos = len(df.loc[df[target] == 1, ${py(c)}].dropna())`);
          p5.push(`hip_txt.append(f"Motivos declarados (${c}, {fmt(n_motivos, 0)} respuestas): " + ", ".join(f"{i} {fmt(100 * x, 1)}%" for i, x in motivos.head(8).items()) + ".")`);
        }
        p5.push('resumen.insert(2, "Sobre las hipótesis del enunciado: " + "; ".join(hip_corto) + "." if hip_corto else "Las hipótesis del enunciado se comprueban abajo con datos.")');
        p5.push("if cond_cat is not None and cond_num is not None:", `    x = ${K}df.loc[cond_cat & cond_num, target].mean()`);
        p5.push(`    recomendaciones.insert(0, f"Centrar las medidas en {nombre_cat} con {nombre_num} alto (≥ {fmt(umbral_num, 0)}): ahí ${isClf ? tasaTxt + " llega al {fmt(x, 1)}%" : target + " medio es {fmt(x)}"}.")`);
      }
      p5.push('recomendaciones.append("Seguir los indicadores con el dashboard cada mes para comprobar si las acciones funcionan.")');
      // calidad
      p5.push("", "nulos_txt, calidad = [], []", "for d in decisiones:", '    if d.endswith("% nulos"):', '        nombre, pct = d.rsplit(": ", 1)',
        '        pct = float(pct.replace("% nulos", ""))', '        nulos_txt.append(f"{nombre} ({fmt(pct, 1)} %" + (", fuera del modelo)" if pct > 30 else ")"))',
        '    elif d.startswith("Filas"):', '        calidad.append("Filas: de " + d.split(": ")[1].replace(" -> ", " a ") + " tras la limpieza")', "    else:", '        calidad.append(d.replace(" -> ", ": "))',
        "if nulos_txt:", '    calidad.insert(0, "Valores nulos en " + ", ".join(nulos_txt) + ".")', "if not calidad:", '    calidad = ["No se han encontrado nulos, valores imposibles ni outliers extremos."]');
      if (catNull.length) p5.push(`calidad.append(${py("Nulos en variables categóricas (" + catNull.join(", ") + "): se rellenan con «Desconocido».")})`);
      if (hasModel && !o.aggregate) p5.push('calidad.append("Nulos en variables numéricas del modelo: se rellenan con la mediana; si una variable tiene más de un 30% de nulos se descarta.")');
      // dashboard
      p5.push("", "dash_txt = \"\"", 'if "app" in globals():');
      p5.push("    tipos = []", "    pendientes = [app.layout]", "    while pendientes:", "        c = pendientes.pop()", "        tipos.append(type(c).__name__)");
      p5.push('        hijos = getattr(c, "children", None)', "        if isinstance(hijos, (list, tuple)):", "            pendientes.extend(hijos)", '        elif hasattr(hijos, "children"):', "            pendientes.append(hijos)");
      p5.push('    nombres = {"Dropdown": ("desplegable", "desplegables"), "RangeSlider": ("slider de rango", "sliders de rango"), "Slider": ("slider", "sliders"),',
        '               "Checklist": ("grupo de casillas", "grupos de casillas"), "RadioItems": ("grupo de botones de opción", "grupos de botones de opción"),',
        '               "DatePickerRange": ("selector de fechas", "selectores de fechas")}');
      p5.push("    cuenta = {t: tipos.count(t) for t in nombres if t in tipos}");
      p5.push('    controles = ", ".join(f"{n} {nombres[t][1 if n > 1 else 0]}" for t, n in cuenta.items())');
      p5.push('    dash_txt = (f"El dashboard reúne {tipos.count(\'Graph\')} gráficos y {sum(cuenta.values())} controles interactivos ({controles}). "');
      p5.push('                "Al cambiar un filtro, los callbacks actualizan los gráficos, así que se puede comparar grupos y periodos sin tocar el código.")');
      // html
      // gráficos clave (el resto va al anexo)
      const reglas = [];
      if (group) reglas.push(`lambda t: "por ${group.toLowerCase()}" in t and " y " not in t`);
      if (date) reglas.push(`lambda t: "evolución" in t${moneyCol ? ` and "${moneyCol.toLowerCase()}" not in t` : ""}`);
      if (doCluster) reglas.push('lambda t: "perfil medio" in t');
      if (date && moneyCol && moneyCol !== target) reglas.push(`lambda t: "evolución mensual de ${moneyCol.toLowerCase()}" in t`);
      if (group2) reglas.push(`lambda t: "por ${group2.toLowerCase()}" in t`);
      if (latCol && lonCol) reglas.unshift('lambda t: t.startswith("mapa")');
      if (hasTime) reglas.push('lambda t: "hora y día" in t');
      if (entity) reglas.push('lambda t: t.startswith("top 10")');
      if (pen) reglas.unshift('lambda t: t.startswith("penalización")');
      if (eventDate) {
        const i = reglas.findIndex((r) => r.includes('"evolución" in t'));
        if (i >= 0) reglas.splice(i, 1);
        reglas.unshift('lambda t: t.startswith("altas y")');
        if (feeCol) reglas.splice(1, 0, 'lambda t: "perdido por" in t');
      }
      p5.push("", H("Elegir los gráficos clave (el resto va al anexo)"));
      p5.push(reglas.length ? "reglas = [\n    " + reglas.join(",\n    ") + ",\n]" : "reglas = []");
      p5.push("titulos = [(f.layout.title.text or \"\").lower() for f in figuras]", "claves = []", "for regla in reglas:");
      p5.push("    for i, t in enumerate(titulos):", "        if i not in claves and regla(t):", "            claves.append(i)", "            break");
      p5.push(`poco_utiles = ("nulos", "distribución de", "correlaciones", "relacionadas", "número de clusters", "pca"${eventDate ? ', "evolución mensual"' : ""})`);
      p5.push("for i, t in enumerate(titulos):", "    if len(claves) >= 6:", "        break", "    if i not in claves and not any(p in t for p in poco_utiles):", "        claves.append(i)");
      p5.push("claves = sorted(claves[:6])", "anexo = [f for i, f in enumerate(figuras) if i not in claves]");
      if (hasModel) {
        p5.push("titulos_m = [(f.layout.title.text or \"\").lower() for f in figuras_modelo]");
        p5.push('pesos_titulo = "coeficientes" if mejor in modelos_lineales and "coef_df" in globals() else "importancia"');
        p5.push('claves_m = [i for i, t in enumerate(titulos_m) if t.startswith(pesos_titulo) or "confusión" in t or "reales vs predichos" in t]');
        p5.push("anexo += [f for i, f in enumerate(figuras_modelo) if i not in claves_m]");
      }
      p5.push("", H("Montar el informe"));
      p5.push("h = [CABECERA.replace(\"__PLOTLY__\", get_plotlyjs())]");
      p5.push('h.append(f"<h1 contenteditable=\'true\'>{escape(titulo_informe)}</h1><p class=\'autor\' contenteditable=\'true\'>{autor}</p>")');
      p5.push('h.append("<h2>1. Resumen ejecutivo</h2>" + parrafo(" ".join(resumen)))');
      p5.push('if hallazgos:', '    h.append("<h3>Hallazgos clave</h3>" + lista(hallazgos))');
      p5.push('h.append("<h2>2. Preguntas de negocio</h2>" + lista(preguntas))');
      if (hip && (hipVals.length || hipNums.length)) p5.push('h.append("<h3>Hipótesis del enunciado</h3>" + parrafo("«" + hipotesis + "»") + lista(hip_txt))');
      p5.push('h.append("<h2>3. Dashboard</h2><div class=\'captura\' contenteditable=\'true\'></div>" + parrafo(dash_txt or "Describe aquí qué permite filtrar el dashboard."))');
      p5.push('h.append("<h2>4. Análisis exploratorio</h2>" + parrafo(orden_graficos))');
      p5.push('h.append("<h3>Calidad del dato</h3>" + lista(calidad))');
      p5.push("n = 0", "for i in claves:", "    n += 1", "    h.append(tarjeta(figuras[i], n))");
      if (doCluster) p5.push('h.append("<h3>Segmentos (K-Means)</h3>" + lista(segmentos))');
      if (hasModel) {
        p5.push('h.append("<h2>5. Modelo predictivo</h2>" + parrafo(" ".join(texto_modelo)))');
        p5.push('h.append(comparacion.to_html(index=False, border=0, classes="tabla"))');
        p5.push("for i in claves_m:", "    n += 1", "    h.append(tarjeta(figuras_modelo[i], n))");
      }
      p5.push(`h.append("<h2>${hasModel ? 6 : 5}. Recomendaciones (por orden de prioridad)</h2>" + lista(recomendaciones, numerada=True))`);
      p5.push(`h.append("<div class='anexo'><h2>Anexo: otros gráficos <button class='quitar-anexo' onclick='this.closest(\\".anexo\\").remove()'>Quitar todo el anexo</button></h2>"`);
      p5.push('         + parrafo("Gráficos de apoyo. Si el informe debe ocupar 2 páginas, quita el anexo o pasa aquí arriba el que necesites."))');
      p5.push("for f in anexo:", "    n += 1", "    h.append(tarjeta(f, n))");
      if (hasModel) {
        if (treeModels.length) {
          const tv = treeModels[0] === "rf" ? "rf.estimators_[0]" : "arbol";
          p5.push("", "plt.figure(figsize=(16, 6))");
          p5.push(`plot_tree(${tv}, max_depth=2, feature_names=X.columns.tolist(), filled=True, rounded=True, impurity=False,${isClf ? ' class_names=["0", "1"], proportion=True,' : ""} fontsize=9)`);
          p5.push("buf = io.BytesIO()", 'plt.savefig(buf, format="png", dpi=110, bbox_inches="tight")', "plt.close()");
          p5.push(`nodos = ${tv}.tree_`, "raiz = X.columns[nodos.feature[0]]", "umbral = nodos.threshold[0]");
          if (isClf) {
            p5.push("izq = nodos.value[nodos.children_left[0]][0]", "der = nodos.value[nodos.children_right[0]][0]");
            p5.push(`regla_arbol = (f"La primera división del árbol usa {raiz}: si {raiz} <= {fmt(umbral)}, ${posNoun ? "la tasa de " + posNoun + " es del" : "el"} {fmt(100 * izq[1] / izq.sum(), 1)}%${posNoun ? "" : " son " + posTxt}; "`);
            p5.push(`               f"si es mayor, el {fmt(100 * der[1] / der.sum(), 1)}%. Es la variable que mejor separa los casos al principio.")`);
          } else {
            p5.push("izq = nodos.value[nodos.children_left[0]][0][0]", "der = nodos.value[nodos.children_right[0]][0][0]");
            p5.push(`regla_arbol = (f"La primera división del árbol usa {raiz}: si {raiz} <= {fmt(umbral)}, ${target} medio = {fmt(izq)}; "`);
            p5.push(`               f"si es mayor, {fmt(der)}. Es la variable que mejor separa los casos al principio.")`);
          }
          p5.push(`h.append("<div class='graf ancho'><button class='quitar' onclick='this.parentNode.remove()'>Quitar</button><h3>${treeModels[0] === "rf" ? "Primeros niveles de un árbol del Random Forest" : "Primeros niveles del árbol de decisión"}</h3>"`);
          p5.push('         f"<img src=\'data:image/png;base64,{base64.b64encode(buf.getvalue()).decode()}\' style=\'width:100%\'>" + parrafo(regla_arbol) + "</div>")');
        }
      }
      p5.push('h.append("</div>")');
      p5.push('h.append("</body></html>")');
      p5.push("", `ruta = Path(${py("informe_" + fileStem + ".html")}).resolve()`);
      p5.push('ruta.write_text("".join(h), encoding="utf-8")');
      p5.push('print("Informe guardado en:", ruta)');
      p5.push("webbrowser.open(ruta.as_uri())");
      blocks.push({ id: "p5", title: "Pregunta — Informe (ejecútalo al final; se abre en el navegador → Ctrl+P → PDF)", code: p5.join("\n") });
    }
    return blocks;
  }

  function fcatNeeded(o, cats, exclude, col) {
    return !o.aggregate && cats.some((c) => !exclude.has(c) && col(c).nunique <= 15);
  }

  function m2treeTitle(m) {
    return m === "rf" ? "Principio de uno de los árboles del Random Forest" : "Principio del árbol de decisión";
  }

  // ---------- Esquema de informe ----------
  function reportOutline(prof, o, enun, blocks) {
    const nF = blocks[0].nFigs;
    const L = [];
    const models = o.models || [];
    L.push("INFORME — " + (o.target ? "Análisis de " + o.target : "Análisis de " + prof.fileName));
    L.push("Nombre y apellidos: Javier Muñoz Magro");
    L.push("");
    L.push("1. RESUMEN EJECUTIVO (5-6 líneas)");
    L.push("   - Objetivo del análisis (contexto del enunciado).");
    L.push("   - 3 hallazgos principales con cifras (usa el bloque «Cifras clave»).");
    if (models.length) L.push("   - Modelo elegido y su métrica principal (" + (o.task === "clasificacion" ? "accuracy / ROC AUC" : "R² / MAE") + ").");
    L.push("   - Recomendación más importante.");
    L.push("");
    L.push("2. PREGUNTAS QUE SE RESPONDEN");
    ((enun && enun.preguntas.length) ? enun.preguntas : ["¿Cómo se distribuye la variable principal?", "¿Qué grupos destacan?", "¿Qué variables se relacionan más con el objetivo?"]).forEach((q) => L.push("   - " + q));
    L.push("");
    L.push("3. DASHBOARD (captura + 2-3 líneas de qué permite filtrar y qué se ve)");
    L.push("");
    L.push("4. ANÁLISIS EXPLORATORIO — por cada gráfico: título + 2-3 líneas con la conclusión y una cifra");
    for (let i = 1; i <= nF; i++) L.push(`   Gráfico ${i}: …`);
    if (models.length) {
      L.push("");
      L.push("5. MODELO");
      L.push("   - Qué predice y con qué variables. Variables excluidas por fuga de información y por qué.");
      L.push("   - Tabla de métricas (train/test)" + (models.length > 1 ? " y comparación de los modelos → elegir el mejor." : "."));
      L.push("   - Gráfico de coeficientes/importancias + tabla con la lectura de las 5-6 variables principales.");
      if (models.includes("rf") || models.includes("arbol")) L.push("   - Dibujo del árbol: explicar 1-2 reglas que se leen en él.");
      L.push("   - Limitaciones (asociación ≠ causalidad, pocos datos, variables correlacionadas…).");
    }
    L.push("");
    L.push((models.length ? "6" : "5") + ". RECOMENDACIONES ACCIONABLES (4-6 puntos, cada una ligada a un dato)");
    L.push("");
    L.push("Formato: Arial 11, títulos en negro y negrita. Entregar en PDF." + (enun && enun.plantilla ? " Usar la plantilla .docx del enunciado." : ""));
    return L.join("\n");
  }

  // decodifica el fichero: UTF-8 y, si falla, Windows-1252 (latin-1)
  function decodeBytes(buf) {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder("windows-1252").decode(buf); }
  }

  const PY_HELPERS = "\n\ndef fmt(x, dec=2):\n    \"\"\"Número con formato español. Entrada: número y decimales. Salida: texto.\"\"\"\n    try:\n        if float(x) == int(float(x)) and abs(float(x)) >= 10:\n            dec = 0\n        return f\"{float(x):,.{dec}f}\".replace(\",\", \"_\").replace(\".\", \",\").replace(\"_\", \".\")\n    except (TypeError, ValueError):\n        return str(x)\n\n\ndef etiqueta(v):\n    \"\"\"Texto corto para una etiqueta del gráfico. Entrada: valor. Salida: texto.\"\"\"\n    if isinstance(v, (pd.Timestamp, np.datetime64)) or hasattr(v, \"strftime\"):\n        return pd.Timestamp(v).strftime(\"%m/%Y\")\n    if isinstance(v, (float, np.floating)):\n        return fmt(v)\n    return str(v)\n\n\ndef describir(fig):\n    \"\"\"Lectura automática de un gráfico. Entrada: figura de plotly. Salida: frase.\"\"\"\n    titulo = (fig.layout.title.text or \"\").lower()\n    trazas = list(fig.data)\n    t = trazas[0]\n    if t.type == \"table\":\n        columnas = list(t.cells.values)\n        cab = list(t.header.values)\n        filas = [i for i, n in enumerate(columnas[0]) if str(n) != \"TOTAL\"]\n        valores = pd.to_numeric(pd.Series([columnas[-1][i] for i in filas]), errors=\"coerce\")\n        if valores.notna().any():\n            i = filas[int(valores.idxmax())]\n            total = [str(v) for n, v in zip(columnas[0], columnas[-1]) if str(n) == \"TOTAL\"]\n            return f\"{cab[-1]}: el mayor es {columnas[0][i]} ({fmt(valores.max())})\" + (f\" y el total es {fmt(total[0])}.\" if total else \".\")\n    if t.type in (\"scattermap\", \"scattermapbox\"):\n        tam = pd.to_numeric(pd.Series(list(t.marker.size)), errors=\"coerce\")\n        nombres = list(t.text)\n        orden = tam.sort_values(ascending=False).index[:3]\n        return \"Los puntos más grandes del mapa son \" + \", \".join(str(nombres[i]) for i in orden) + \".\"\n    if \"número de clusters\" in titulo:\n        return f\"El método del codo y el silhouette se usan para elegir el número de grupos; se toma k = {globals().get('k', '?')}.\"\n    if \"reales vs predichos\" in titulo:\n        return \"Cuanto más cerca están los puntos de la diagonal, mejor predice el modelo.\"\n    lineas = [tr for tr in trazas if tr.type == \"scatter\" and \"lines\" in (tr.mode or \"\") and tr.x is not None and len(tr.x) >= 3]\n    if len(lineas) > 2:\n        series = {}\n        for tr in lineas:\n            s = pd.to_numeric(pd.Series(list(tr.y)), errors=\"coerce\").dropna()\n            if len(s) >= 2 and s.iloc[0]:\n                series[str(tr.name)] = (s.mean(), 100 * (s.iloc[-1] - s.iloc[0]) / abs(s.iloc[0]))\n        if series:\n            alto = max(series, key=lambda k: series[k][0])\n            bajo = min(series, key=lambda k: series[k][0])\n            crece = max(series, key=lambda k: series[k][1])\n            return (f\"La serie más alta es {alto} (media {fmt(series[alto][0])}) y la más baja {bajo} (media {fmt(series[bajo][0])}). \"\n                    f\"La que más crece de principio a fin es {crece} ({fmt(series[crece][1], 1)}%).\")\n    if \"acumulad\" in titulo and lineas:\n        s = pd.to_numeric(pd.Series(list(lineas[0].y)), errors=\"coerce\").dropna()\n        return f\"Al final del periodo el acumulado llega a {fmt(s.iloc[-1], 0)}; la mitad se alcanza en {etiqueta(list(lineas[0].x)[int((s >= s.iloc[-1] / 2).idxmax())])}.\"\n    if len(lineas) == 2:\n        partes = []\n        for tr in lineas:\n            s = pd.Series(pd.to_numeric(pd.Series(list(tr.y)), errors=\"coerce\").values, index=list(tr.x)).dropna()\n            partes.append(f\"{tr.name}: de {fmt(s.iloc[0], 0)} a {fmt(s.iloc[-1], 0)} (máximo {fmt(s.max(), 0)} en {etiqueta(s.idxmax())})\")\n        return \"; \".join(partes) + \".\"\n    if lineas:\n        tr = lineas[0]\n        s = pd.Series(pd.to_numeric(pd.Series(list(tr.y)), errors=\"coerce\").values, index=list(tr.x)).dropna()\n        ini, fin = s.iloc[0], s.iloc[-1]\n        cambio = f\" ({'+' if fin >= ini else ''}{fmt(100 * (fin - ini) / abs(ini), 1)}%)\" if ini else \"\"\n        nombre = f\"{tr.name}: \" if tr.name else \"\"\n        return (f\"{nombre}entre {etiqueta(s.index[0])} y {etiqueta(s.index[-1])} pasa de {fmt(ini)} a {fmt(fin)}{cambio}. \"\n                f\"Máximo: {fmt(s.max())} en {etiqueta(s.idxmax())}; mínimo: {fmt(s.min())} en {etiqueta(s.idxmin())}.\")\n    if t.type == \"heatmap\":\n        z = np.array(t.z, dtype=float)\n        xs, ys = [str(a) for a in t.x], [str(a) for a in t.y]\n        if \"confusión\" in titulo:\n            return (f\"De {int(z.sum())} casos de test acierta {int(np.trace(z))} ({fmt(100 * np.trace(z) / z.sum(), 1)}%). \"\n                    f\"Falsos negativos: {int(z[1, 0])}; falsos positivos: {int(z[0, 1])}.\")\n        if xs == ys:\n            m = z.copy()\n            np.fill_diagonal(m, np.nan)\n            i, j = np.unravel_index(np.nanargmax(np.abs(m)), m.shape)\n            return f\"La relación más fuerte es entre {xs[j]} y {ys[i]} (r = {fmt(m[i, j])}).\"\n        if \"cluster\" not in titulo:\n            i, j = np.unravel_index(np.nanargmax(z), z.shape)\n            return f\"El valor más alto está en {ys[i]} / {xs[j]} ({fmt(z[i, j])}) y el más bajo en {ys[np.unravel_index(np.nanargmin(z), z.shape)[0]]} / {xs[np.unravel_index(np.nanargmin(z), z.shape)[1]]} ({fmt(np.nanmin(z))}).\"\n        frases = []\n        for fila, nombre in zip(z, ys):\n            j = int(np.nanargmax(np.abs(fila)))\n            frases.append(f\"{nombre}: destaca por {xs[j]} {'alto' if fila[j] > 0 else 'bajo'}\")\n        return \"; \".join(frases[:6]) + \".\"\n    if t.type == \"bar\":\n        h = t.orientation == \"h\"\n        if \"coeficientes\" in titulo:\n            s = pd.Series(np.array(t.x, dtype=float), index=list(t.y)).sort_values()\n            sube = \", \".join(s[s > 0].index[::-1][:3]) or \"ninguna\"\n            baja = \", \".join(s[s < 0].index[:3]) or \"ninguna\"\n            return f\"Las variables que más aumentan {objetivo} son {sube}; las que más lo reducen, {baja}.\"\n        if \"importancia\" in titulo:\n            s = pd.Series(np.array(t.x, dtype=float), index=list(t.y)).sort_values(ascending=False)\n            return f\"Las variables que más pesan en el modelo son {', '.join(s.index[:3])}.\"\n        if \"nulos\" in titulo:\n            s = pd.Series(np.array(t.x, dtype=float), index=list(t.y)).sort_values(ascending=False)\n            return f\"La columna con más nulos es {s.index[0]} ({fmt(s.iloc[0], 1)}%).\"\n        filas = []\n        for tr in trazas:\n            if tr.type != \"bar\":\n                continue\n            hh = tr.orientation == \"h\"\n            valores = pd.to_numeric(pd.Series(list(tr.x if hh else tr.y)), errors=\"coerce\")\n            for v, eti in zip(valores, list(tr.y if hh else tr.x)):\n                if pd.notna(v):\n                    filas.append((v, etiqueta(eti) + (f\" ({tr.name})\" if tr.name and len(trazas) > 1 else \"\")))\n        filas.sort(key=lambda f: f[0])\n        if len(filas) >= 2:\n            return f\"El valor más alto es {filas[-1][1]} ({fmt(filas[-1][0])}) y el más bajo {filas[0][1]} ({fmt(filas[0][0])}).\"\n    if \"(tamaño\" in titulo and t.type == \"scatter\":\n        d = pd.DataFrame({\"x\": pd.to_numeric(pd.Series(list(t.x)), errors=\"coerce\"), \"y\": pd.to_numeric(pd.Series(list(t.y)), errors=\"coerce\"), \"n\": list(t.text)})\n        return (f\"{d.loc[d['x'].idxmax(), 'n']} tiene el valor más alto en el eje horizontal ({fmt(d['x'].max(), 1)}) y {d.loc[d['x'].idxmin(), 'n']} el más bajo ({fmt(d['x'].min(), 1)}); \"\n                f\"{d.loc[d['y'].idxmax(), 'n']} es el de mayor valor medio en el eje vertical ({fmt(d['y'].max())}).\")\n    if t.type == \"scatter\":\n        if len(trazas) > 1:\n            return \"Se distinguen \" + str(len(trazas)) + \" grupos: \" + \", \".join(f\"{tr.name} ({len(tr.x)} puntos)\" for tr in trazas) + \".\"\n        x = pd.to_numeric(pd.Series(list(t.x)), errors=\"coerce\")\n        y = pd.to_numeric(pd.Series(list(t.y)), errors=\"coerce\")\n        if y.isna().all() and x.notna().any():\n            nombres = list(t.y)\n            return f\"El valor más bajo es {nombres[int(x.idxmin())]} ({fmt(x.min())}) y el más alto {nombres[int(x.idxmax())]} ({fmt(x.max())}).\"\n        r = x.corr(y)\n        if pd.notna(r):\n            fuerza = \"fuerte\" if abs(r) > 0.6 else \"moderada\" if abs(r) > 0.3 else \"débil\"\n            return f\"La relación es {fuerza} y {'positiva' if r > 0 else 'negativa'} (r = {fmt(r)}).\"\n    if t.type == \"histogram\":\n        medianas = {}\n        for tr in trazas:\n            valores = pd.Series(list(tr.x if tr.x is not None else tr.y))\n            numeros = pd.to_numeric(valores, errors=\"coerce\").dropna()\n            if len(numeros) == 0:\n                frec = valores.value_counts(normalize=True)\n                return f\"La categoría más frecuente es {frec.index[0]} ({fmt(100 * frec.iloc[0], 1)}%).\"\n            medianas[tr.name or \"datos\"] = numeros\n        if len(medianas) == 1:\n            v = list(medianas.values())[0]\n            return f\"La mediana es {fmt(v.median())} y la mitad central de los datos está entre {fmt(v.quantile(0.25))} y {fmt(v.quantile(0.75))}.\"\n        return \"Mediana por grupo: \" + \"; \".join(f\"{n}: {fmt(v.median())}\" for n, v in medianas.items()) + \".\"\n    if t.type in (\"box\", \"violin\"):\n        med = {}\n        for tr in trazas:\n            h = tr.orientation == \"h\" or (tr.y is None and tr.x is not None)\n            valores = pd.to_numeric(pd.Series(list(tr.x if h else tr.y)), errors=\"coerce\")\n            grupos = tr.y if h else tr.x\n            if grupos is not None and len(trazas) == 1:\n                med.update(valores.groupby([etiqueta(g) for g in grupos]).median().to_dict())\n            else:\n                med[tr.name or \"datos\"] = valores.median()\n        s = pd.Series(med).dropna().sort_values()\n        if len(s) >= 2:\n            return f\"La mediana más alta es la de {s.index[-1]} ({fmt(s.iloc[-1])}) y la más baja la de {s.index[0]} ({fmt(s.iloc[0])}).\"\n        if len(s) == 1:\n            return f\"La mediana es {fmt(s.iloc[0])}.\"\n    if t.type == \"pie\":\n        s = pd.Series(np.array(t.values, dtype=float), index=list(t.labels))\n        return f\"La parte más grande es {s.idxmax()} ({fmt(100 * s.max() / s.sum(), 1)}%).\"\n    return \"\"\n\n\ndef parrafo(texto):\n    \"\"\"Párrafo editable. Entrada: texto. Salida: html.\"\"\"\n    return f\"<p contenteditable='true'>{escape(texto)}</p>\"\n\n\ndef lista(elementos, numerada=False):\n    \"\"\"Lista editable. Entrada: lista de textos y si va numerada. Salida: html.\"\"\"\n    etiqueta_html = \"ol\" if numerada else \"ul\"\n    return f\"<{etiqueta_html} contenteditable='true'>\" + \"\".join(f\"<li>{escape(str(e))}</li>\" for e in elementos) + f\"</{etiqueta_html}>\"\n\n\ndef tarjeta(fig, n):\n    \"\"\"Gráfico reducido con su título y su lectura. Entrada: figura y número. Salida: html.\"\"\"\n    f = go.Figure(fig)\n    titulo = f.layout.title.text or \"\"\n    datos = f.to_plotly_json()[\"layout\"]\n    ancho = (\"xaxis2\" in datos or any(tr.type == \"heatmap\" and tr.x is not None and len(tr.x) > 6 for tr in f.data)\n             or sum(tr.type == \"bar\" for tr in f.data) >= 4 or any(tr.type == \"bar\" and tr.x is not None and len(tr.x) > 40 for tr in f.data))\n    f.update_layout(title=None, width=690 if ancho else 340, height=300 if ancho else 270, margin=dict(l=45, r=15, t=25 if \"xaxis2\" in datos else 15, b=40),\n                    font=dict(size=9), legend=dict(font=dict(size=8)))\n    f.update_traces(textposition=\"auto\", selector=dict(type=\"bar\"))\n    for tr in f.data:\n        if tr.type == \"bar\" and tr.x is not None and len(tr.x) > 8:\n            tr.text = None\n    try:\n        frase = describir(fig) or \"Escribe aquí la conclusión de este gráfico.\"\n    except Exception:\n        frase = \"Escribe aquí la conclusión de este gráfico.\"\n    grafico = pio.to_html(f, full_html=False, include_plotlyjs=False, config={\"staticPlot\": True})\n    return (f\"<div class='graf{' ancho' if ancho else ''}'><button class='quitar' onclick='this.parentNode.remove()'>Quitar</button>\"\n            f\"<h3 contenteditable='true'>Gráfico {n}. {escape(titulo)}</h3>{grafico}{parrafo(frase)}</div>\")\n\n\nCABECERA = \"\"\"<!DOCTYPE html><html lang=\"es\"><head><meta charset=\"utf-8\"><title>Informe</title>\n<script>__PLOTLY__</script>\n<style>\n@page { size: A4; margin: 1.5cm; }\nbody { font-family: Arial, sans-serif; font-size: 11pt; color: #000; max-width: 720px; margin: 20px auto; line-height: 1.35; }\nh1 { font-size: 17pt; font-weight: bold; color: #000; margin: 0; }\nh2 { font-size: 13pt; font-weight: bold; color: #000; margin: 16px 0 6px; border-bottom: 1px solid #000; }\nh3 { font-size: 10pt; font-weight: bold; color: #000; margin: 4px 0; }\n.autor { margin: 2px 0 10px; }\np, li { margin: 4px 0; }\n.graf { display: inline-block; width: 49%; vertical-align: top; break-inside: avoid; position: relative; }\n.graf.ancho { width: 100%; }\n.graf p { font-size: 9.5pt; }\n.captura { min-height: 150px; border: 2px dashed #999; padding: 4px; }\n.captura:empty:before { content: \"Haz clic aquí y pega la captura del dashboard (Ctrl+V)\"; color: #777; }\n.captura img { max-width: 100%; }\ntable.tabla { border-collapse: collapse; font-size: 9pt; margin: 6px 0; }\ntable.tabla th, table.tabla td { border: 1px solid #999; padding: 2px 6px; text-align: center; }\n[contenteditable]:hover { outline: 1px dashed #aaa; }\n.ayuda { background: #fff6d6; border: 1px solid #e0c060; padding: 8px 12px; font-size: 10pt; margin-bottom: 14px; }\n.quitar { position: absolute; right: 0; top: 0; font-size: 8pt; cursor: pointer; }\n.anexo { break-before: page; }\n.quitar-anexo { font-size: 9pt; font-weight: normal; margin-left: 10px; cursor: pointer; }\n@media print { .ayuda, .quitar, .quitar-anexo { display: none; } [contenteditable]:hover { outline: none; } .captura { border: none; } .captura:empty { display: none; } }\n</style></head><body>\n<div class=\"ayuda\"><b>Cómo terminarlo:</b> haz clic en cualquier texto para cambiarlo. Captura el dashboard con <b>Win + Shift + S</b>,\nhaz clic en el recuadro punteado y pega con <b>Ctrl + V</b>. Arriba van los gráficos clave; el resto está en el anexo del final. Con «Quitar» eliminas lo que sobre.\nAl acabar: <b>Ctrl + P → Guardar como PDF</b> (en «Más opciones» activa «Gráficos de fondo»). Si recargas la página se pierden los cambios.</div>\n\"\"\"";

  const api = { decodeBytes, parseCSV, profile, parseEnunciado, suggest, generate, reportOutline, correlations, leakage, modelsFor, defaultPositive, MODEL_INFO };
  root.DAVD = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
