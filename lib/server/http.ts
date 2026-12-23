import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Runs a route and turns errors into JSON. Unexpected errors are logged here and never sent to the browser. */
export const route = <Context>(run: (request: NextRequest, context: Context) => Promise<unknown>) =>
  async (request: NextRequest, context: Context) => {
    try {
      const result = await run(request, context);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
      console.error(`${request.method} ${request.nextUrl.pathname}`, error);
      return NextResponse.json({ error: 'Something went wrong on our side. Please try again.' }, { status: 500 });
    }
  };

export type WithId = { params: Promise<{ id: string }> };
type Body = Record<string, unknown>;

export async function readBody(request: NextRequest): Promise<Body> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'The request was not valid.');
  return body as Body;
}

export const objectId = (value: unknown, name = 'page') => {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value) || !mongoose.isValidObjectId(value)) throw new HttpError(404, `We couldn’t find that ${name}.`);
  return value;
};

/** Trimmed text only. Objects are refused, so a query operator can never slip into a database call. */
export function text(body: Body, key: string, label: string, { max = 2000, optional = false } = {}): string {
  const value = body[key];
  if (value === undefined || value === null || value === '') {
    if (optional) return '';
    throw new HttpError(400, `${label} is missing.`);
  }
  if (typeof value !== 'string') throw new HttpError(400, `${label} is not valid.`);
  const trimmed = value.trim();
  if (!trimmed && !optional) throw new HttpError(400, `${label} is missing.`);
  if (trimmed.length > max) throw new HttpError(400, `${label} is too long. Keep it under ${max} characters.`);
  return trimmed;
}
export function numberIn(value: unknown, label: string, min: number, max: number): number | null {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (typeof value === 'object' || !Number.isFinite(number) || number < min || number > max) throw new HttpError(400, `${label} should be between ${min} and ${max}.`);
  return number;
}
export function textList(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.length > 30 || value.some((item) => typeof item !== 'string' || item.length > 80)) throw new HttpError(400, `${label} is not valid.`);
  return [...new Set((value as string[]).map((item) => item.trim()).filter(Boolean))];
}
export function image(value: unknown): string | null {
  if (!value) return null;
  if (typeof value !== 'string' || !/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) throw new HttpError(400, 'Use a JPG, PNG, GIF or WebP picture.');
  if (value.length > 2.8 * 1024 * 1024) throw new HttpError(400, 'Use a picture under 2 MB.');
  return value;
}
