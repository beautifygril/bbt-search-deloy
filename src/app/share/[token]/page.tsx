interface SharePageProps {
  params: Promise<{
    token: string;
  }>;
}

export default async function SharePage({ params }: SharePageProps) {
  const { token } = await params;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl items-center justify-center px-4 py-10">
      <div className="w-full rounded-3xl border border-line bg-white/95 p-8 text-slate-900 shadow-modal">
        <div className="mb-2 text-sm uppercase tracking-[0.2em] text-slate-500">
          Share Preview
        </div>
        <h1 className="text-3xl font-semibold">分享页骨架已就绪</h1>
        <p className="mt-4 text-slate-600">
          当前分享 token：<span className="font-mono">{token}</span>
        </p>
      </div>
    </main>
  );
}
