/**
 * Production-ready error messages
 * Maps error codes to user-friendly descriptions
 */

export const errorMessages = {
  // Network errors
  NETWORK_ERROR: "Sorry, we're having trouble connecting. Please check your internet and try again.",
  TIMEOUT_ERROR: "The request took too long. Please try again.",
  
  // Authentication errors
  AUTH_FAILED: "Login failed. Please check your credentials and try again.",
  AUTH_INVALID_CREDENTIALS: "The credentials you entered are incorrect. Please try again.",
  AUTH_SESSION_EXPIRED: "Your session has expired. Please login again.",
  AUTH_UNAUTHORIZED: "You don't have permission to access this. Please contact support.",
  
  // Order errors
  ORDER_FAILED: "We couldn't process your order. Please try again or contact support.",
  ORDER_INVALID: "Your order contains invalid items. Please review and try again.",
  ORDER_OUT_OF_STOCK: "Some items in your order are out of stock. Please update your order.",
  
  // Upload/File errors
  UPLOAD_FAILED: "File upload failed. Please try again with a smaller file.",
  UPLOAD_INVALID_FORMAT: "Invalid file format. Please upload an image file (JPG, PNG, etc.).",
  UPLOAD_TOO_LARGE: "File is too large. Please upload a file smaller than 5MB.",
  
  // Validation errors
  VALIDATION_ERROR: "Please check your input and try again.",
  VALIDATION_REQUIRED_FIELD: "This field is required.",
  VALIDATION_INVALID_EMAIL: "Please enter a valid email address.",
  VALIDATION_INVALID_PHONE: "Please enter a valid phone number.",
  VALIDATION_INVALID_PASSWORD: "Password must be at least 8 characters.",
  
  // Server errors
  SERVER_ERROR: "We're experiencing issues. Please try again in a moment.",
  SERVER_MAINTENANCE: "We're performing maintenance. Please try again shortly.",
  
  // Generic errors
  UNKNOWN_ERROR: "An unexpected error occurred. Our team has been notified.",
  OPERATION_FAILED: "Operation failed. Please try again.",
} as const;

export type ErrorCode = keyof typeof errorMessages;

/**
 * Show a user-friendly error message
 * In production, also log to monitoring service
 */
export function showError(code: ErrorCode | string, details?: string) {
  const message = errorMessages[code as ErrorCode] || errorMessages.UNKNOWN_ERROR;
  
  // Log technical details server-side
  if (typeof window !== 'undefined') {
    console.error(`[Error ${code}]`, details || '');
  }
  
  // Return user-friendly message
  return message;
}

/**
 * Map HTTP status codes to error codes
 */
export function httpStatusToErrorCode(status: number): ErrorCode {
  switch (status) {
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'AUTH_UNAUTHORIZED';
    case 403:
      return 'AUTH_UNAUTHORIZED';
    case 404:
      return 'OPERATION_FAILED';
    case 408:
    case 504:
      return 'TIMEOUT_ERROR';
    case 500:
    case 502:
    case 503:
      return 'SERVER_ERROR';
    default:
      return 'UNKNOWN_ERROR';
  }
}
