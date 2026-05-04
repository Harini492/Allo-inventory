import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const response = NextResponse.json(
    { message: 'Logged out successfully' },
    { status: 200 }
  );

  // Clear auth cookies
  response.cookies.set({
    name: 'authToken',
    value: '',
    maxAge: 0,
  });

  response.cookies.set({
    name: 'user',
    value: '',
    maxAge: 0,
  });

  return response;
}
