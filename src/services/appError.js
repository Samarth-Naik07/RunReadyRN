/**
 * Failures the app understands and can explain to the user. Port of Flutter
 * `app_error.dart`.
 *
 * Low-level errors (fetch failures, bad JSON, ...) are converted into one of
 * these by the services, so screens never show raw exception text. The
 * original error is kept in `cause` for debugging only.
 */

export class AppError extends Error {
  constructor(kind, userMessage, { cause, statusCode } = {}) {
    super(userMessage);
    this.name = 'AppError';
    this.kind = kind;
    this.userMessage = userMessage;
    this.cause = cause;
    this.statusCode = statusCode;
  }
}

export const ErrorKind = Object.freeze({
  network: 'network',
  timeout: 'timeout',
  server: 'server',
  invalidData: 'invalidData',
  unknown: 'unknown',
});

/** No connection, or the server couldn't be reached. */
export const networkError = (cause) =>
  new AppError(ErrorKind.network, "You're offline. Check your connection and try again.", { cause });

/** The request took too long. */
export const timeoutError = (cause) =>
  new AppError(ErrorKind.timeout, 'The weather request took too long. Try again.', { cause });

/** The service answered with an error status, e.g. HTTP 500 or 503. */
export const serverError = (statusCode, cause) =>
  new AppError(ErrorKind.server, 'The weather service is temporarily unavailable.', {
    cause,
    statusCode,
  });

/** The response arrived but couldn't be read as weather data. */
export const invalidDataError = (cause) =>
  new AppError(ErrorKind.invalidData, "We couldn't read the weather data. Try again.", { cause });

export const unknownError = (cause) =>
  new AppError(ErrorKind.unknown, 'Something went wrong. Please try again.', { cause });

/**
 * Thrown when a request is cancelled on purpose (the user picked another
 * location, or the screen closed). It is not a failure and is never shown.
 */
export class CancelledError extends Error {
  constructor() {
    super('Request cancelled');
    this.name = 'CancelledError';
  }
}

export const isCancelled = (error) => error instanceof CancelledError;

/**
 * True for failures where showing a saved forecast makes sense: the network
 * or the server let us down. Unreadable data is not one of them (same rule
 * as the Flutter repository, which only fell back on Dio errors).
 */
export const isConnectionFailure = (error) =>
  error instanceof AppError &&
  [ErrorKind.network, ErrorKind.timeout, ErrorKind.server].includes(error.kind);

/** Maps any error to an AppError. AppErrors pass through unchanged. */
export function toAppError(error) {
  if (error instanceof AppError) return error;
  if (error instanceof TypeError || error instanceof SyntaxError) return invalidDataError(error);
  return unknownError(error);
}
