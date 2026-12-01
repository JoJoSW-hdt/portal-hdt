export function usePortalPermissions(profile) {
  const approved = profile?.status === "approved";
  const isFounder = profile?.role === "founder" && approved;
  const isModerator = profile?.role === "moderator" && approved;
  const isAdmin = isFounder || isModerator;
  const canManageEvents = isAdmin;
  const canApprove = isAdmin;
  const canGrant = isAdmin;
  const canPublish = isAdmin;
  const canGrantExp = isAdmin;
  const canEnterAdmin = isAdmin;
  return { isAdmin, isFounder, isStaff: isModerator, isModerator, canManageEvents, canApprove, canGrant, canPublish, canGrantExp, canEnterAdmin };
}
