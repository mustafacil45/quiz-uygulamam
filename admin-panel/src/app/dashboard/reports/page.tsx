'use client';
// Kullanici sikayetleri. App Store kurali geregi 24 saat icinde incelenmeli:
// icerigi sil, hesabi kapat ya da "Sorun yok" ile kapat.
import { useCallback, useEffect, useState } from 'react';
import api from '@/services/api';
import { Flag, Trash, UserX, Check, RefreshCw } from 'lucide-react';

interface Target {
  exists: boolean;
  label: string;
  owner_id?: number;
  owner?: string | null;
  active?: boolean;
  description?: string | null;
  questions?: { text: string; choices: string[]; image_url?: string | null }[];
  quizzes?: string[];
  avatar_url?: string | null;
}
interface Report {
  id: number;
  target_type: 'room' | 'quiz' | 'user';
  target_id: number;
  reason: string;
  details?: string | null;
  created_at: string | null;
  reporter: string | null;
  target: Target;
}

const TYPE_LABEL = { room: 'Oda', quiz: 'Quiz', user: 'Kullanıcı' };
const DELETE_LABEL = { room: 'Odayı sil', quiz: 'Quizi sil', user: '' };

export default function ReportsPage() {
  const [status, setStatus] = useState<'open' | 'resolved'>('open');
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/moderation/admin/reports', { params: { status } });
      setReports(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const act = async (r: Report, action: 'resolve' | 'delete' | 'ban') => {
    const ask = {
      resolve: 'Şikayet kapatılsın mı? (İçerik yerinde kalır)',
      delete: `${TYPE_LABEL[r.target_type]} "${r.target.label}" kalıcı olarak silinsin mi?`,
      ban: `"${r.target.owner}" hesabı kapatılsın mı? Giriş yapamaz ve sıralamalarda görünmez.`,
    }[action];
    if (!confirm(ask)) return;
    setBusy(r.id);
    try {
      if (action === 'resolve') await api.post(`/moderation/admin/reports/${r.id}/resolve`);
      if (action === 'delete') await api.post(`/moderation/admin/content/${r.target_type}/${r.target_id}/delete`);
      if (action === 'ban') await api.post(`/moderation/admin/users/${r.target.owner_id}/ban`);
      await load();
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'İşlem yapılamadı');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-3xl font-bold text-white flex items-center gap-3"><Flag className="text-red-400" /> Şikayetler</h1>
        <button onClick={load} className="flex items-center gap-2 text-slate-300 hover:text-white bg-slate-700 px-3 py-2 rounded">
          <RefreshCw size={16} /> Yenile
        </button>
      </div>
      <p className="text-slate-400 mb-6">Apple kuralı: şikayetler 24 saat içinde incelenmeli. Uygunsuzsa içeriği sil veya hesabı kapat; değilse “Sorun yok” ile kapat.</p>

      <div className="flex gap-2 mb-6">
        {(['open', 'resolved'] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${status === s ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'}`}>
            {s === 'open' ? 'Açık' : 'Kapatılanlar'}
          </button>
        ))}
      </div>

      {loading ? <p className="text-slate-400">Yükleniyor…</p> : reports.length === 0 ? (
        <div className="bg-slate-800 rounded-xl border border-slate-700 p-10 text-center text-slate-400">
          {status === 'open' ? 'Açık şikayet yok 🎉' : 'Kapatılmış şikayet yok.'}
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((r) => (
            <div key={r.id} className="bg-slate-800 rounded-xl border border-slate-700 p-5">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-xs px-2 py-1 rounded bg-red-500/20 text-red-300 font-semibold">{TYPE_LABEL[r.target_type]}</span>
                <span className="text-lg font-bold text-white">{r.target.label}</span>
                {r.target.owner && r.target_type !== 'user' && <span className="text-slate-400 text-sm">sahibi: {r.target.owner}</span>}
                {r.target.active === false && <span className="text-xs px-2 py-1 rounded bg-slate-600 text-slate-200">hesap kapalı</span>}
                <span className="ml-auto text-slate-500 text-sm">{r.created_at ? new Date(r.created_at).toLocaleString('tr-TR') : ''}</span>
              </div>
              <p className="text-slate-300 mb-1"><span className="text-slate-500">Sebep:</span> {r.reason}</p>
              {r.details && <p className="text-slate-300 mb-1"><span className="text-slate-500">Not:</span> {r.details}</p>}
              <p className="text-slate-500 text-sm mb-3">Bildiren: {r.reporter || '(silinmiş hesap)'}</p>

              {r.target.questions && (
                <div className="bg-slate-900/60 rounded-lg p-3 mb-3 max-h-72 overflow-y-auto space-y-2">
                  {r.target.description && <p className="text-slate-400 text-sm italic">{r.target.description}</p>}
                  {r.target.questions.map((q, i) => (
                    <div key={i} className="text-sm">
                      <p className="text-slate-200">{i + 1}. {q.text}</p>
                      <p className="text-slate-500">{q.choices.join(' · ')}</p>
                      {q.image_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={q.image_url} alt="" className="mt-1 max-h-40 rounded" />
                      )}
                    </div>
                  ))}
                </div>
              )}
              {r.target.quizzes && r.target.quizzes.length > 0 && (
                <p className="text-slate-400 text-sm mb-3">Odadaki quizler: {r.target.quizzes.join(', ')}</p>
              )}

              {status === 'open' && (
                <div className="flex flex-wrap gap-2">
                  {r.target.exists && r.target_type !== 'user' && (
                    <button disabled={busy === r.id} onClick={() => act(r, 'delete')}
                      className="flex items-center gap-2 bg-red-500/15 hover:bg-red-500/25 text-red-300 px-3 py-2 rounded text-sm font-medium">
                      <Trash size={16} /> {DELETE_LABEL[r.target_type]}
                    </button>
                  )}
                  {r.target.owner_id && r.target.active !== false && (
                    <button disabled={busy === r.id} onClick={() => act(r, 'ban')}
                      className="flex items-center gap-2 bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 px-3 py-2 rounded text-sm font-medium">
                      <UserX size={16} /> Hesabı kapat ({r.target.owner})
                    </button>
                  )}
                  <button disabled={busy === r.id} onClick={() => act(r, 'resolve')}
                    className="flex items-center gap-2 bg-green-500/15 hover:bg-green-500/25 text-green-300 px-3 py-2 rounded text-sm font-medium">
                    <Check size={16} /> Sorun yok, kapat
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
