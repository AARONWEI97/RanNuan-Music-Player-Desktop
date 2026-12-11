export default function PlayingIndicator({ isPlaying }: { isPlaying: boolean }) {
  const label = isPlaying ? '正在播放' : '当前歌曲（已暂停）'

  return (
    <span className="playing-indicator" data-playing={isPlaying} role="img" aria-label={label} title={label}>
      <span />
      <span />
      <span />
      <span />
    </span>
  )
}
