interface StatCardProps {
  icon: any
  label: string
  value: number
  accent: string
}

export default function StatCard({ icon: Icon, label, value, accent }: StatCardProps) {
  return (
    <div className="card p-5 flex items-center gap-4 group">
      <div
        className="w-11 h-11 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300"
        style={{ backgroundColor: `${accent}10` }}
      >
        <Icon className="w-[22px] h-[22px]" style={{ color: accent }} strokeWidth={1.5} />
      </div>
      <div>
        <div className="text-[24px] font-bold text-text tracking-[-0.02em] leading-none tabular-nums">{value.toLocaleString()}</div>
        <div className="text-[12px] text-text-secondary mt-1 tracking-[-0.01em]">{label}</div>
      </div>
    </div>
  )
}
