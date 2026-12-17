import { EditorState, Compartment, StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, keymap } from '@codemirror/view'
import { basicSetup } from 'codemirror'
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language'
import { stex } from '@codemirror/legacy-modes/mode/stex'
import { autocompletion, snippet, snippetCompletion as snip } from '@codemirror/autocomplete'
import { indentWithTab } from '@codemirror/commands'
import { lintGutter } from '@codemirror/lint'
import { tags as t } from '@lezer/highlight'

/* ---------- look ---------- */
const colors = HighlightStyle.define([
  { tag: [t.tagName, t.keyword], color: 'var(--tx-cmd)' },
  { tag: t.comment, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: [t.atom, t.string], color: 'var(--tx-arg)' },
  { tag: [t.number, t.variableName, t.special(t.variableName)], color: 'var(--tx-math)' },
  { tag: t.bracket, color: 'var(--tx-brace)' },
])
const look = EditorView.theme({
  '&': { height: '100%', fontSize: '14px', backgroundColor: 'var(--surface)', color: 'var(--ink)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono, "JetBrains Mono Variable"), ui-monospace, monospace', lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--accent)' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)' },
  '.cm-gutters': { backgroundColor: 'var(--surface)', color: 'var(--muted)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'color-mix(in srgb, var(--soft) 55%, transparent)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'color-mix(in srgb, var(--accent) 28%, transparent)' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { backgroundColor: 'color-mix(in srgb, var(--mark) 60%, transparent)' },
  '.cm-tooltip, .cm-panels': { backgroundColor: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' },
  '.cm-textfield, .cm-button': { background: 'var(--bg)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: '6px' },
  '.cm-jump': { backgroundColor: 'color-mix(in srgb, var(--mark) 55%, transparent)' },
})

/* ---------- autocomplete ---------- */
const CMD = `part chapter section subsection subsubsection paragraph textbf textit emph underline texttt textsc textsf footnote label ref eqref cref autoref pageref cite citep citet parencite textcite url input include includegraphics caption bibliography bibliographystyle usepackage documentclass title author date hspace vspace sqrt text mathbb mathcal mathbf mathrm mathfrak operatorname hat bar vec tilde dot ddot overline underbrace overbrace textcolor color setlength addbibresource geometry hypersetup usetikzlibrary usetheme frametitle pause index gls`.split(' ')
const BARE = `maketitle tableofcontents listoffigures listoftables newpage clearpage centering noindent item hline toprule midrule bottomrule appendix printbibliography printindex today LaTeX ldots cdots quad qquad left right alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega sum prod int iint oint lim infty partial nabla times cdot div pm mp leq geq neq approx equiv sim propto in notin subset subseteq supset cup cap emptyset forall exists neg land lor to rightarrow leftarrow Rightarrow Leftarrow leftrightarrow Leftrightarrow mapsto sin cos tan log ln exp min max sup inf det small large Large huge tiny footnotesize normalsize bfseries itshape`.split(' ')
const ENV = `document itemize enumerate description figure table tabular equation equation* align align* gather cases matrix pmatrix bmatrix center abstract quote verbatim lstlisting theorem lemma proof definition tikzpicture axis frame columns minipage thebibliography algorithm algorithmic multicols split multline`.split(' ')
const BODY = {
  itemize: '\t\\item ${}', enumerate: '\t\\item ${}', description: '\t\\item[${term}] ${}',
  figure: '\t\\centering\n\t\\includegraphics[width=0.8\\linewidth]{${file}}\n\t\\caption{${caption}}\n\t\\label{fig:${name}}',
  table: '\t\\centering\n\t\\caption{${caption}}\n\t\\label{tab:${name}}\n\t\\begin{tabular}{${lcc}}\n\t\t${A} & B & C \\\\\\\\\n\t\\end{tabular}',
  tabular: '\t${A} & B \\\\\\\\\n', frame: '\t\\frametitle{${title}}\n\t${}',
}
const ARGS = { tabular: '{${lcc}}', figure: '[htbp]', table: '[htbp]', minipage: '{0.48\\textwidth}', multicols: '{2}', thebibliography: '{99}' }
const envText = (e) => `begin{${e}}${ARGS[e] || ''}\n${BODY[e] || '\t${}'}\n\\end{${e}}`
const commands = [
  ...CMD.map((c) => snip(c === 'sqrt' ? 'sqrt{${}}' : `${c}{\${}}`, { label: `\\${c}`, type: 'function' })),
  ...BARE.map((c) => ({ label: `\\${c}`, apply: c, type: 'keyword' })),
  snip('frac{${a}}{${b}}', { label: '\\frac', type: 'function' }),
  snip('href{${url}}{${text}}', { label: '\\href', type: 'function' }),
  snip('newcommand{\\\\${name}}{${body}}', { label: '\\newcommand', type: 'function' }),
  snip('begin{${}}', { label: '\\begin', type: 'function', boost: 1 }),
  snip('end{${}}', { label: '\\end', type: 'function' }),
  ...ENV.map((e) => snip(envText(e), { label: `\\begin{${e}}`, type: 'class', boost: -1 })),
]

const labelsIn = (files) => Object.entries(files).flatMap(([p, d]) => (typeof d === 'string' && /\.tex$/i.test(p) ? [...d.matchAll(/\\label\{([^}]+)\}/g)].map((m) => ({ label: m[1], detail: p, type: 'variable' })) : []))
export const citesIn = (files) => Object.entries(files).flatMap(([p, d]) => {
  if (typeof d !== 'string') return []
  if (/\.bib$/i.test(p)) return [...d.matchAll(/@(\w+)\s*\{\s*([^,\s]+)\s*,([\s\S]*?)(?=\n\s*@|$)/g)].filter((m) => !/^(string|comment|preamble)$/i.test(m[1])).map((m) => ({ label: m[2], detail: (m[3].match(/\btitle\s*=\s*[{"]+(.{0,60})/i) || [])[1]?.replace(/[{}"].*$/, '') || m[1], type: 'text' }))
  return [...d.matchAll(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/g)].map((m) => ({ label: m[1], detail: p, type: 'text' }))
})

function complete(getFiles, getPackages) {
  return async (ctx) => {
    const line = ctx.state.doc.lineAt(ctx.pos), before = line.text.slice(0, ctx.pos - line.from)
    if (/(^|[^\\])%/.test(before)) return null
    const arg = before.match(/\\([A-Za-z]+)\*?(?:\[[^\]]*\])*\{([^{}]*)$/)
    if (arg) {
      const cmd = arg[1], word = arg[2].split(',').pop().trimStart(), from = ctx.pos - word.length, files = getFiles()
      const list = (options) => (options.length ? { from, options, validFor: /^[^,{}]*$/ } : null)
      const paths = (re, cut) => Object.keys(files).filter((p) => re.test(p)).map((p) => ({ label: cut ? p.replace(/\.[^./]+$/, '') : p, type: 'text' }))
      if (cmd === 'begin') return list(ENV.map((e) => ({ label: e, type: 'class', apply: (view, c, a, b) => {
        const close = view.state.sliceDoc(b, b + 1) === '}' ? 1 : 0
        snippet(envText(e).slice(6))(view, c, a, b + close)
      } })))
      if (cmd === 'end') { const open = []; for (const m of ctx.state.sliceDoc(0, line.from).matchAll(/\\(begin|end)\{([^}]+)\}/g)) m[1] === 'begin' ? open.push(m[2]) : open.pop(); return list(open.slice(-1).map((l) => ({ label: l, type: 'class' }))) }
      if (/ref$/i.test(cmd)) return list(labelsIn(files))
      if (/cite/i.test(cmd)) return list(citesIn(files))
      if (cmd === 'includegraphics') return list(paths(/\.(png|jpe?g|pdf)$/i))
      if (cmd === 'input' || cmd === 'include' || cmd === 'subfile') return list(paths(/\.tex$/i, true))
      if (cmd === 'bibliography') return list(paths(/\.bib$/i, true))
      if (cmd === 'addbibresource') return list(paths(/\.bib$/i))
      if (cmd === 'usepackage' || cmd === 'RequirePackage') return list((await getPackages()).sty.map((l) => ({ label: l, type: 'namespace' })))
      if (cmd === 'documentclass') return list([...new Set(['article', 'report', 'book', 'letter', 'beamer', ...(await getPackages()).cls])].map((l) => ({ label: l, type: 'namespace' })))
      if (cmd === 'bibliographystyle') return list(['plain', 'unsrt', 'alpha', 'abbrv', 'IEEEtran', 'apalike', 'plainnat', 'abbrvnat', 'unsrtnat'].map((l) => ({ label: l, type: 'text' })))
    }
    const word = ctx.matchBefore(/\\[A-Za-z]*/)
    if (!word || (word.text === '\\' && !ctx.explicit && before.endsWith('\\\\'))) return null
    const own = new Set(Object.values(getFiles()).filter((d) => typeof d === 'string').flatMap((d) => [...d.matchAll(/\\(?:re)?(?:newcommand|DeclareMathOperator)\*?\{?\\([A-Za-z]+)/g)].map((m) => m[1])))
    const fix = (o) => ({ ...o, apply: typeof o.apply === 'function' ? (v, c, a, b) => o.apply(v, c, a + 1, b) : (v, c, a, b) => v.dispatch({ changes: { from: a + 1, to: b, insert: o.apply }, selection: { anchor: a + 1 + o.apply.length } }) })
    return { from: word.from, options: [...commands.map(fix), ...[...own].map((c) => fix({ label: `\\${c}`, apply: c, type: 'variable', detail: 'yours' }))], validFor: /^\\[A-Za-z]*$/ }
  }
}

/* ---------- editor ---------- */
const flash = StateEffect.define()
const flashField = StateField.define({
  create: () => Decoration.none,
  update(v, tr) {
    for (const e of tr.effects) if (e.is(flash)) return e.value == null ? Decoration.none : Decoration.set([Decoration.line({ class: 'cm-jump' }).range(e.value)])
    return v.map(tr.changes)
  },
  provide: (f) => EditorView.decorations.from(f),
})
export function goToLine(view, n) {
  const line = view.state.doc.line(Math.max(1, Math.min(n, view.state.doc.lines)))
  view.dispatch({ selection: { anchor: line.from }, effects: [EditorView.scrollIntoView(line.from, { y: 'center' }), flash.of(line.from)] })
  view.focus()
  setTimeout(() => { try { view.dispatch({ effects: flash.of(null) }) } catch { /* editor closed */ } }, 1600)
}
// Wraps the selection, or puts the cursor where the text goes. "|" marks that place.
export function insertAt(view, text) {
  const { from, to } = view.state.selection.main, sel = view.state.sliceDoc(from, to), at = text.indexOf('|')
  const out = at < 0 ? text : text.slice(0, at) + sel + text.slice(at + 1)
  view.dispatch({ changes: { from, to, insert: out }, selection: { anchor: from + (at < 0 ? out.length : at + sel.length) }, scrollIntoView: true })
  view.focus()
}
const spell = new Compartment()
export const spellEffect = (on) => spell.reconfigure(EditorView.contentAttributes.of({ spellcheck: String(on) }))

export function newState({ doc, tex, spellcheck, onChange, onCompile, onCursor, getFiles, getPackages }) {
  return EditorState.create({
    doc,
    extensions: [
      keymap.of([
        { key: 'Mod-s', run: () => { onCompile(); return true }, preventDefault: true },
        { key: 'Mod-Enter', run: () => { onCompile(); return true } },
        { key: 'Mod-b', run: (v) => { insertAt(v, '\\textbf{|}'); return true } },
        { key: 'Mod-i', run: (v) => { insertAt(v, '\\textit{|}'); return true }, preventDefault: true },
        indentWithTab,
      ]),
      basicSetup, look, syntaxHighlighting(colors), EditorView.lineWrapping, flashField, lintGutter(),
      EditorState.tabSize.of(2),
      tex ? [StreamLanguage.define(stex), autocompletion({ override: [complete(getFiles, getPackages)], activateOnCompletion: (c) => /^\\(ref|eqref|cref|autoref|cite\w*|begin|usepackage|input|include|includegraphics)$/.test(c.label) })] : [],
      spell.of(EditorView.contentAttributes.of({ spellcheck: String(spellcheck) })),
      EditorView.contentAttributes.of({ 'aria-label': 'LaTeX source' }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) onChange(u.state.doc.toString())
        if (u.docChanged || u.selectionSet) onCursor(u.state.doc.lineAt(u.state.selection.main.head).number)
      }),
    ],
  })
}
export { EditorView }
