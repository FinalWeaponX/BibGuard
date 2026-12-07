const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const safeUrl = u => /^https?:\/\//i.test(u) ? u : "#";

const brand = document.querySelector(".brand");
const letters = [...brand.querySelector(".wordmark").children];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function stopLetterDance() {
  letters.forEach(letter => letter.getAnimations().forEach(animation => animation.cancel()));
}

brand.addEventListener("click", event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches) return;
  stopLetterDance();
  letters.forEach((letter, index) => {
    const lean = index % 2 === 0 ? 12 : -12;
    letter.animate([
      { offset: 0, transform: "none", easing: "ease-in" },
      { offset: .12, transform: "translateY(.06em) scale(1.06,.91)", easing: "ease-out" },
      { offset: .34, transform: `translateY(-.39em) rotate(${lean}deg)`, easing: "ease-in" },
      { offset: .53, transform: "translateY(.04em) scale(1.06,.94)", easing: "ease-out" },
      { offset: .73, transform: `translateY(-.22em) rotate(${-lean}deg)`, easing: "ease-in" },
      { offset: .89, transform: "translateY(.03em) scale(1.03,.97)", easing: "ease-out" },
      { offset: 1, transform: "none" }
    ], { duration: 880, delay: index * 60 });
  });
});

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) stopLetterDance();
});

const themes = [...document.querySelectorAll('input[name="palette"]')];
const themeStorage = "bibguard.appearance.palette";

function useTheme(choice) {
  choice.checked = true;
  document.documentElement.dataset.palette = choice.value;
  const name = choice.labels[0].querySelector(".theme-label").textContent;
  $("theme-name").textContent = name;
  $("appearance").setAttribute("aria-label", "Change color theme, " + name);
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.documentElement).getPropertyValue("--deep").trim();
}

let savedPalette;
try { savedPalette = localStorage.getItem(themeStorage); } catch {}
useTheme(themes.find(choice => choice.value === savedPalette) || themes[0]);
themes.forEach(choice => choice.addEventListener("change", () => {
  useTheme(choice);
  try { localStorage.setItem(themeStorage, choice.value); } catch {}
}));
$("themes").addEventListener("toggle", event => {
  if (event.newState === "open") themes.find(choice => choice.checked).focus();
});

const infoRoutes = {
  "#how": "guide-sheet", "#faq": "guide-sheet", "#beta-info": "guide-sheet",
  "#feedback": "feedback-sheet"
};

function clearSheetRoute(dialog) {
  if (infoRoutes[location.hash] === dialog.id) history.replaceState(null, "", "#tool");
}

function closeSheet(dialog) {
  clearSheetRoute(dialog);
  dialog.close();
}

function showSheet(id) {
  const target = $(id);
  const current = document.querySelector("dialog[open]");
  if (current === target) return;
  if (current) closeSheet(current);
  target.showModal();
}

document.querySelectorAll("[data-sheet]").forEach(button => {
  button.addEventListener("click", () => showSheet(button.dataset.sheet));
});
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelector("[data-dismiss]").onclick = () => closeSheet(dialog);
  dialog.addEventListener("cancel", () => clearSheetRoute(dialog));
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) closeSheet(dialog);
  });
  dialog.addEventListener("close", () => {
    const returning = {"check-sheet": "view-check", "search-sheet": "view-search"}[dialog.id];
    if (returning && !document.querySelector("dialog[open]") && $(returning).getClientRects().length) {
      $(returning).focus({preventScroll: true});
    }
  });
});

function openLinkedSheet(hash) {
  if (!infoRoutes[hash]) return;
  showSheet(infoRoutes[hash]);
  if (hash === "#beta-info") $("beta-info").open = true;
  if (hash === "#faq" || hash === "#how" || hash === "#beta-info") {
    $(hash.slice(1)).scrollIntoView({block: "nearest"});
  }
}
document.querySelectorAll('a[href^="#"]').forEach(link => {
  if (!infoRoutes[link.hash]) return;
  link.addEventListener("click", event => {
    event.preventDefault();
    openLinkedSheet(link.hash);
  });
});
window.addEventListener("hashchange", () => openLinkedSheet(location.hash));
openLinkedSheet(location.hash);

function presentResults(buttonId, panelId) {
  const button = $(buttonId);
  button.hidden = false;
  if (!$(panelId).hidden && !document.querySelector("dialog[open]") &&
      !$("themes").matches(":popover-open")) {
    showSheet(button.dataset.sheet);
  }
}

let files = [], data = null, filter = "all";

const tabs = [...document.querySelectorAll('[role="tab"]')];

function selectTab(active) {
  const searching = active.id === "t3";
  $("page-title").textContent = searching ? "Paper search" : "Reference checker";
  $("intro-copy").textContent = searching ? "Find a publisher record and copy its citation from Crossref."
    : "Verify citations against Crossref records.";
  tabs.forEach(button => {
    const selected = button === active;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    $(button.getAttribute("aria-controls")).hidden = !selected;
  });
}

tabs.forEach((button, index) => {
  button.onclick = () => selectTab(button);
  button.onkeydown = event => {
    const target = {
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectTab(tabs[target]);
    tabs[target].focus();
  };
});

const BETA_FILE_LIMIT = 4;
const BETA_USAGE_KEY = "bibguard.beta.filesUsed";

function betaChecksLeft() {
  const used = Number(localStorage.getItem(BETA_USAGE_KEY)) || 0;
  return Math.max(0, BETA_FILE_LIMIT - used);
}

function updateBetaLimit() {
  const left = betaChecksLeft();
  $("who").textContent = `${left} ${left === 1 ? "check" : "checks"} left`;
  $("file").disabled = left === 0;
  $("run").disabled = left === 0;

  $("beta-limit-message").hidden = left !== 0;
}

function setFiles(list) {
  files = [...list].slice(0, 3);
  $("file").value = "";
  $("flist").replaceChildren(...files.map((file, index) => {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = file.name + " ×";
    remove.setAttribute("aria-label", "Remove " + file.name);
    remove.onclick = () => {
      setFiles(files.filter((_, i) => i !== index));
      ($("flist").children[index] || $("flist").lastElementChild || $("file")).focus();
    };
    return remove;
  }));
  say("m1", list.length > 3 ? "Only the first three files were selected." : "");
}

$("file").onchange = e => setFiles([...e.target.files]);

["dragover", "dragenter"].forEach(ev => {
  $("drop").addEventListener(ev, e => {
    e.preventDefault();
    $("drop").classList.add("over");
  });
});

["dragleave", "drop"].forEach(ev => {
  $("drop").addEventListener(ev, e => {
    e.preventDefault();
    $("drop").classList.remove("over");
  });
});

$("drop").addEventListener("drop", e => {
  if (!$("file").disabled) setFiles([...e.dataTransfer.files]);
});

function say(id, text, kind) {
  const message = $(id);
  message.textContent = text;
  message.className = "msg " + (kind || "");
}

const CROSSREF = "https://api.crossref.org/works";
const DOI_PATTERN = /10\.\d{4,9}\/[^\s<>{}"]+/i;
const normalize = value => String(value ?? "")
  .normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const cleanDoi = value => (String(value ?? "").match(DOI_PATTERN)?.[0] || "").replace(/[.,;]+$/, "");
const resultCache = new Map();

function bibFields(body) {
  const pieces = [];
  let start = 0, depth = 0, quoted = false;
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === "\\") { i++; continue; }
    if (char === '"' && depth === 0) quoted = !quoted;
    if (!quoted && char === "{") depth++;
    if (!quoted && char === "}") depth--;
    if (!quoted && depth === 0 && char === ",") {
      pieces.push(body.slice(start, i).trim());
      start = i + 1;
    }
  }
  pieces.push(body.slice(start).trim());

  return pieces.filter(Boolean).map(piece => {
    const field = /^([\w-]+)\s*=\s*([\s\S]+)$/.exec(piece);
    if (!field) return {piece};
    const value = field[2].trim();
    return {
      piece,
      name: field[1].toLowerCase(),
      value: value.replace(/^\{([\s\S]*)\}$|^"([\s\S]*)"$/g, "$1$2")
    };
  });
}

function parseReferences(text) {
  const entries = [];
  const start = /@(\w+)\s*([({])/g;
  for (let match; (match = start.exec(text));) {
    const type = match[1].toLowerCase();
    const closing = match[2] === "{" ? "}" : ")";
    const bodyStart = start.lastIndex;
    let depth = 0, quoted = false, end = bodyStart;

    for (; end < text.length; end++) {
      const char = text[end];
      if (char === "\\") { end++; continue; }
      if (char === '"' && depth === 0) quoted = !quoted;
      if (quoted) continue;
      if (depth === 0 && char === closing) break;
      if (char === "{") depth++;
      if (char === "}") depth--;
    }

    if (end >= text.length) {
      throw new Error("A BibTeX entry has no closing brace or parenthesis.");
    }
    start.lastIndex = end + 1;
    if (["comment", "string", "preamble"].includes(type)) continue;

    const body = text.slice(bodyStart, end);
    const comma = body.indexOf(",");
    if (comma < 0) throw new Error("A BibTeX entry is missing its citation key separator.");

    const fields = bibFields(body.slice(comma + 1));
    entries.push({
      type,
      key: body.slice(0, comma).trim(),
      fields,
      start: match.index,
      end: end + 1,
      header: text.slice(match.index, bodyStart + comma + 1),
      closing,
      values: Object.fromEntries(fields.filter(field => field.name).map(field => [field.name, field.value])),
    });
  }

  if (entries.length) return entries;

  return text.trim().split(/\n+/).map(line => line.trim()).filter(Boolean)
    .map((raw, index) => ({key: "reference" + (index + 1), raw, values: {}}));
}

async function crossref(path) {
  if (resultCache.has(path)) return resultCache.get(path);
  const response = await fetch(CROSSREF + path, {signal: AbortSignal.timeout(15000)});
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Crossref HTTP " + response.status);

  const payload = await response.json();
  if (!payload.message) throw new Error("Crossref returned no metadata.");
  if (resultCache.size >= 300) resultCache.delete(resultCache.keys().next().value);
  resultCache.set(path, payload.message);
  return payload.message;
}

function crossrefRecord(record) {
  if (!record?.title?.[0]) return null;
  const doi = record.DOI || "";
  const year = (record.volume ? record["published-print"] : null)?.["date-parts"]?.[0]?.[0]
    || record.issued?.["date-parts"]?.[0]?.[0];
  const authors = (record.author || []).map(author => [
    author.family || author.name || "",
    author.given || ""
  ]);

  return {
    src: "Crossref",
    title: record.title[0],
    doi,
    link: doi ? "https://doi.org/" + doi : record.URL,
    year: year ? String(year) : "",
    venue: record["container-title"]?.[0] || "",
    type: record.type,
    volume: String(record.volume || ""),
    issue: String(record.issue || ""),
    pages: String(record.page || ""),
    authors_list: authors,
    authors: authors.map(([family, given]) => [given, family].filter(Boolean).join(" ")).join(", "),
    retracted: (record["updated-by"] || []).some(update => /retract/i.test(update.type || ""))
      || /^retract(?:ed|ion)\b/i.test(record.title[0]),
  };
}

async function searchRecords(query) {
  const doi = cleanDoi(query);
  if ((doi && normalize(query) === normalize(doi)) || /^https?:\/\/(?:dx\.)?doi\.org\//i.test(query)) {
    const match = crossrefRecord(await crossref("/" + encodeURIComponent(doi)));
    return match ? [match] : [];
  }
  const params = new URLSearchParams({"query.bibliographic": query.slice(0, 500), rows: "5"});
  return ((await crossref("?" + params))?.items || []).map(crossrefRecord).filter(Boolean);
}

const familyNames = value => (value || "").split(/\s+and\s+/i)
  .filter(name => name.trim())
  .map(name => normalize(name.includes(",") ? name.split(",")[0] : name.trim().split(/\s+/).at(-1)));

async function checkEntry(entry) {
  const v = entry.values;
  const title = v.title || entry.raw || "";
  const doi = cleanDoi(v.doi || v.url || entry.raw);
  const result = {
    key: entry.key, title: title || doi, status: "not_found", issues: [], corrected_fields: []
  };
  const authors = familyNames(v.author).join(",");
  const exact = record => Boolean(v.title) && normalize(v.title) === normalize(record.title);

  try {
    const byDoi = doi ? crossrefRecord(await crossref("/" + encodeURIComponent(doi))) : null;
    const records = byDoi ? [byDoi] : title ? await searchRecords(title) : [];
    const candidates = records.filter(record => exact(record) ||
      (entry.raw && normalize(record.title).length > 15 && normalize(entry.raw).includes(normalize(record.title))));
    const match = byDoi || (candidates.length === 1 ? candidates[0] : null);

    if (!match) {
      result.issues.push(candidates.length > 1 ? "Multiple matching titles. Confirm the DOI."
        : !title && !doi ? "No title or DOI supplied." : "No clear Crossref match. Review this citation manually.");
      return result;
    }

    Object.assign(result, {match, retracted: match.retracted});
    const sameAuthors = Boolean(authors) && authors === match.authors_list.map(([family]) => normalize(family)).join(",");
    const sameDoi = Boolean(doi) && doi.toLowerCase() === match.doi.toLowerCase();

    if (entry.raw || !v.title) {
      result.status = "found";
      result.issues.push("Record found. Review the original citation details before using it.");
      return result;
    }

    const issueField = v.issue && !v.number ? "issue" : "number";
    const venueField = entry.type === "article" ? "journal"
      : ["inproceedings", "incollection"].includes(entry.type) ? "booktitle" : null;
    const fields = {
      year: match.year,
      doi: match.doi,
      volume: match.volume,
      pages: match.pages.replace(/(?<=\d)[–—-](?=\d)/g, "--"),
      [issueField]: match.issue,
      ...(venueField ? {[venueField]: match.venue} : {})
    };

    for (const [field, value] of Object.entries(fields)) {
      if (v[field] && !value) result.issues.push(field + " is missing from the Crossref record.");
      else if (v[field] && value && normalize(v[field]) !== normalize(value)) {
        result.issues.push(field + " differs from Crossref.");
      }
    }
    if (!exact(match)) result.issues.push("Title differs from Crossref.");
    if (!sameAuthors) result.issues.push("Author list needs review.");
    if (!v.year || !match.year) result.issues.push("Publication year could not be confirmed.");
    if (doi && !sameDoi && !v.doi) result.issues.push("The DOI in the supplied URL differs.");

    result.status = result.issues.length || match.retracted ? "partial" : "verified";

    const safeFields = entry.fields.every(field => field.name && !field.piece.includes("#"))
      && new Set(entry.fields.map(field => field.name)).size === entry.fields.length;

    if (safeFields && exact(match) && (sameDoi || (!doi && sameAuthors)) && !match.retracted) {
      result.updates = Object.fromEntries(Object.entries(fields).filter(([key, value]) =>
        value && normalize(v[key]) !== normalize(value)));
      result.corrected_fields = Object.keys(result.updates);
    }
  } catch (error) {
    result.status = "unavailable";
    result.issues.push(error.message || "Crossref lookup failed.");
  }
  return result;
}

function correctedFile(text, entries, results) {
  if (entries[0]?.raw) {
    return results.map((result, index) => {
      const entry = entries[index], match = result.match;
      return match && !match.retracted && cleanDoi(entry.raw).toLowerCase() === match.doi.toLowerCase()
        && (normalize(entry.raw) === normalize(match.doi)
          || normalize(entry.raw) === normalize("https://doi.org/" + match.doi)
          || normalize(entry.raw).includes(normalize(match.title)))
        ? STYLES.bibtex(match).replace(/^(@\w+\{)[^,]+,/, "$1" + entry.key + ",")
        : "% Review: " + entry.raw;
    }).join("\n\n");
  }

  let output = "", offset = 0;
  for (const [index, entry] of entries.entries()) {
    const updates = results[index].updates;
    if (!updates || !Object.keys(updates).length) continue;
    output += text.slice(offset, entry.start);

    const fields = new Map(entry.fields.map(field => [field.name, field.piece]));
    for (const [key, value] of Object.entries(updates)) {
      const escaped = value.replace(/[\\{}%&#]/g, char => char === "\\" ? "\\textbackslash{}" : "\\" + char);
      fields.set(key, key + " = {" + escaped + "}");
    }
    output += entry.header + "\n  " + [...fields.values()].join(",\n  ") + "\n" + entry.closing;
    offset = entry.end;
  }
  return output + text.slice(offset);
}

$("run").onclick = async () => {
  const pasted = $("text").value.trim();
  const requested = files.length + Number(Boolean(pasted));
  const left = betaChecksLeft();
  if (requested > left) {
    updateBetaLimit();
    return say("m1", `You have ${left} free checks left. Submit fewer files or request more through Feedback.`, "err");
  }
  if (!files.length && !pasted) {
    return say("m1", "Upload a .bib or .txt file, or paste references.", "err");
  }

  $("run").disabled = true;
  $("run").setAttribute("aria-busy", "true");
  $("run").querySelector("span").textContent = "Checking";
  $("view-check").hidden = true;
  $("out").setAttribute("aria-busy", "true");
  $("out").innerHTML = "";

  try {
    if (files.some(file => !/\.(bib|txt)$/i.test(file.name))) {
      throw new Error("The browser beta supports .bib and .txt files.");
    }
    if (files.some(file => file.size > 2 * 1024 * 1024)) throw new Error("Use files smaller than 2 MB.");

    const sources = await Promise.all(files.map(async file => ({name: file.name, text: await file.text()})));
    if (pasted) sources.push({name: "pasted-references", text: pasted});
    data = [];

    for (const source of sources) {
      const all = parseReferences(source.text);
      if (!all.length) throw new Error("No references found in " + source.name);

      const entries = all.slice(0, 100);
      const results = new Array(entries.length);
      const progress = $("check-progress");
      progress.max = entries.length;
      progress.value = 0;
      progress.hidden = false;
      let next = 0, done = 0;
      say("m1", source.name + " · 0 of " + entries.length + " checked");

      await Promise.all(Array.from({length: Math.min(2, entries.length)}, async () => {
        while (next < entries.length) {
          const index = next++;
          results[index] = await checkEntry(entries[index]);
          progress.value = ++done;
          say("m1", source.name + " · " + done + " of " + entries.length + " checked");
        }
      }));

      const count = status => results.filter(result => result.status === status).length;
      data.push({
        name: source.name,
        entries: results,
        total: entries.length,
        note: all.length > entries.length ? "Only the first 100 references were checked." : "",
        verified: count("verified"),
        partial: count("partial"),
        found: count("found"),
        not_found: count("not_found"),
        unavailable: count("unavailable"),
        retracted: results.filter(result => result.retracted).length,
        corrected_count: results.filter(result => result.corrected_fields.length).length,
        review_count: results.filter(result => result.status !== "verified").length + all.length - entries.length,
        corrected_bib: correctedFile(source.text, entries, results)
      });

      if (count("unavailable") < results.length) {
        const used = Number(localStorage.getItem(BETA_USAGE_KEY)) || 0;
        localStorage.setItem(BETA_USAGE_KEY, String(used + 1));
      }
    }

    filter = "all";
    render();
    const resolved = data.some(file => file.total > file.unavailable);
    say("m1", resolved
      ? "Check complete. Review flagged references before citing."
      : "Crossref lookups were unavailable. Try again later.", resolved ? "good" : "err");

    presentResults("view-check", "p1");
    if (resolved) window.gtag?.("event", "check_completed");
  } catch (error) {
    say("m1", error.message, "err");
  } finally {
    updateBetaLimit();
    $("out").removeAttribute("aria-busy");
    $("run").removeAttribute("aria-busy");
    $("run").querySelector("span").textContent = "Check references";
    $("check-progress").hidden = true;
  }
};

function paperLink(m) {
  if (!m.link) return "";
  const label = m.doi ? "Open publisher page" : "Open source record";
  return ` <a href="${esc(safeUrl(m.link))}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

function render() {
  $("out").innerHTML = data.map((f, fi) => {
    const shown = f.entries.filter(e => filter === "all" || (filter === "ret" ? e.retracted : e.status === filter));
    const chip = (key, label) => `<button class="chip" data-f="${key}" aria-pressed="${filter === key}">${label}</button>`;
    return `<div class="card"><h2>${f.name === "pasted-references" ? "Pasted references" : esc(f.name)}</h2>
    <div class="mute">${f.total} references checked${f.note ? " - " + esc(f.note) : ""}. ${f.corrected_count} updated or generated · ${f.review_count} need manual review.</div>
    <div class="chips" role="group" aria-label="Filter references">
    ${chip("all", "All " + f.total)}${chip("verified", "Verified " + f.verified)}
    ${chip("partial", "Check details " + f.partial)}${chip("found", "Record found " + f.found)}
    ${chip("not_found", "Not found " + f.not_found)}${chip("unavailable", "Lookup unavailable " + f.unavailable)}
    ${chip("ret", "Retracted " + f.retracted)}
    </div><details class="exports"><summary>Export and copy</summary><div class="chips" role="group" aria-label="Export references">
    <button class="chip" data-dl="${fi}">Download corrected BibTeX (.bib)</button>
    <button class="chip" data-csv="${fi}">Download report (CSV)</button>
    <select data-sel="${fi}" aria-label="Style for copy all">${Object.entries(STYLE_NAMES).map(([k,v]) => `<option value="${k}">${v}</option>`).join("")}</select>
    <button class="chip" data-all="${fi}">Copy all verified</button><span class="mute" data-note="${fi}" role="status"></span></div></details>
    ${shown.map(e => `<div class="ref ${e.status}">
      <span class="tag ${e.status}">${{verified:"Verified",partial:"Check details",found:"Record found",not_found:"Not found",unavailable:"Lookup unavailable"}[e.status]}</span>
      ${e.retracted ? '<span class="tag ret">RETRACTED</span>' : ""}
      <span class="key">${esc(e.key)}</span><b>${esc(e.title)}</b>
      ${e.issues.length ? `<ul class="issues">${e.issues.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
      ${e.match ? `<div class="match">Real record (${esc(e.match.src)}): ${esc(e.match.authors)} (${esc(e.match.year)}). ${esc(e.match.title)}. ${esc(e.match.venue)}
      ${e.corrected_status === "verified" ? " · Export matches this record" : ""}${e.retraction_check ? " · " + esc(e.retraction_check) : ""}${paperLink(e.match)}${scopusTag(e.match)}${citeHtml(e.match)}</div>` : ""}
    </div>`).join("") || '<p class="mute">No references in this group.</p>'}</div>`;
  }).join("");

  document.querySelectorAll("[data-f]").forEach(button => button.onclick = () => {
    const groupIndex = [...$("out").children].indexOf(button.closest(".card"));
    filter = button.dataset.f;
    render();
    $("out").children[groupIndex].querySelector('[aria-pressed="true"]').focus();
  });
  bindCsv();
  document.querySelectorAll("[data-all]").forEach(button => button.onclick = () => bulk(+button.dataset.all));
  document.querySelectorAll("[data-dl]").forEach(button => button.onclick = () => {
    const f = data[button.dataset.dl];
    const blob = new Blob([f.corrected_bib], {type: "text/plain"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "corrected_" + f.name.replace(/\.\w+$/, "") + ".bib";
    a.click();
  });
}

function bindCsv() {
  document.querySelectorAll("[data-csv]").forEach(button => button.onclick = () => {
    const f = data[button.dataset.csv];
    const quote = value => {
      let text = String(value ?? "");
      if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const rows = [["key","title","status","retracted","issues","real_title","real_authors","year","venue","doi","link","source","source_errors","retraction_check","updated_fields","export_metadata_status"]]
      .concat(f.entries.map(e => [
        e.key, e.title, e.status, e.retracted ? "yes" : "no", e.issues.join(" | "),
        e.match?.title, e.match?.authors, e.match?.year, e.match?.venue, e.match?.doi,
        e.match?.link, e.match?.src, e.lookup_details?.join("; "), e.retraction_check,
        e.corrected_fields?.join(", "), e.corrected_status
      ]));

    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(
      ["\ufeff" + rows.map(row => row.map(quote).join(",")).join("\n")], {type: "text/csv"}
    ));
    a.download = "report_" + f.name.replace(/\.\w+$/, "") + ".csv";
    a.click();
  });
}

const ini = g => (g || "").split(/[\s.]+/).filter(Boolean)
  .map(p => p.split("-").map(x => x[0].toUpperCase() + ".").join("-")).join(" ");
const AU = m => (m.authors_list || []).filter(a => a[0]);
const pg = (p, sep = "\u2013") => (p || "").replace(/\s*[-\u2013\u2014]+\s*/g, sep);
const dot = s => /[.?!]$/.test(s) ? s : s + ".";
const isProc = m => /proceed|conference|symposium|workshop/i.test((m.type || "") + " " + (m.venue || ""));
const bv = s => "{" + String(s).replace(/&/g, "\\&") + "}";

const STYLES = {
  ieee: m => {
    const a = AU(m).map(x => (ini(x[1]) + " " + x[0]).trim());
    const au = a.length > 6 ? a[0] + " et al." : a.length > 2
      ? a.slice(0, -1).join(", ") + ", and " + a[a.length - 1] : a.join(" and ");
    const p = [];
    if (m.volume) p.push("vol. " + m.volume);
    if (m.issue) p.push("no. " + m.issue);
    if (m.pages) p.push("pp. " + pg(m.pages));
    if (m.year) p.push(m.year);
    return (au ? au + ", " : "") + '"' + m.title + ',"' + (m.venue ? " " + m.venue + "," : "")
      + " " + p.join(", ") + (m.doi ? ", doi: " + m.doi : "") + ".";
  },

  apa: m => {
    const a = AU(m).map(x => x[0] + (x[1] ? ", " + ini(x[1]) : ""));
    let au;
    if (a.length > 20) au = a.slice(0, 19).join(", ") + ", ... " + a[a.length - 1];
    else au = a.length > 1 ? a.slice(0, -1).join(", ") + (a.length > 2 ? "," : "") + " & " + a[a.length - 1] : a.join("");
    let s = (au ? dot(au) + " " : "") + "(" + (m.year || "n.d.") + "). " + dot(m.title);
    if (m.venue) {
      s += " " + m.venue;
      if (m.volume) s += ", " + m.volume + (m.issue ? "(" + m.issue + ")" : "");
      if (m.pages) s += ", " + pg(m.pages);
      s += ".";
    }
    return s + (m.doi ? " https://doi.org/" + m.doi : "");
  },

  harvard: m => {
    const a = AU(m).map(x => x[0] + (x[1] ? ", " + ini(x[1]).replace(/ /g, "") : ""));
    const au = a.length > 3 ? a[0] + " et al." : a.length > 1
      ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a.join("");
    let s = (au ? au + " " : "") + "(" + (m.year || "n.d.") + ") '" + m.title + "'";
    if (m.venue) {
      s += ", " + m.venue;
      if (m.volume) s += ", " + m.volume + (m.issue ? "(" + m.issue + ")" : "");
      if (m.pages) s += ", pp. " + pg(m.pages);
    }
    return s + "." + (m.doi ? " doi: " + m.doi + "." : "");
  },

  mla: m => {
    const a = AU(m);
    let au = "";
    if (a.length === 1) au = a[0][0] + ", " + a[0][1];
    else if (a.length === 2) au = a[0][0] + ", " + a[0][1] + ", and " + a[1][1] + " " + a[1][0];
    else if (a.length > 2) au = a[0][0] + ", " + a[0][1] + ", et al";
    au = au.replace(/, $/, "");
    const p = [];
    if (m.venue) p.push(m.venue);
    if (m.volume) p.push("vol. " + m.volume);
    if (m.issue) p.push("no. " + m.issue);
    if (m.year) p.push(m.year);
    if (m.pages) p.push("pp. " + pg(m.pages));
    return (au ? dot(au) + " " : "") + '"' + dot(m.title) + '" ' + p.join(", ")
      + "." + (m.doi ? " https://doi.org/" + m.doi + "." : "");
  },

  chicago: m => {
    const a = AU(m).slice(0, m.authors_list.length > 10 ? 7 : 10);
    const l = a.map((x, i) => i === 0 ? x[0] + (x[1] ? ", " + x[1] : "") : (x[1] ? x[1] + " " : "") + x[0]);
    let au = l.length > 2 ? l.slice(0, -1).join(", ") + ", and " + l[l.length - 1] : l.join(" and ");
    if (AU(m).length > 10) au = l.join(", ") + ", et al.";
    const s = (au ? dot(au) + " " : "") + (m.year || "n.d.") + '. "' + dot(m.title) + '" '
      + (m.venue || "") + (m.volume ? " " + m.volume : "") + (m.issue ? " (" + m.issue + ")" : "")
      + (m.pages ? ": " + pg(m.pages) : "");
    return s.trim().replace(/\s+/g, " ") + "." + (m.doi ? " https://doi.org/" + m.doi + "." : "");
  },

  vancouver: m => {
    const a = AU(m).map(x => x[0] + (x[1] ? " " + ini(x[1]).replace(/[. ]/g, "") : ""));
    const au = a.length > 6 ? a.slice(0, 6).join(", ") + ", et al" : a.join(", ");
    return (au ? au + ". " : "") + dot(m.title) + (m.venue ? " " + m.venue + "." : "")
      + " " + m.year + (m.volume ? ";" + m.volume + (m.issue ? "(" + m.issue + ")" : "") : "")
      + (m.pages ? ":" + pg(m.pages, "-") : "") + "." + (m.doi ? " doi:" + m.doi : "");
  },

  bibtex: m => {
    const a = AU(m);
    const k = ((a[0] ? a[0][0] : "ref").normalize("NFD").replace(/[^A-Za-z]/g, "").toLowerCase() || "ref")
      + (m.year || "") + ((m.title.match(/[A-Za-z]{4,}/) || ["x"])[0].toLowerCase());
    const pr = isProc(m);
    const f = [
      ["title", bv(m.title)],
      ["author", bv(a.map(x => x[1] ? x[0] + ", " + x[1] : x[0]).join(" and "))],
      [pr ? "booktitle" : "journal", m.venue && bv(m.venue)],
      ["year", m.year && "{" + m.year + "}"],
      ["volume", m.volume && "{" + m.volume + "}"],
      ["number", m.issue && "{" + m.issue + "}"],
      ["pages", m.pages && "{" + pg(m.pages, "--") + "}"],
      ["doi", m.doi && "{" + m.doi + "}"]
    ].filter(x => x[1]);
    return "@" + (pr ? "inproceedings" : "article") + "{" + k + ",\n"
      + f.map(x => "  " + x[0] + " = " + x[1]).join(",\n") + "\n}";
  },

  ris: m => {
    const pr = isProc(m);
    const lines = ["TY  - " + (pr ? "CPAPER" : "JOUR")];
    AU(m).forEach(x => lines.push("AU  - " + x[0] + (x[1] ? ", " + x[1] : "")));
    lines.push("TI  - " + m.title);
    if (m.venue) lines.push((pr ? "T2" : "JO") + "  - " + m.venue);
    if (m.year) lines.push("PY  - " + m.year);
    if (m.volume) lines.push("VL  - " + m.volume);
    if (m.issue) lines.push("IS  - " + m.issue);
    if (m.pages) {
      const q = m.pages.split(/[-\u2013]/);
      lines.push("SP  - " + q[0]);
      if (q[1]) lines.push("EP  - " + q[1]);
    }
    if (m.doi) {
      lines.push("DO  - " + m.doi);
      lines.push("UR  - https://doi.org/" + m.doi);
    }
    lines.push("ER  - ");
    return lines.join("\n");
  }
};

const STYLE_NAMES = {
  ieee: "IEEE", apa: "APA 7", harvard: "Harvard", mla: "MLA 9",
  chicago: "Chicago (author-date)", vancouver: "Vancouver",
  bibtex: "BibTeX", ris: "RIS (EndNote, Zotero, Mendeley)"
};

const scopusTag = m => m.scopus === true ? '<span class="tag verified">Indexed in Scopus</span>'
  : m.scopus === false ? '<span class="tag partial">Not found in Scopus</span>' : "";

function uniqKeys(list) {
  const seen = {};
  return list.map(t => t.replace(/^(@\w+\{)([^,]+),/, (_, a, k) => {
    seen[k] = (seen[k] || 0) + 1;
    return a + k + (seen[k] > 1 ? String.fromCharCode(96 + seen[k]) : "") + ",";
  }));
}

function bulkText(ms, style) {
  let list = ms.map(m => STYLES[style](m));
  if (["apa", "harvard", "mla", "chicago"].includes(style)) list.sort((a, b) => a.localeCompare(b));
  if (style === "bibtex") list = uniqKeys(list);
  if (style === "ieee") list = list.map((t, i) => `[${i + 1}] ${t}`);
  if (style === "vancouver") list = list.map((t, i) => `${i + 1}. ${t}`);
  return list.join("\n\n");
}

const MS = {};
let mid = 0;

function citeHtml(m) {
  MS[++mid] = m;
  return `<details class="cite" data-m="${mid}"><summary>Citation styles and copy</summary><div class="cbody"></div></details>`;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const input = document.createElement("textarea");
    input.value = text;
    document.body.appendChild(input);
    input.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    input.remove();
    return copied;
  }
}

function buildCite(details) {
  const m = MS[details.dataset.m], body = details.querySelector(".cbody");
  body.innerHTML = `<select aria-label="Citation style">${Object.entries(STYLE_NAMES).map(([k,v]) => `<option value="${k}">${v}</option>`).join("")}</select>
  <button class="chip copy" type="button">Copy</button><span class="mute note"></span><div class="ctext" aria-live="polite"></div>`;

  const select = body.querySelector("select");
  const out = body.querySelector(".ctext");
  const note = body.querySelector(".note");
  const show = () => {
    note.textContent = "";
    out.textContent = STYLES[select.value](m);
  };
  select.onchange = show;
  show();

  body.querySelector(".copy").onclick = async () => {
    const copied = await copyText(out.textContent);
    note.textContent = copied ? "Copied!" : "Copy failed, select the text manually.";
  };
}

async function bulk(fi) {
  const f = data[fi];
  const style = document.querySelector(`[data-sel="${fi}"]`).value;
  const note = document.querySelector(`[data-note="${fi}"]`);
  const ms = f.entries.filter(e => e.match && e.status === "verified" && !e.retracted).map(e => e.match);

  if (!ms.length) {
    note.textContent = "No verified references to copy.";
    return;
  }
  const copied = await copyText(bulkText(ms, style));
  const skipped = f.total - ms.length;
  const ret = f.entries.filter(e => e.status === "verified" && e.retracted).length;
  note.textContent = (copied ? `Copied ${ms.length} verified references.` : "Copy failed.")
    + (skipped ? ` ${skipped} skipped (check them manually).` : "")
    + (ret ? ` ${ret} retracted reference(s) excluded.` : "");
}

document.addEventListener("toggle", e => {
  const d = e.target;
  if (d.matches && d.matches("details.cite") && d.open && !d.dataset.ready) {
    d.dataset.ready = 1;
    buildCite(d);
  }
}, true);

$("run3").onclick = async () => {
  const q = $("sq").value.trim();
  if (q.length < 4) return say("m5", "Type a title, authors or DOI.", "err");

  $("run3").disabled = true;
  $("run3").setAttribute("aria-busy", "true");
  $("run3").querySelector("span").textContent = "Searching";
  $("view-search").hidden = true;
  $("use-example").disabled = true;
  say("m5", "Searching...");
  $("sout").innerHTML = "";
  try {
    const results = await searchRecords(q);
    say("m5", results.length ? `${results.length} ${results.length === 1 ? "record" : "records"} found.` : "No records found. Try fewer words, or the DOI.", results.length ? "good" : "err");
    $("sout").innerHTML = results.map(m => `<div class="ref found">
      <span class="tag verified">Found in ${esc(m.src)}</span>${m.retracted ? '<span class="tag ret">RETRACTED</span>' : ""}
      <b>${esc(m.title)}</b><div class="match">${esc(m.authors_list.slice(0, 6).map(a => (a[1] + " " + a[0]).trim()).join(", "))}
      ${m.authors_list.length > 6 ? " et al." : ""} (${esc(m.year)}). ${esc(m.venue)}
      ${paperLink(m)}</div>${scopusTag(m)}${citeHtml(m)}</div>`).join("");
    if (results.length) presentResults("view-search", "p3");
  } catch (error) {
    say("m5", error.message, "err");
  }
  $("run3").disabled = false;
  $("run3").removeAttribute("aria-busy");
  $("run3").querySelector("span").textContent = "Search Crossref";
  $("use-example").disabled = false;
};

$("sq").onkeydown = e => { if (e.key === "Enter") $("run3").click(); };

$("use-example").onclick = () => {
  $("example-sheet").close();
  selectTab($("t3"));
  $("sq").value = "10.1038/nature14539";
  $("sq").focus();
  $("run3").click();
};

updateBetaLimit();

const feedbackStars = $("stars");
let feedbackRating = 0;
for (let rating = 1; rating <= 5; rating++) {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("role", "radio");
  button.setAttribute("aria-label", rating + " out of 5 stars");
  button.setAttribute("aria-checked", "false");
  button.textContent = "☆";
  button.tabIndex = rating === 1 ? 0 : -1;
  button.onclick = () => {
    feedbackRating = rating;
    [...feedbackStars.children].forEach((star, index) => {
      const selected = index + 1 === rating;
      star.setAttribute("aria-checked", String(selected));
      star.tabIndex = selected ? 0 : -1;
      star.textContent = index < rating ? "★" : "☆";
      star.classList.toggle("filled", index < rating);
    });
  };
  button.onkeydown = event => {
    const offset = {ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1}[event.key];
    if (!offset) return;
    event.preventDefault();
    const next = feedbackStars.children[(rating - 1 + offset + 5) % 5];
    next.click();
    next.focus();
  };
  feedbackStars.appendChild(button);
}

$("send").onclick = () => {
  const message = $("fmsg").value.trim();
  if (!message && !feedbackRating) {
    say("m3", "Add a rating or write a message first.", "err");
    return;
  }
  const type = $("kind").selectedOptions[0].textContent;
  const draft = new URL("https://github.com/Quratulainz/BibGuard/issues/new");
  draft.searchParams.set("title", "BibGuard beta " + type.toLowerCase());
  draft.searchParams.set("body", [
    "Type: " + type,
    feedbackRating ? "Rating: " + feedbackRating + "/5" : "",
    message,
  ].filter(Boolean).join("\n\n"));
  window.location.assign(draft.href);
};
