/**
 * User-friendly error messages for production
 * Maps technical errors to customer-ready messages
 */

export const ERROR_MESSAGES = {
  // Authentication errors
  INVALID_EMAIL: "Please enter a valid email address (e.g., user@example.com)",
  INVALID_PASSWORD: "Password must be at least 8 characters with uppercase, lowercase, and a number",
  EMAIL_IN_USE: "This email is already registered. Please sign in or use a different email.",
  INVALID_CREDENTIALS: "Email or password is incorrect. Please try again.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again.",
  AUTH_FAILED: "Sign-in failed. Please check your credentials and try again.",
  OTP_FAILED: "Could not send verification code. Please try again.",
  OTP_VERIFY_FAILED: "The verification code is incorrect or expired. Please try again.",

  // Network errors
  NETWORK_ERROR: "Connection failed. Please check your internet and try again.",
  TIMEOUT: "The request took too long. Please check your connection and try again.",
  SERVER_ERROR: "The server is temporarily unavailable. Please try again in a moment.",

  // Form errors
  REQUIRED_FIELD: "This field is required",
  INVALID_PHONE: "Please enter a valid phone number",
  INVALID_QUANTITY: "Please enter a valid quantity",
  QUANTITY_TOO_HIGH: "Quantity exceeds available stock",
  BUDGET_EXCEEDED: "Total amount exceeds your budget. Please adjust quantities.",

  // Order errors
  MENU_LOAD_FAILED: "Could not load menu. Please refresh the page.",
  PICKUP_TIMES_FAILED: "Could not load available pickup times. Please try again.",
  CANNOT_SAVE_ORDER: "We couldn't save your order. Please check your information and try again.",
  ORDER_SUBMIT_FAILED: "Failed to submit order. Please try again or contact support.",
  CAPACITY_EXCEEDED: "This order type is at capacity for the selected date. Please choose another date.",

  // User management
  SIGNUP_FAILED: "Sign-up failed. Please try again or contact support.",
  USER_CREATION_FAILED: "Could not create user account. Please contact support.",
  PROFILE_UPDATE_FAILED: "Could not update profile. Please try again.",
  PERMISSION_DENIED: "You don't have permission to access this. Please contact support if you think this is an error.",

  // Generic fallbacks
  SOMETHING_WENT_WRONG: "Something went wrong. Please try again or refresh the page.",
  TRY_AGAIN: "An error occurred. Please try again.",
  CONTACT_SUPPORT: "Please try again or contact our support team at help@lastminute.com",
};

export const SUCCESS_MESSAGES = {
  OTP_SENT: "Verification code sent! Check your phone or email.",
  SIGNUP_SUCCESS: "Account created successfully. Welcome!",
  ORDER_SUBMITTED: "Your pre-order has been submitted successfully!",
  PROFILE_UPDATED: "Profile updated successfully.",
  SIGNED_OUT: "You've been signed out successfully.",
};

export const VALIDATION_MESSAGES = {
  NAME_REQUIRED: "Please enter your full name",
  EMAIL_REQUIRED: "Please enter your email address",
  PHONE_REQUIRED: "Please enter your phone number",
  PHONE_INVALID: "Please enter a valid 10-digit phone number",
  PASSWORD_REQUIRED: "Please enter a password",
  PASSWORD_MIN: "Password must be at least 8 characters",
  PASSWORD_COMPLEXITY: "Password must contain uppercase, lowercase, and numbers",
  CONFIRM_PASSWORD_MATCH: "Passwords don't match",
  PICKUP_DATE_REQUIRED: "Please select a pickup date",
  PICKUP_TIME_REQUIRED: "Please select a pickup time",
  BRANCH_REQUIRED: "Please select a branch",
  FIELD_REQUIRED: "This field is required",
};

/**
 * Map technical errors to user-friendly messages
 */
export function getUserFriendlyMessage(error: unknown): string {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // Authentication errors
    if (message.includes("invalid email")) return ERROR_MESSAGES.INVALID_EMAIL;
    if (message.includes("password")) return ERROR_MESSAGES.INVALID_PASSWORD;
    if (message.includes("already registered") || message.includes("already exists"))
      return ERROR_MESSAGES.EMAIL_IN_USE;
    if (message.includes("invalid login credentials") || message.includes("incorrect"))
      return ERROR_MESSAGES.INVALID_CREDENTIALS;
    if (message.includes("session")) return ERROR_MESSAGES.SESSION_EXPIRED;
    if (message.includes("otp") || message.includes("verification code"))
      return ERROR_MESSAGES.OTP_VERIFY_FAILED;

    // Network errors
    if (message.includes("network") || message.includes("failed to fetch"))
      return ERROR_MESSAGES.NETWORK_ERROR;
    if (message.includes("timeout")) return ERROR_MESSAGES.TIMEOUT;
    if (message.includes("unavailable") || message.includes("offline"))
      return ERROR_MESSAGES.SERVER_ERROR;

    // Order errors
    if (message.includes("menu")) return ERROR_MESSAGES.MENU_LOAD_FAILED;
    if (message.includes("pickup")) return ERROR_MESSAGES.PICKUP_TIMES_FAILED;
    if (message.includes("capacity")) return ERROR_MESSAGES.CAPACITY_EXCEEDED;
    if (message.includes("order")) return ERROR_MESSAGES.ORDER_SUBMIT_FAILED;
  }

  return ERROR_MESSAGES.SOMETHING_WENT_WRONG;
}

/**
 * Format error for logging (keeps technical details for debugging)
 */
export function getDetailedError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "Unknown error occurred";
}
