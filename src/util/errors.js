/** Erreur applicative avec code HTTP, interceptee par le middleware d'erreurs. */
export class AppError extends Error {
  constructor(message, status = 400, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }
}

export function notFound(what) {
  return new AppError(`${what} introuvable`, 404);
}
