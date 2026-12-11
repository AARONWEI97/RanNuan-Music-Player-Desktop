import { usePlaylistStore } from '@shared'
import { Repeat, Repeat1, Shuffle } from 'lucide-react'

const modes = [
  { label: '列表循环', Icon: Repeat },
  { label: '单曲循环', Icon: Repeat1 },
  { label: '随机播放', Icon: Shuffle },
]

export default function PlayModeButton({ className, iconClassName }: { className: string; iconClassName: string }) {
  const playMode = usePlaylistStore((state) => state.playMode)
  const togglePlayMode = usePlaylistStore((state) => state.togglePlayMode)
  const { label, Icon } = modes[playMode] ?? modes[0]

  return (
    <button
      type="button"
      onClick={togglePlayMode}
      className={`${className}${playMode === 1 || playMode === 2 ? ' text-[#e60026]' : ''}`}
      aria-label={`播放模式：${label}，点击切换`}
      title={label}
    >
      <Icon className={iconClassName} aria-hidden="true" />
    </button>
  )
}
