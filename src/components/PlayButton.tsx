import Icon from './Icons';

/** Big round play button. Decorative inside a link, or pass `as` handler via parent <Link>. */
export default function PlayButton({ size = 64 }: { size?: number }) {
  return (
    <span className="playbtn" style={{ width: size, height: size }} aria-hidden="true">
      <Icon name="play" size={Math.round(size * 0.46)} />
    </span>
  );
}
