import { NextResponse } from 'next/server';
import { dispatchRpc } from '@/lib/tournamentEngine';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function POST(request) {
  try {
    const body = await request.json();
    const method = body && typeof body.method === 'string' ? body.method.trim() : '';
    const args = body && Array.isArray(body.args) ? body.args : [];

    if (!method) {
      return NextResponse.json(
        { success: false, message: 'Parameter method wajib diisi.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const forwarded = request.headers.get('x-forwarded-for') || '';
    const ip = forwarded.split(',')[0].trim() || request.headers.get('x-real-ip') || '-';
    const ua = (request.headers.get('user-agent') || '-').slice(0, 140);
    const result = await dispatchRpc(method, args, { ip, userAgent: ua });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message: 'Terjadi kesalahan pada server API: ' + (err?.message || String(err)),
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
