export type FieldError = {
  field: string;
  message: string;
};

class AppError extends Error {
  statusCode: number;
  errors?: FieldError[] | undefined;

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export default AppError;
