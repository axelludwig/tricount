import { getGroup, addExpense, addMember, getGroupSummary } from './groups.js';
import { parseCommand } from './iaapy.js';
import { AppError } from '../util/errors.js';

/**
 * Pilotage en langage naturel : "Axel a paye 40e de courses pour tout le monde"
 *  -> IAAPY interprete -> on applique l'action sur le groupe -> on renvoie
 *     une reponse + l'etat a jour.
 */
export async function handleMessage(groupId, message) {
  if (!message || !message.trim()) throw new AppError('Message vide');
  const group = getGroup(groupId);

  const parsed = await parseCommand({ message: message.trim(), group });
  const action = parsed.action || 'none';
  let applied = null;

  switch (action) {
    case 'add_expense': {
      if (!parsed.expense) throw new AppError('IAAPY n\'a pas fourni de depense', 502);
      applied = await addExpense(groupId, parsed.expense);
      break;
    }
    case 'add_member': {
      const name = parsed.member?.name;
      if (!name) throw new AppError('IAAPY n\'a pas fourni de membre', 502);
      applied = await addMember(groupId, name);
      break;
    }
    case 'list_balances':
    case 'none':
    default:
      break;
  }

  return {
    action,
    reply: parsed.reply || defaultReply(action, applied),
    applied,
    summary: getGroupSummary(groupId),
  };
}

function defaultReply(action, applied) {
  if (action === 'add_expense' && applied) {
    return `Depense ajoutee : ${applied.description} (${applied.amountCents / 100}).`;
  }
  if (action === 'add_member' && applied) {
    return `Membre ajoute : ${applied.name}.`;
  }
  return "D'accord.";
}
