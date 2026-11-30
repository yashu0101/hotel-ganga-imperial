import { adminCollectionRoute } from "@/lib/admin-route";
import { getTeamMembers, addTeamMember, updateTeamMember, deleteTeamMember } from "@/lib/db";
import { TEAM_SCHEMA } from "@/lib/validation";
import type { TeamMember } from "@/lib/types";

// Admin only: guests see the team on the server-rendered /contact page.
export const { GET, POST, PATCH, DELETE } = adminCollectionRoute<TeamMember>({
  name: "team",
  schema: TEAM_SCHEMA,
  list: getTeamMembers,
  add: addTeamMember,
  update: updateTeamMember,
  remove: deleteTeamMember,
});
