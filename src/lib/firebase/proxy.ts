import { NextResponse, type NextRequest } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { getOptionalFirebaseAdminApp } from './admin';
import { FIREBASE_SESSION_COOKIE_NAME } from './session';

const PROTECTED_PATHS = [
  '/dashboard',
  '/onboarding',
  '/my-projects',
  '/workspace',
  '/stash',
  '/settings',
  '/profile',
  '/community',
  '/inbox',
  '/creators',
  '/sell',
];
const AUTH_PATHS = ['/login', '/signup'];

/**
 * Validates the HTTP-only Firebase session cookie on incoming requests.
 * Protects private routes and redirects already-authenticated users away from /login and /signup.
 */
export async function updateFirebaseSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtected = PROTECTED_PATHS.some((prefix) => pathname.startsWith(prefix));
  const isAuthPage = AUTH_PATHS.includes(pathname);

  if (!isProtected && !isAuthPage) {
    return NextResponse.next({ request });
  }

  const sessionCookie = request.cookies.get(FIREBASE_SESSION_COOKIE_NAME)?.value;
  let isAuthenticated = false;

  if (sessionCookie) {
    const adminApp = getOptionalFirebaseAdminApp();
    if (adminApp) {
      try {
        const auth = getAuth(adminApp);
        await auth.verifySessionCookie(sessionCookie, true);
        isAuthenticated = true;
      } catch {
        isAuthenticated = false;
      }
    }
  }

  if (!isAuthenticated && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    const response = NextResponse.redirect(url);
    if (sessionCookie) {
      response.cookies.set(FIREBASE_SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      });
    }
    return response;
  }

  if (isAuthenticated && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next({ request });
  if (!isAuthenticated && sessionCookie) {
    response.cookies.set(FIREBASE_SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
  }

  return response;
}
