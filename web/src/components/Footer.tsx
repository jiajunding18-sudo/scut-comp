import { DISCLAIMER_TEXT } from '../config/constants';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-2 text-xs leading-relaxed text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-3xl">{DISCLAIMER_TEXT}</p>
          <p className="shrink-0 font-medium text-slate-400">
            华工校竞 · SCUT CompHub V1.0
          </p>
        </div>
      </div>
    </footer>
  );
}
