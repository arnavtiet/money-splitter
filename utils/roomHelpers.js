// Helper function to check room membership consistently
export const checkRoomMembership = (room, userId) => {
  console.log(
    `🔍 Checking membership for user ${userId} in room ${room._id || room.id}`
  );
  console.log(
    `👥 Room members:`,
    room.members.map((m) => ({
      user: typeof m.user === "object" ? m.user._id : m.user,
      role: m.role,
      type: typeof m.user,
    }))
  );

  const isMember = room.members.some((member) => {
    // Handle both populated and non-populated user references
    let memberId;
    if (typeof member.user === "object" && member.user !== null) {
      // User is populated (has _id property)
      memberId = member.user._id.toString();
    } else {
      // User is just an ObjectId string
      memberId = member.user.toString();
    }

    const currentUserId = userId.toString();
    console.log(
      `🔍 Comparing: "${memberId}" === "${currentUserId}" = ${
        memberId === currentUserId
      }`
    );
    return memberId === currentUserId;
  });

  console.log(`📋 Membership result: ${isMember}`);
  return isMember;
};
