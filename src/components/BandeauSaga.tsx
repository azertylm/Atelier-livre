/** Fil entre les livres et l'atelier : revenir écrire, ou commencer sa propre suite. */
const ATELIER = 'https://alphabette.eu/le-cycle-du-caillou-bleu';

export function BandeauSaga({ tome }: { tome: string | null }) {
  const lien =
    'inline-flex items-center justify-center min-h-12 px-4 rounded-xl font-semibold text-sm text-center bg-[#7a5a2c] text-white';
  return (
    <aside
      aria-label="Le Cycle du Caillou Bleu"
      className="no-print w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4"
    >
      <div className="rounded-2xl border border-[#7a5a2c]/40 bg-white/70 dark:bg-white/5 p-4 flex flex-wrap items-center gap-3">
        <img
          src={`${ATELIER}/tome-${tome ?? '5'}/couverture-tome${tome ?? '5'}.jpg`}
          alt=""
          className="w-12 rounded shadow shrink-0"
          loading="lazy"
        />
        <p className="flex-1 min-w-[12rem] text-sm m-0">
          {tome ? (
            <>
              <strong>Votre suite du Tome {tome}.</strong> Votre texte est là. Il reste la couverture et
              l’export.
            </>
          ) : (
            <>
              <strong>Le Cycle du Caillou Bleu</strong> : écrivez votre suite, puis faites-en un livre ici.
            </>
          )}
        </p>
        <a className={lien} href={`${ATELIER}/tome-${tome ?? '5'}/atelier/`}>
          {tome ? '← Continuer à écrire' : 'Écrire ma suite'}
        </a>
      </div>
    </aside>
  );
}
