import { initialsOf } from '../lib/format';

const SIZES = {
  xs: 'h-8 w-8 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-2xl',
};

export default function Avatar({ name = '', initials, color = '#1a73e8', size = 'md', className = '' }) {
  const text = initials || initialsOf(name);
  return (
    <div
      style={{ backgroundColor: color }}
      className={`grid shrink-0 place-items-center rounded-full font-bold text-white ${SIZES[size]} ${className}`}
      aria-hidden="true"
    >
      {text}
    </div>
  );
}
