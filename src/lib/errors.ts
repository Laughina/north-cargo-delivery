/** Ошибка, текст которой можно показать заказчику или диспетчеру. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserFacingError';
  }
}
