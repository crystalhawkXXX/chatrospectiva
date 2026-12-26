// Error con una explicación (qué ha pasado) y una salida (qué puede hacer la persona).
export class AppError extends Error {
  constructor(message, hint = '') {
    super(message);
    this.name = 'AppError';
    this.hint = hint;
  }
}
