import th from './i18n/th.json';
import en from './i18n/en.json';

export const DICT = { th, en };
export type Lang = keyof typeof DICT;
export type Text = typeof th;
export const button = 'cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:border-teal-700 disabled:cursor-default disabled:opacity-40';
export const primary = 'cursor-pointer rounded-lg bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900 disabled:cursor-default disabled:opacity-40';
export const input = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm';
export const errorText = (t: Text, e: Error) => (e.message in t ? t[e.message as keyof Text] : t.error);
