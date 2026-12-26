import GetTogetherGroup from '@/models/GetTogetherGroup';
import GetTogetherMembership from '@/models/GetTogetherMembership';

export async function getGetTogetherGroupAccess(groupId: string, userId: string) {
  const group = await GetTogetherGroup.findById(groupId);
  if (!group) return null;

  if (String(group.userId) === String(userId)) {
    return { group, role: 'ADMIN' as const, isAdmin: true };
  }

  const membership = await GetTogetherMembership.findOne({ groupId: group._id, userId, state: 'ACTIVE' }).select('role');
  if (!membership) return null;

  return {
    group,
    role: membership.role as 'ADMIN' | 'MEMBER',
    isAdmin: membership.role === 'ADMIN',
  };
}
