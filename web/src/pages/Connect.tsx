import { useState } from 'react';
import { button, type Text } from '../ui.ts';
import { Current } from './Current.tsx';

const NAME = 'll-voice-studio';
const json = (o: unknown) => JSON.stringify(o, null, 2);

const clients = (url: string) => [
  { id: 'Claude Desktop', file: 'claude_desktop_config.json', node: true, code: json({ mcpServers: { [NAME]: { command: 'npx', args: ['-y', 'mcp-remote', url] } } }) },
  { id: 'Claude Code', file: '', code: `claude mcp add --transport http ${NAME} ${url}` },
  { id: 'Cursor', file: '~/.cursor/mcp.json', code: json({ mcpServers: { [NAME]: { url } } }) },
  { id: 'VS Code', file: '.vscode/mcp.json', code: json({ servers: { [NAME]: { type: 'http', url } } }) },
  { id: 'Gemini CLI', file: '~/.gemini/settings.json', code: json({ mcpServers: { [NAME]: { httpUrl: url } } }) },
  { id: 'Codex CLI', file: '~/.codex/config.toml', code: `[mcp_servers.${NAME}]\nurl = "${url}"` },
];

function Code({ t, code }: { t: Text; code: string }) {
  const [copied, setCopied] = useState('');
  return (
    <div className="flex items-start gap-2">
      <pre className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{code}</pre>
      <button type="button" className={button} onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(code))}>{copied === code ? t.copied : t.copy}</button>
    </div>
  );
}

export function Connect({ t }: { t: Text }) {
  const url = `${location.origin}/mcp`;
  const list = clients(url);
  const [picked, setPicked] = useState(list[0]!.id);
  const client = list.find((c) => c.id === picked)!;
  const card = 'space-y-3 rounded-xl border border-slate-200 bg-white p-4';
  const prompt = `LL-Voice Studio runs on this computer at ${location.origin} (JSON API).
GET /api/projects, GET /api/projects/{slug}, GET /api/episodes/{id}, GET /api/voices, GET /api/jobs, GET /api/segments/{id}/takes
POST /api/segments/{id}/voice {"profile":"<voice id>"} queues a new take (Content-Type: application/json)
Do not approve audio; the owner does that. Ask me before changing anything.`;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t.connect}</h1>
      <p>{t.connectIntro}</p>
      <section className={card}>
        <h2 className="font-semibold">{t.workflow}</h2>
        <img src="/workflow.jpg" alt={t.workflowAlt} className="w-full rounded-lg border border-slate-200" />
        <p className="text-sm text-slate-600">{t.workflowHint}</p>
      </section>
      <Current t={t} />
      <section className={card}>
        <h2 className="font-semibold">{t.address}</h2>
        <Code t={t} code={url} />
        <p className="text-sm text-slate-500">{t.localOnly}</p>
      </section>
      <section className={card}>
        <h2 className="font-semibold">{t.yourApp}</h2>
        <div className="flex flex-wrap gap-2">
          {list.map((c) => (
            <button key={c.id} type="button" aria-pressed={picked === c.id} onClick={() => setPicked(c.id)}
              className="cursor-pointer rounded-full border border-slate-300 px-3 py-1 text-sm aria-pressed:border-teal-800 aria-pressed:bg-teal-800 aria-pressed:text-white">{c.id}</button>
          ))}
        </div>
        <p className="text-sm">{client.file ? <>{t.putIn} <code>{client.file}</code></> : t.runIn}</p>
        <Code t={t} code={client.code} />
        {client.file && <p className="text-sm text-slate-500">{t.mergeHint}</p>}
        {client.node && <p className="text-sm text-slate-500">{t.needNode}</p>}
        <p className="text-sm text-amber-800">{t.untested}</p>
      </section>
      <section className={card}>
        <h2 className="font-semibold">{t.noMcp}</h2>
        <p className="text-sm">{t.noMcpHint}</p>
        <Code t={t} code={prompt} />
      </section>
      <section className={card}>
        <h2 className="font-semibold">{t.others}</h2>
        <p className="text-sm text-slate-500">{t.othersHint}</p>
        <p className="text-sm font-medium">VoiceStudio — {t.vsNote}</p>
        <Code t={t} code="http://127.0.0.1:3900/mcp" />
        <p className="text-xs text-slate-500">{t.vsPort}</p>
        <p className="text-sm font-medium">ElevenLabs — {t.elNote}</p>
        <Code t={t} code={json({ mcpServers: { elevenlabs: { command: 'uvx', args: ['elevenlabs-mcp'], env: { ELEVENLABS_API_KEY: '<your key>' } } } })} />
      </section>
    </div>
  );
}
