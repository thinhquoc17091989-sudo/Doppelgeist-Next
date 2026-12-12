/**
 * The Confluence pages an export is published as (.kiro/specs/architecture-export, D2), in the HTML
 * twg accepts (`twg confluence content body-formats html`): one parent page per project with a short
 * summary and model.json, and one child page per view with its blocks and edges, then its SVG and
 * Mermaid as code blocks for another tool to read. Pure: an export in, page bodies out.
 */

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const code = (lang, text) => `<pre><code class="language-${lang}">${esc(text)}</code></pre>`;
const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
  rows.length ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr>${head.map((_, i) => `<td>${i ? '' : 'None'}</td>`).join('')}</tr>`}</tbody></table>`;
const approvedLine = (a) => [a?.at ? `approved ${esc(a.at.slice(0, 16).replace('T', ' '))} UTC` : 'not approved yet', a?.by ? `by ${esc(a.by)}` : '', a?.commit ? `at commit <code>${esc(a.commit.slice(0, 12))}</code>` : ''].filter(Boolean).join(' ');

/** A view's page title: the project page's title and the view's path, unique within the space. */
export const viewTitle = (settings, view) => `${settings.title} · ${view.id}`.slice(0, 255);

/** The parent page: what the export is, which views it has, and model.json. */
export function parentBody(model, settings) {
  const views = model.views.map((v) => [
    esc(v.id), esc(v.title), approvedLine(v.approved),
    String(model.blocks.filter((b) => b.view === v.id).length), esc(viewTitle(settings, v)),
  ]);
  return [
    `<p>The approved architecture of <strong>${esc(model.project)}</strong>, published by Doppelgeist.${settings.jiraProject ? ` Jira project: <code>${esc(settings.jiraProject)}</code>.` : ''}</p>`,
    `<p>Each view has a page of its own below this one, with its blocks, its edges and its picture as SVG. <code>model.json</code> (schema version ${esc(model.schemaVersion)}) is the contract for other tools. Blocks link to code at file level only.</p>`,
    '<h2>Views</h2>',
    table(['View', 'Title', 'Approved', 'Blocks', 'Page'], views),
    model.constraints.length ? `<h2>Constraints</h2><ul>${model.constraints.map((c) => `<li><strong>${esc(c.id)}</strong> ${esc(c.text)}</li>`).join('')}</ul>` : '',
    '<h2>model.json</h2>',
    code('json', `${JSON.stringify(model, null, 1)}\n`),
  ].filter(Boolean).join('');
}

/** A view's page: its blocks and edges to read, then its SVG and Mermaid to use. */
export function viewBody(model, view, svg, mermaid, settings) {
  const name = new Map(model.blocks.map((b) => [b.id, b.name]));
  const blocks = model.blocks.filter((b) => b.view === view.id).map((b) => [
    `<strong>${esc(b.name)}</strong>`, `<code>${esc(b.id)}</code>`, esc(b.stereotype === b.type ? b.type : `${b.type} · ${b.stereotype}`),
    esc(b.requirements.map((r) => r.id).join(', ')), esc([...b.code, ...b.tests].join(', ')),
  ]);
  const edges = model.edges.filter((e) => e.view === view.id).map((e) => [
    esc(name.get(e.from) ?? e.from), esc(e.verb), esc(name.get(e.to) ?? e.to), esc(e.drawn === 'connector' ? 'lettered connector (see the SVG legend)' : e.drawn),
  ]);
  return [
    `<p>View <code>${esc(view.id)}</code> of <strong>${esc(model.project)}</strong>${view.parent ? `, inside <code>${esc(view.parent)}</code>` : ''}: ${approvedLine(view.approved)}. Published by Doppelgeist; part of <strong>${esc(settings.title)}</strong>.</p>`,
    '<h2>Blocks</h2>',
    table(['Block', 'Id', 'Type', 'Requirements', 'Files'], blocks),
    '<h2>Edges</h2>',
    table(['From', 'Verb', 'To', 'Drawn as'], edges),
    '<h2>Picture (SVG)</h2>',
    svg ? `<p>Self-contained SVG: every block carries <code>data-block</code>, every edge <code>data-edge</code>. Shown here as text until twg can attach images.</p>${code('xml', svg)}` : '<p>This view has not been exported as SVG yet: open it in Doppelgeist and export it.</p>',
    '<h2>Mermaid</h2>',
    mermaid ? code('mermaid', mermaid) : '<p>No Mermaid text.</p>',
  ].join('');
}

/**
 * Every page a publish writes, in order: the project page first, then one per view, each with its
 * title, its view (null for the project page) and its body. A view in `skip` (open proposals, and the
 * person chose to wait for them) has no page here: its page on the site is left as it is. The project
 * page's model.json still describes every approved view.
 */
export function publishPages(exp, settings, skip = []) {
  const skipped = new Set(skip);
  return [
    { title: settings.title, view: null, body: parentBody(exp.model, settings) },
    ...exp.model.views.filter((v) => !skipped.has(v.id)).map((v) => ({ title: viewTitle(settings, v), view: v.id, body: viewBody(exp.model, v, exp.svgOf(v.id), exp.mermaidOf(v.id), settings) })),
  ];
}

/** A page's link on the site, from its id: not taken from twg's reply. */
export const pageUrl = (site, id) => `https://${site}/wiki/pages/viewpage.action?pageId=${encodeURIComponent(id)}`;
