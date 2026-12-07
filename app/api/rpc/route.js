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

    const result = await dispatchRpc(method, args);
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
