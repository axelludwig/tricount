import { config } from '../config.js';
import { AppError } from '../util/errors.js';

/**
 * Client vers IAAPY (l'API IA maison). On appelle une route dediee qui
 * transforme un message en langage naturel en une action structuree.
 */
export async function parseCommand({ message, group }) {
  if (!config.iaapy.apiKey) {
    throw new AppError('IAAPY_API_KEY non configure (voir .env)', 500);
  }

  const context = {
    currency: group.currency,
    members: group.members.map((m) => m.name),
    categories: ['Courses', 'Restaurant', 'Transport', 'Logement', 'Loisirs', 'Autre'],
    today: new Date().toISOString().slice(0, 10),
  };

  let res;
  try {
    res = await fetch(`${config.iaapy.url}/tricount/parse-command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.iaapy.apiKey,
      },
      body: JSON.stringify({ message, context }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (err) {
    throw new AppError(
      `IAAPY injoignable sur ${config.iaapy.url} (${err.message}). L'API IA tourne-t-elle ?`,
      502,
    );
  }

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new AppError(`Reponse IAAPY illisible: ${text.slice(0, 200)}`, 502);
  }
  if (!res.ok) {
    throw new AppError(data?.error || `Erreur IAAPY (${res.status})`, 502);
  }
  return data;
}
