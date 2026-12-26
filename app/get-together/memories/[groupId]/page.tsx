import MemoryRoller from './MemoryRoller';

export default async function GetTogetherMemoryPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  return <MemoryRoller groupId={groupId} />;
}
