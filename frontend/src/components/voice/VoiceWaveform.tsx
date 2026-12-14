const BAR_FACTORS = [0.45, 0.8, 1.0, 0.7, 0.5];

export function VoiceWaveform({ level }: { level: number }) {
  return (
    <div
      className="inline-flex h-6 items-center gap-0.5 px-1.5"
      aria-hidden="true"
    >
      {BAR_FACTORS.map((factor, idx) => (
        <span
          key={idx}
          className="w-[3px] rounded-full bg-emerald-400 transition-[height] duration-75"
          style={{
            height: `${Math.max(5, Math.round(6 + level * 16 * factor))}px`,
          }}
        />
      ))}
    </div>
  );
}
