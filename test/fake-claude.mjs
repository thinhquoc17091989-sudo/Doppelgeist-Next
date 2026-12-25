// Stands in for Claude Code in test/chat.test.ts: the same lines in and out, no model and no account.
import { createInterface } from 'node:readline';
const out = (o) => process.stdout.write(`${JSON.stringify(o)}\n`); let n = 0;
const given = process.argv[process.argv.indexOf('--permission-mode') + 1], rules = process.argv.includes('--settings'), flag = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : 'none');
const ask = (tool_name, input) => out({ type: 'control_request', request_id: `r${++n}`, request: { subtype: 'can_use_tool', tool_name, input } }), done = (o = {}) => out({ type: 'result', subtype: 'success', is_error: false, ...o });
createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l), c = m.message?.content ?? [], text = c.find((x) => x.type === 'text')?.text, pics = c.filter((x) => x.type === 'image' && x.source.type === 'base64').length;
  if (m.type === 'user') { out({ type: 'system', subtype: 'init' }); if (pics) done({ is_error: true, result: `${pics} picture, ${text ?? 'no text'}` }); else if (text === 'mode') done({ is_error: true, result: `${given}${rules ? ', asks' : ''}` }); else if (text === 'how') done({ is_error: true, result: `${flag('--model')} ${flag('--effort')}` }); else if (text === 'run') ask('Bash', { command: 'rm x' }); else if (text === 'ask') ask('AskUserQuestion', { questions: [{ question: 'Red?', options: [{ label: 'Yes' }, { label: 'No' }] }] }); else if (text === 'crash') { process.stderr.write('Not logged in'); process.exit(1); } else if (text === 'limit') done({ is_error: true, result: 'Limit reached' }); else if (text !== 'long') done(); }
  if (m.type === 'control_response') done({ is_error: true, result: JSON.stringify(m.response.response) });
  if (m.type === 'control_request' && m.request.subtype === 'interrupt') done({ is_error: true, result: 'stopped' });
}).on('close', () => process.exit(0));
