const names: Record<string, string> = { S: 'Başarılı (S)', U: 'Başarısız (U)' };
export const gradeName = (grade: string | null) => names[grade ?? ''] ?? 'Not bekliyor';

export default function GradePill({ grade }: { grade: string | null }) {
    return <span className="pill" data-tone={grade === 'S' ? 'good' : grade === 'U' ? 'bad' : 'wait'}>{gradeName(grade)}</span>;
}
