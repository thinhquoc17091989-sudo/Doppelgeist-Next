// Stands in for Claude Code in test/chat.test.ts: the same lines in and out, no model and no account.
import { createInterface } from 'node:readline';
const out = (o) => process.stdout.write(`${JSON.stringify(o)}\n`); let n = 0, working = false; const queued = [];
const flag = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : 'none');
let given = flag('--permission-mode'), rules = process.argv.includes('--settings'), model = flag('--model'), effort = flag('--effort'); // What it is told while it runs
const titled = [];
const told = { generate_session_title: (r) => { titled.push({ description: r.description, persist: r.persist }); return true; }, set_permission_mode: (r) => { if (r.mode === 'auto' && model === 'haiku') return false; given = r.mode === 'default' ? 'manual' : r.mode; return true; }, set_model: (r) => { model = r.model; return true; }, apply_flag_settings: (r) => { if (model === 'fable' && r.settings.permissions) return false; if ('permissions' in r.settings) rules = !!r.settings.permissions; if (r.settings.effortLevel) effort = r.settings.effortLevel; return true; } };
const ask = (tool_name, input) => out({ type: 'control_request', request_id: `r${++n}`, request: { subtype: 'can_use_tool', tool_name, input } }), done = (o = {}) => out({ type: 'result', subtype: 'success', is_error: false, ...o });
// A talk at the camp (test/talk.test.ts). Words in brackets in the question choose what happens
let theme = '', changing = false;
function camp(text) {
  const copy = process.argv.includes('--fork-session') ? flag('--resume') : '';
  if (copy.startsWith('bad')) { process.stderr.write('No conversation found'); process.exit(1); }
  if (text.includes('You lead this talk')) theme = text;
  if (text.includes('asks you:')) {
    if (text.includes('[change]')) { changing = true; ask('Edit', { file_path: 'a.js', old_string: 'a', new_string: 'b' }); } else if (text.includes('[wait]')) working = true;
    else if (text.includes('[fail]')) done({ is_error: true, result: 'Limit reached' }); else done({ result: copy ? `I remember ${copy}.` : 'I start fresh.' });
  } else if (text.includes('I add:')) done({ result: `Heard: ${/I add: (.*)/.exec(text)[1]}` });
  else if (text.includes('You lead this talk')) done({ result: text.includes('[nobody]') ? 'I know it all.' : ['I know my side.', ...[...text.matchAll(/^- (.+) \(folder /gm)].map((x) => `@${x[1]}: how long?`)].join('\n') });
  else if (theme.includes('[more]') && !text.includes('Ask nothing more')) done({ result: '@Lock Firmware: and now?' });
  else done({ result: `Proposal from: ${[...text.matchAll(/answers:\n(.*)/g)].map((x) => x[1]).join(' ')}` });
}
createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l), c = m.message?.content ?? [], text = c.find((x) => x.type === 'text')?.text, pics = c.filter((x) => x.type === 'image' && x.source.type === 'base64').length;
  if (m.type === 'user' && !working && text?.includes('[Camp talk]')) { out({ type: 'system', subtype: 'init' }); out({ ...m, isReplay: true }); camp(text); return; }
  if (m.type === 'control_response' && changing) { changing = false; done({ result: `Change ${m.response.response.behavior === 'allow' ? 'made' : 'refused'}.` }); return; }
  if (m.type === 'user' && !working && text === 'titles') { out({ type: 'system', subtype: 'init' }); out({ ...m, isReplay: true }); done({ is_error: true, result: JSON.stringify(titled) }); return; }
  if (m.type === 'user' && working && text === 'die') process.exit(1);
  if (m.type === 'user' && working) { queued.push(m); return; } // Read after this turn, as Claude Code does
  if (m.type === 'user') { out({ type: 'system', subtype: 'init' }); out({ ...m, isReplay: true }); working = text === 'long'; if (pics) done({ is_error: true, result: `${pics} picture, ${text ?? 'no text'}` }); else if (text === 'mode') done({ is_error: true, result: `${given}${rules ? ', asks' : ''}` }); else if (text === 'how') done({ is_error: true, result: `${model} ${effort}` }); else if (text === 'run') ask('Bash', { command: 'rm x' }); else if (text === 'ask') ask('AskUserQuestion', { questions: [{ question: 'Red?', options: [{ label: 'Yes' }, { label: 'No' }] }] }); else if (text === 'crash') { process.stderr.write('Not logged in'); process.exit(1); } else if (text === 'limit') done({ is_error: true, result: 'Limit reached' }); else if (text !== 'long') done(); }
  if (m.type === 'control_request' && m.request.subtype === 'initialize') out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: { commands: [{ name: 'compact', description: 'Shorter', builtin: true }, { name: 'model', builtin: true }, { name: 'deploy', description: 'Puts it live (project)', descriptionEnding: ' (project)', argumentHint: '[place]', source: 'project' }, { name: 'bad name' }] } } });
  if (m.type === 'control_request' && told[m.request.subtype]) out({ type: 'control_response', response: { subtype: told[m.request.subtype](m.request) ? 'success' : 'error', request_id: m.request_id } });
  if (m.type === 'control_response') done({ is_error: true, result: JSON.stringify(m.response.response) });
  if (m.type === 'control_request' && m.request.subtype === 'get_usage') out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: { rate_limits: { limits: [{ kind: 'session', percent: 42, resets_at: '2026-01-01T05:00:00Z' }, { kind: 'weekly_all', percent: 21.4, resets_at: '2026-01-06T00:00:00Z' }, { kind: 'weekly_scoped', percent: 7, resets_at: null, scope: { model: { display_name: 'Opus' } } }, { kind: 'something new', percent: 3 }] } } } });
  if (m.type === 'control_request' && m.request.subtype === 'interrupt') { working = false; done({ is_error: true, result: 'stopped' }); for (const q of queued.splice(0)) { out({ type: 'system', subtype: 'init' }); out({ ...q, isReplay: true }); done({ is_error: true, result: q.message.content[0].text === 'mode' ? `${given}${rules ? ', asks' : ''}` : `read ${q.message.content[0].text}` }); } }
}).on('close', () => process.exit(0));
