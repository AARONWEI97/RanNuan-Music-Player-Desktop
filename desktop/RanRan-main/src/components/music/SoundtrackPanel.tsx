import { useEffect, useRef, useState } from 'react';
import { Check, Disc3, Link2, Music2, Play, Search, Unlink, X } from 'lucide-react';
import { isEmbedded, requestUniverseSearch, sendUniverseCmd, useUniverseHostStore } from '../../bridge/universeHost';
import { usePhotoStore } from '../../store/usePhotoStore';
import type { Album, Photo, Soundtrack } from '../../types';
import './SoundtrackPanel.css';

interface Props {
  album?: Album;
  photo?: Photo;
  onClose: () => void;
}

function SongLabel({ song }: { song: Soundtrack }) {
  return <span className="score-song" title={[song.name, song.artist].filter(Boolean).join(' · ')}>
    <strong>{song.name}</strong>
    {song.artist && <small>{song.artist}</small>}
  </span>;
}

export default function SoundtrackPanel({ album, photo, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState('');
  const [request, setRequest] = useState('');
  const [timeout, setTimeoutId] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const now = useUniverseHostStore(s => s.snapshot.song);
  const response = useUniverseHostStore(s => s.search);
  const setSoundtrack = usePhotoStore(s => s.setSoundtrack);
  const owner = photo ?? album;
  const song = photo?.soundtrack ?? album?.soundtrack;
  const inherited = photo && !photo.soundtrack && !!album?.soundtrack;
  const result = request && request === response?.requestId ? response.songs : null;

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (!request || result) return;
    const timer = window.setTimeout(() => setTimeoutId(request), 12000);
    return () => window.clearTimeout(timer);
  }, [request, result]);

  async function save(next: Soundtrack | null) {
    if (!owner || saving) return;
    closeButton.current?.focus({ preventScroll: true });
    setSaving(true);
    try {
      await setSoundtrack(photo ? 'photo' : 'album', owner.id, next);
      setStatus(next ? '配乐已保存' : '已解除绑定');
    } catch {
      setStatus('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  }

  function option(track: Soundtrack, label: string) {
    const bound = !!owner?.soundtrack && String(owner.soundtrack.id) === String(track.id);
    return <button key={track.id} className="score-row" disabled={saving || bound}
      title={bound ? '已绑定' : label} onClick={() => void save(track)}>
      <SongLabel song={track} />
      {bound ? <Check /> : <Link2 />}
    </button>;
  }

  return (
    <dialog className="score-panel" aria-label={photo ? '照片配乐' : '相册配乐'} ref={dialog}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onKeyDown={e => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="score-content">
        <header>
          <Music2 />
          <h2>{photo ? '照片配乐' : '相册配乐'}</h2>
          <button ref={closeButton} title="关闭配乐" onClick={onClose}><X /></button>
        </header>
        <p className="score-target">{owner?.name}</p>
        {song ? <>
          <h3>{inherited ? '沿用相册配乐' : '已绑定'}</h3>
          <div className="score-row">
            <Disc3 />
            <SongLabel song={song} />
            {isEmbedded && <button title="播放配乐" onClick={() => sendUniverseCmd({ type: 'play-soundtrack', song })}><Play /></button>}
            {!inherited && <button title="解除绑定" disabled={saving} onClick={() => void save(null)}><Unlink /></button>}
          </div>
        </> : <p className="score-note">尚未绑定配乐</p>}
        {isEmbedded ? <>
          {now && <>
            <h3>当前歌曲</h3>
            {option(now, '绑定当前歌曲')}
          </>}
          <form onSubmit={e => {
            e.preventDefault();
            if (query.trim()) {
              setRequest(requestUniverseSearch(query.trim(), true));
              setStatus('');
            }
          }}>
            <input aria-label="搜索配乐" placeholder="搜索歌名或歌手" value={query}
              onChange={e => { setQuery(e.target.value); setRequest(''); }} />
            <button title="搜索配乐" disabled={!query.trim()}><Search /></button>
          </form>
          {request && (result ? (result.length ? result.map(track => option(track, '绑定这首歌')) :
            <p className="score-note">没有找到歌曲</p>) :
            <p className="score-note">{timeout === request ? '搜索超时，请重试' : '搜索中…'}</p>)}
        </> : <p className="score-note">桌面播放器未连接</p>}
        <p className="score-status" role="status">{saving ? '正在保存…' : status}</p>
      </div>
    </dialog>
  );
}
