-- People can't rename themselves (decided 2026-12-21): the hub isn't anonymous, and a member must
-- not be able to pose as someone else. Display names are set by hub admins, from the allowlist
-- entry and, for changes, directly in hub.profiles (runbooks/people-and-access.md).
-- Members can still change their picture (avatar_emoji, avatar_path).

revoke update (display_name) on hub.profiles from authenticated;
