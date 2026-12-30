import { useEffect, useState } from 'react';
import { Jobs } from './Jobs.tsx';
import { Connect } from './pages/Connect.tsx';
import { Episode } from './pages/Episode.tsx';
import { Master } from './pages/Master.tsx';
import { Project } from './pages/Project.tsx';
import { ProjectEdit } from './pages/ProjectEdit.tsx';
import { Projects } from './pages/Projects.tsx';
import { Settings } from './pages/Settings.tsx';
import { DICT, input, type Lang } from './ui.ts';

const useHash = () => {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => { setHash(location.hash); window.scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '').split('/');
};

export default function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') === 'en' ? 'en' : 'th'));
  useEffect(() => { localStorage.setItem('lang', lang); document.documentElement.lang = lang; }, [lang]);
  const t = DICT[lang];
  const [page = '', id = '', action = ''] = useHash();
  const nav = (href: string, label: string, active: boolean) => (
    <a href={href} aria-current={active ? 'page' : undefined}
      className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-teal-50 aria-[current=page]:bg-teal-800 aria-[current=page]:text-white">{label}</a>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      <aside className="flex items-center gap-2 border-b border-slate-200 bg-white p-3 md:sticky md:top-0 md:h-screen md:w-56 md:flex-col md:items-stretch md:border-r md:border-b-0">
        <a href="#/" className="px-3 py-2 text-lg font-bold text-teal-800"><img src="/icon.png" alt="" className="mr-2 inline size-8 align-middle" />LL-Voice Studio</a>
        {nav('#/', t.projects, page !== 'master' && page !== 'settings' && page !== 'connect')}
        {nav('#/master', t.master, page === 'master')}
        {nav('#/connect', t.connect, page === 'connect')}
        {nav('#/settings', t.settings, page === 'settings')}
        <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Language" className={`${input} ml-auto md:mt-auto md:ml-0`}>
          <option value="th">ไทย</option>
          <option value="en">English</option>
        </select>
      </aside>
      <main className="mx-auto w-full max-w-3xl p-5 md:p-8">
        {page === 'projects' && action === 'edit' ? <ProjectEdit key={id} t={t} slug={id} lang={lang} />
          : page === 'projects' ? <Project key={id} t={t} slug={id} lang={lang} />
          : page === 'episodes' ? <Episode key={id} t={t} id={id} />
          : page === 'master' ? <Master t={t} lang={lang} />
          : page === 'settings' ? <Settings t={t} />
          : page === 'connect' ? <Connect t={t} />
          : <Projects t={t} />}
      </main>
      <Jobs t={t} />
    </div>
  );
}
