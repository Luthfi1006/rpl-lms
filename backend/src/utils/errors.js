export class AppError extends Error {
  constructor(message, statusCode = 500, errors = null, code = null, data = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
    this.data = data;
    Error.captureStackTrace(this, this.constructor);
  }
}
