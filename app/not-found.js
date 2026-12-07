import Link from 'next/link';

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        textAlign: 'center',
        background: 'var(--bg-body, #000000)',
        color: 'var(--text-main, #FFFFFF)',
      }}
    >
      <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '10px' }}>
        Halaman Tidak Ditemukan (404)
      </h1>
      <p style={{ fontSize: '14px', color: 'var(--text-muted, #9EC6E6)', marginBottom: '20px' }}>
        Menu atau halaman yang Anda tuju tidak tersedia. Kembali ke portal utama turnamen.
      </p>
      <Link
        href="/"
        style={{
          padding: '10px 18px',
          borderRadius: '10px',
          background: '#367BAA',
          color: '#FFFFFF',
          fontWeight: 700,
          textDecoration: 'none',
        }}
      >
        Kembali ke Dashboard
      </Link>
    </main>
  );
}
