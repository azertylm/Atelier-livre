import { OCTET_ICONE } from '../data/octet';
import type { WorkflowStep } from '../types/book';

const AIDES: Record<WorkflowStep, string> = {
  1: 'Écrivez votre nom et un titre. Créez ensuite vos chapitres, ou importez votre texte d’un coup. Rien n’est obligatoire ici.',
  2: 'Écrivez chaque chapitre simplement, puis touchez « Valider ». Les fautes sont soulignées par votre navigateur.',
  3: 'Vos textes validés sont déjà là. Relisez-les et améliorez-les. Le premier jet n’est pas modifié.',
  4: 'Choisissez une couleur et un motif, puis « Utiliser cette couverture ». Vous pouvez aussi mettre votre propre image.',
  5: 'Le dos du livre : quelques lignes pour donner envie. ISBN et prix : laissez vide si vous n’en avez pas.',
  6: 'Les pages en plus (dédicace, mot de la fin) et la taille du livre. Tout est facultatif.',
  7: 'Téléchargez votre livre. Gardez aussi une « Sauvegarde .json » : c’est elle qui permet de le retrouver.',
};

export function OctetAide({ step }: { step: WorkflowStep }) {
  return (
    <details className="no-print mb-5 text-sm">
      <summary className="cursor-pointer font-semibold inline-flex items-center gap-2 min-h-9">
        <img src={OCTET_ICONE} alt="" width={28} height={28} /> Octet vous aide
      </summary>
      <p className="mt-1">{AIDES[step]}</p>
    </details>
  );
}
