import { NextResponse } from 'next/server';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: string;
  };
  timestamp: string;
}

/**
 * Success response
 */
export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json(
    {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    } as ApiResponse<T>,
    { status }
  );
}

/**
 * Error response with structured format
 */
export function apiError(
  code: string,
  message: string,
  status = 500,
  details?: string
) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        details,
      },
      timestamp: new Date().toISOString(),
    } as ApiResponse,
    { status }
  );
}

/**
 * Map error codes to HTTP status codes
 */
export const errorCodes = {
  VALIDATION_ERROR: { status: 400, message: 'Please check your input and try again' },
  UNAUTHORIZED: { status: 401, message: 'You are not authorized to perform this action' },
  NOT_FOUND: { status: 404, message: 'The requested resource was not found' },
  CONFLICT: { status: 409, message: 'This resource already exists' },
  RATE_LIMITED: { status: 429, message: 'Too many requests. Please try again later' },
  SERVER_ERROR: { status: 500, message: 'An unexpected error occurred. Please try again' },
  MAINTENANCE: { status: 503, message: 'Service is temporarily unavailable. Please try again soon' },
} as const;
